import type { CityId, PlaceCategory } from '~/types/travel'

export interface GeocodeCandidate {
  name: string
  displayName: string
  lat: number
  lng: number
  category: PlaceCategory
  stayMinutes: number
  openHours: string
  summary: string
  website?: string
  source: 'nominatim' | 'google_places'
}

interface GeocodeCacheRecord {
  query: string
  cityId: CityId
  candidates: GeocodeCandidate[]
  updatedAt: string
}

const STORAGE_PREFIX = 'geocode:'

const CITY_SEARCH_CONTEXT: Record<CityId, { suffix: string; viewbox: string }> = {
  busan: { suffix: 'Busan South Korea', viewbox: '128.80,35.35,129.30,34.95' },
  seoul: { suffix: 'Seoul South Korea', viewbox: '126.35,37.70,127.20,37.40' },
  kansai: { suffix: 'Osaka Kyoto Kobe Japan', viewbox: '135.05,35.15,135.95,34.35' },
  tokyo: { suffix: 'Tokyo Japan', viewbox: '139.50,35.85,140.45,35.50' },
  okinawa: { suffix: 'Okinawa Japan', viewbox: '127.55,26.85,128.20,26.05' },
  shikoku: { suffix: 'Takamatsu Matsuyama Kagawa Ehime Japan', viewbox: '132.60,34.55,134.45,33.75' }
}

// 依 OpenStreetMap 類別自動推斷站內分類與合理停留時間
function inferCategoryAndStay(
  osmClass?: string,
  osmType?: string
): { category: PlaceCategory; stayMinutes: number } {
  const c = (osmClass || '').toLowerCase()
  const t = (osmType || '').toLowerCase()

  if (c === 'shop' || ['mall', 'department_store', 'marketplace', 'supermarket'].includes(t)) {
    return { category: '美食商圈', stayMinutes: 120 }
  }
  if (['restaurant', 'cafe', 'fast_food', 'food_court', 'bar', 'bakery'].includes(t)) {
    return { category: '美食商圈', stayMinutes: 75 }
  }
  if (c === 'historic' || ['place_of_worship', 'temple', 'shrine', 'castle', 'monument'].includes(t)) {
    return { category: '文化古蹟', stayMinutes: 90 }
  }
  if (['beach', 'bay', 'coastline', 'harbour', 'pier', 'park', 'garden'].includes(t)) {
    return { category: '海景散步', stayMinutes: 90 }
  }
  if (['hotel', 'hostel', 'guest_house', 'resort'].includes(t)) {
    return { category: '住宿區域', stayMinutes: 60 }
  }
  if (['station', 'aerodrome', 'airport', 'bus_station'].includes(t)) {
    return { category: '交通樞紐', stayMinutes: 45 }
  }
  if (['theme_park', 'aquarium', 'zoo'].includes(t)) {
    return { category: '景點', stayMinutes: 210 }
  }
  if (['museum', 'gallery', 'attraction', 'viewpoint', 'tower'].includes(t)) {
    return { category: '景點', stayMinutes: 105 }
  }
  return { category: '景點', stayMinutes: 90 }
}

// 若 OSM 帶有 wikipedia 標籤（如 "zh:通天閣" 或 "en:Tsutenkaku"），免費抓取中文／英文維基百科摘要
async function fetchWikiSummary(wikiTag?: string): Promise<string | null> {
  if (!wikiTag || !wikiTag.includes(':')) return null
  const [lang, ...titleParts] = wikiTag.split(':')
  const title = titleParts.join(':').trim()
  if (!title) return null
  const targetLang = lang === 'zh' || lang === 'ja' || lang === 'en' ? lang : 'zh'
  try {
    const res = await $fetch<{ extract?: string }>(
      `https://${targetLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      {
        timeout: 2200,
        headers: { 'User-Agent': 'TripFly-SEO-Planner/1.0' }
      }
    )
    if (res?.extract) {
      return res.extract.length > 90 ? `${res.extract.slice(0, 88)}…` : res.extract
    }
  } catch {
    // 忽略維基摘要抓取逾時
  }
  return null
}

async function readCacheItem(key: string): Promise<GeocodeCacheRecord | null> {
  try {
    const storage = useStorage('data')
    return (await storage.getItem<GeocodeCacheRecord>(`${STORAGE_PREFIX}${key}`)) || null
  } catch {
    return null
  }
}

async function saveCache(key: string, record: GeocodeCacheRecord) {
  try {
    const storage = useStorage('data')
    await storage.setItem(`${STORAGE_PREFIX}${key}`, record)
  } catch {
    // 略過快取寫入失敗
  }
}

// 清理從部落格或地圖複製來的日／韓／英文地址（去除郵遞區號、樓層室號等易造成搜尋失敗的雜訊）
function cleanAddressQuery(raw: string): string {
  return raw
    .replace(/〒\s*\d{3}-?\d{4}/g, '') // 去除日本郵遞區號
    .replace(/\b\d{5}\b/g, '') // 去除韓國 5 碼郵遞區號
    .replace(/(B?\d+F|\d+階|\d+층|\d+樓)/gi, '') // 去除樓層字眼
    .replace(/\s+/g, ' ')
    .trim()
}

// 免 Key 免費多筆地點搜尋建議 API（同步支援地標、餐廳、日韓完整地址，抓取座標、營業時間、分類與簡介）
export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const q = String(query.q || '').trim()
  const cityId = String(query.city || 'busan') as CityId
  const limit = Math.min(6, Math.max(1, Number(query.limit || 5)))

  if (!q) {
    return { found: false, candidates: [] }
  }

  const cacheKey = `v2__${cityId}__${q.toLowerCase()}__${limit}`
  const cached = await readCacheItem(cacheKey)
  if (cached) {
    const first = cached.candidates[0]
    return {
      found: Boolean(first),
      cached: true,
      ...(first || {}),
      candidates: cached.candidates
    }
  }

  const ctx = CITY_SEARCH_CONTEXT[cityId] || CITY_SEARCH_CONTEXT.busan
  const googleKey = process.env.GOOGLE_MAPS_API_KEY
  let candidates: GeocodeCandidate[] = []

  // 若已設定 Google Maps API Key，優先用 Google Places Text Search（含營業時間與簡介）
  if (googleKey) {
    try {
      const res = await $fetch<{
        places?: Array<{
          displayName?: { text?: string }
          formattedAddress?: string
          editorialSummary?: { text?: string }
          websiteUri?: string
          regularOpeningHours?: { weekdayDescriptions?: string[] }
          location?: { latitude?: number; longitude?: number }
        }>
      }>('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': googleKey,
          'X-Goog-FieldMask':
            'places.displayName,places.formattedAddress,places.editorialSummary,places.websiteUri,places.regularOpeningHours,places.location'
        },
        body: {
          textQuery: `${q} ${ctx.suffix}`,
          languageCode: 'zh-TW',
          maxResultCount: limit
        }
      })

      candidates = (res?.places || [])
        .filter((p) => p.location?.latitude && p.location?.longitude)
        .map((p) => ({
          name: p.displayName?.text || q,
          displayName: p.formattedAddress || p.displayName?.text || q,
          lat: Number(p.location!.latitude!.toFixed(5)),
          lng: Number(p.location!.longitude!.toFixed(5)),
          category: '景點' as const,
          stayMinutes: 90,
          openHours:
            p.regularOpeningHours?.weekdayDescriptions?.[0] || '依現場營業公告',
          summary:
            p.editorialSummary?.text ||
            `地址：${p.formattedAddress || q}`,
          website: p.websiteUri,
          source: 'google_places' as const
        }))
    } catch {
      // 失敗時降級至免費 Nominatim
    }
  }

  // 免 Key 免費方案：OpenStreetMap Nominatim（開啟 extratags=1 抓取營業時間、官網與維基百科簡介）
  if (candidates.length === 0) {
    try {
      const buildNominatimUrl = (searchQuery: string, bounded: boolean) => {
        const u = new URL('https://nominatim.openstreetmap.org/search')
        u.searchParams.set('format', 'json')
        u.searchParams.set('limit', String(limit))
        u.searchParams.set('extratags', '1')
        u.searchParams.set('accept-language', 'zh-TW,zh,en')
        if (bounded) {
          u.searchParams.set('viewbox', ctx.viewbox)
          u.searchParams.set('bounded', '1')
        }
        u.searchParams.set('q', searchQuery)
        return u.toString()
      }

      type OsmItem = {
        name?: string
        class?: string
        type?: string
        lat: string
        lon: string
        display_name: string
        extratags?: Record<string, string>
      }

      let results = await $fetch<OsmItem[]>(buildNominatimUrl(q, true), {
        headers: { 'User-Agent': 'TripFly-SEO-Planner/1.0 (local-dev)' }
      })

      // 若原字串沒命中，先清掉郵遞區號／樓層（適合完整日韓文地址）再重試
      const cleaned = cleanAddressQuery(q)
      if ((!results || results.length === 0) && cleaned && cleaned !== q) {
        results = await $fetch<OsmItem[]>(buildNominatimUrl(cleaned, false), {
          headers: { 'User-Agent': 'TripFly-SEO-Planner/1.0 (local-dev)' }
        })
      }

      // 若仍未命中，再加上城市英文關鍵字放寬搜尋
      if (!results || results.length === 0) {
        results = await $fetch<OsmItem[]>(
          buildNominatimUrl(`${cleaned || q} ${ctx.suffix.split(' ')[0]}`, false),
          { headers: { 'User-Agent': 'TripFly-SEO-Planner/1.0 (local-dev)' } }
        )
      }

      const validResults = (results || []).filter((r) => r.lat && r.lon)

      // 僅對第 1 筆最相關結果額外嘗試抓維基百科簡介，兼顧速度與豐富度
      candidates = await Promise.all(
        validResults.map(async (r, idx) => {
          const tags = r.extratags || {}
          const { category, stayMinutes } = inferCategoryAndStay(r.class, r.type)
          const shortTitle =
            r.name?.trim() || r.display_name.split(',')[0]?.trim() || q
          const openHours = tags.opening_hours || '依現場營業公告'
          const website = tags.website || tags.url || tags['contact:website']

          let summary = `位於 ${r.display_name.split(',').slice(0, 3).join(' ')}`
          if (idx === 0 && tags.wikipedia) {
            const wikiText = await fetchWikiSummary(tags.wikipedia)
            if (wikiText) summary = wikiText
          } else if (tags.description) {
            summary = tags.description
          }

          return {
            name: shortTitle,
            displayName: r.display_name,
            lat: Number(Number(r.lat).toFixed(5)),
            lng: Number(Number(r.lon).toFixed(5)),
            category,
            stayMinutes,
            openHours,
            summary,
            website,
            source: 'nominatim' as const
          }
        })
      )
    } catch {
      candidates = []
    }
  }

  if (candidates.length > 0) {
    await saveCache(cacheKey, {
      query: q,
      cityId,
      candidates,
      updatedAt: new Date().toISOString()
    })
  }

  const first = candidates[0]
  return {
    found: Boolean(first),
    cached: false,
    ...(first || {}),
    candidates
  }
})
