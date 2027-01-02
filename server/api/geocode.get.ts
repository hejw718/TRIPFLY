import type { CityId, PlaceCategory } from '~/types/travel'
import { cleanOpenHours, summarizeWeekdayDescriptions } from '~/utils/openHours'
import { geminiResponseText, stripCodeFence } from '~/utils/aiJson'
import { enforceRateLimit, releaseAiQuota, reserveAiQuota } from '~/server/utils/rateLimit'
import { GEMINI_IMAGE_FALLBACK_MODELS } from '~/server/utils/geminiImage'
import { withCombos, type BaseCityId } from '~/data/cityCombos'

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
  mapsUrl?: string
  googlePlaceId?: string
  source: 'nominatim' | 'photon' | 'google_places' | 'google_maps_link' | 'gsi' | 'gemini_address'
}

interface GeocodeCacheRecord {
  query: string
  cityId: CityId
  candidates: GeocodeCandidate[]
  updatedAt: string
}

const STORAGE_PREFIX = 'geocode:'

const BASE_SEARCH_CONTEXT: Record<BaseCityId, { suffix: string; viewbox: string }> = {
  busan: { suffix: 'Busan South Korea', viewbox: '128.80,35.35,129.30,34.95' },
  seoul: { suffix: 'Seoul South Korea', viewbox: '126.35,37.70,127.20,37.40' },
  kansai: { suffix: 'Osaka Kyoto Kobe Japan', viewbox: '135.05,35.15,135.95,34.35' },
  tokyo: { suffix: 'Tokyo Japan', viewbox: '139.50,35.85,140.45,35.50' },
  okinawa: { suffix: 'Okinawa Japan', viewbox: '127.55,26.85,128.20,26.05' },
  shikoku: { suffix: 'Takamatsu Matsuyama Kagawa Ehime Japan', viewbox: '132.60,34.55,134.45,33.75' },
  jeju: { suffix: 'Jeju South Korea', viewbox: '126.10,33.60,127.00,33.10' },
  hokkaido: { suffix: 'Sapporo Hakodate Hokkaido Japan', viewbox: '139.90,44.10,143.10,41.55' }
}
// 多城市組合：兩城名稱都帶、範圍取兩城外框（viewbox 是 西,北,東,南）
const CITY_SEARCH_CONTEXT: Record<CityId, { suffix: string; viewbox: string }> = withCombos(BASE_SEARCH_CONTEXT, (a, b) => {
  const [aw, an, ae, as] = a.viewbox.split(',').map(Number)
  const [bw, bn, be, bs] = b.viewbox.split(',').map(Number)
  const box = [Math.min(aw, bw), Math.max(an, bn), Math.max(ae, be), Math.min(as, bs)]
  return { suffix: `${a.suffix.replace(/ (South Korea|Japan)$/, '')} ${b.suffix}`, viewbox: box.map((n) => n.toFixed(2)).join(',') }
})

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
        headers: { 'User-Agent': 'SmoothWay-SEO-Planner/1.0' }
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

const COUNTRY_NAME_TRANSLATIONS: Array<[RegExp, string]> = [
  [/紐西蘭|新西蘭|新西兰/g, ' New Zealand '],
  [/澳大利亞|澳洲/g, ' Australia '],
  [/南韓|韓國|韩国/g, ' South Korea '],
  [/日本/g, ' Japan '],
  [/台灣|臺灣|台湾/g, ' Taiwan '],
  [/泰國|泰国/g, ' Thailand '],
  [/越南/g, ' Vietnam '],
  [/新加坡/g, ' Singapore '],
  [/馬來西亞|马来西亚/g, ' Malaysia '],
  [/菲律賓|菲律宾/g, ' Philippines '],
  [/印尼/g, ' Indonesia '],
  [/美國|美国/g, ' United States '],
  [/加拿大/g, ' Canada '],
  [/英國|英国/g, ' United Kingdom '],
  [/法國|法国/g, ' France '],
  [/德國|德国/g, ' Germany '],
  [/義大利|意大利/g, ' Italy '],
  [/西班牙/g, ' Spain '],
]

function stripDiacritics(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

function normalizeGeocodeQuery(raw: string): string {
  let value = raw.normalize('NFKC')
  for (const [pattern, replacement] of COUNTRY_NAME_TRANSLATIONS) {
    value = value.replace(pattern, replacement)
  }
  return cleanAddressQuery(
    value
      .replace(/[，。；、]/g, ', ')
      .replace(/\s*,\s*/g, ', ')
      .replace(/\s+/g, ' ')
      .replace(/^[,\s]+|[,\s]+$/g, ''),
  )
}

function removePostcode(value: string): string {
  return value
    .replace(/\b\d{3,6}\b(?=\s*(?:,|$|New Zealand|Australia|South Korea|Japan|Taiwan|Thailand|Vietnam|Singapore|Malaysia|Philippines|Indonesia|United States|Canada|United Kingdom|France|Germany|Italy|Spain)\b)/gi, '')
    .replace(/\s+,/g, ',')
    .replace(/,\s*,/g, ',')
    .replace(/\s+/g, ' ')
    .replace(/^[,\s]+|[,\s]+$/g, '')
    .trim()
}

// 地址常從 Google Maps 複製成「141 Western Road, Ngongotahā, Rotorua 3010紐西蘭」：
// 中文國名黏住郵遞區號、毛利語變音符號、郵遞區號都可能讓 Nominatim 查不到。
// 依序產生由精確到寬鬆的查詢變體，任一命中即停。
export function buildGeocodeQueryVariants(raw: string, context = ''): string[] {
  const normalized = normalizeGeocodeQuery(raw)
  const withoutPostcode = removePostcode(normalized)
  const plain = stripDiacritics(withoutPostcode)
  const segments = plain.split(',').map((part) => part.trim()).filter(Boolean)
  const variants: string[] = []
  const push = (value?: string) => {
    const cleaned = (value || '').replace(/\s+/g, ' ').replace(/^[,\s]+|[,\s]+$/g, '').trim()
    if (cleaned && !variants.some((item) => item.toLowerCase() === cleaned.toLowerCase())) {
      variants.push(cleaned)
    }
  }

  push(plain)
  // 訂房網站常見「中文名 (English Name)」雙語寫法（例：大和Roynet飯店 - 松山 (Daiwa Roynet Hotel Matsuyama)），
  // 整串丟給 OSM 幾乎必敗；把括號內的英文／原文名稱與括號外名稱拆成獨立查詢變體。
  const parenMatch = plain.match(/^(.+?)\s*\(([^()]{3,})\)\s*$/)
  const parenInner = parenMatch?.[2]?.trim() || ''
  const parenOuter = parenMatch?.[1]?.replace(/\s*[-–—|·]\s*/g, ' ').trim() || ''
  if (parenInner) push(parenInner)
  if (parenOuter) push(parenOuter)
  push(withoutPostcode)
  push(normalized)

  if (segments.length >= 2) {
    // 街道＋最後的城市／國家（略過 suburb），例如 141 Western Road, Rotorua New Zealand
    push(`${segments[0]}, ${segments[segments.length - 1]}`)
    // 街道＋suburb＋國家，例如 141 Western Road, Ngongotaha, New Zealand
    const country = segments[segments.length - 1].match(
      /(New Zealand|Australia|South Korea|Japan|Taiwan|Thailand|Vietnam|Singapore|Malaysia|Philippines|Indonesia|United States|Canada|United Kingdom|France|Germany|Italy|Spain)$/i,
    )?.[1]
    if (country) push(`${segments[0]}, ${segments[1]}, ${country}`)
    // 去掉門牌號的路名＋城市，地址門牌未收錄時至少定位到該路段
    const streetWithoutNumber = segments[0].replace(/^\d+[A-Za-z]?\s+/, '')
    if (streetWithoutNumber !== segments[0]) {
      push(`${streetWithoutNumber}, ${segments[segments.length - 1]}`)
    }
  }

  const normalizedContext = normalizeGeocodeQuery(context)
  if (normalizedContext) {
    if (parenInner && !parenInner.toLowerCase().includes(normalizedContext.toLowerCase())) {
      push(`${parenInner} ${normalizedContext}`)
    }
    if (!plain.toLowerCase().includes(normalizedContext.toLowerCase())) {
      push(`${plain} ${normalizedContext}`)
      push(`${stripDiacritics(normalized)} ${stripDiacritics(normalizedContext)}`)
    }
  }

  return variants.slice(0, 8)
}

const ZH_TO_JP_ADDR_CHARS: Record<string, string> = {
  縣: '県',
  區: '区',
  廣: '広',
  濱: '浜',
  澀: '渋',
  澤: '沢',
  臺: '台',
  驛: '駅',
}

/** 清理日本地址供國土地理院（GSI）免費地址查詢：繁中漢字轉日文常用字、去郵遞區號與國名 */
export function normalizeJapanGsiAddress(raw: string): string {
  const converted = raw
    .normalize('NFKC')
    .replace(/[縣區廣濱澀澤臺驛]/g, (ch) => ZH_TO_JP_ADDR_CHARS[ch] || ch)
    .replace(/〒\s*\d{3}-?\d{4}/g, '')
    .replace(/(?:^|[\s,，])(日本|Japan)(?:$|[\s,，])/gi, ' ')
  return cleanAddressQuery(converted).replace(/[,，]/g, ' ').replace(/\s+/g, ' ').trim()
}

export function isJapaneseAddressLike(addr: string): boolean {
  return /[都道府県市区町村]/.test(addr) && /(\d|丁目|番)/.test(addr)
}

/** 驗證 Gemini 回傳的官方名稱與街道地址（不收經緯度，座標一律再交給真實圖資定位） */
export function parseGeminiAddressLookup(
  raw: unknown,
): { localName?: string; address?: string; englishAddress?: string } | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.found === false) return null
  const cleanField = (v: unknown) => {
    if (typeof v !== 'string') return undefined
    const s = v.replace(/\s+/g, ' ').trim().slice(0, 120)
    if (!s || /^(不確定|未知|查無|無|沒有|n\/a|none|unknown|null)$/i.test(s)) return undefined
    return s
  }
  const localName = cleanField(r.localName)
  const address = cleanField(r.address)
  const englishAddress = cleanField(r.englishAddress)
  if (!localName && !address && !englishAddress) return null
  return { localName, address, englishAddress }
}

// 允許 Google Maps 各地區官方網域（含 .com.tw / .co.jp / .co.kr 與 maps.app.goo.gl），同時杜絕任意外站 SSRF
const ALLOWED_GMAPS_HOST_RE =
  /^(maps\.app\.goo\.gl|goo\.gl|consent\.google\.com|(www\.|maps\.)?google\.(com|com\.tw|co\.jp|co\.kr|com\.hk|co\.uk|com\.au|ca|de|fr|es|it|sg|my|th))$/i

function isAllowedGoogleMapsHost(hostname: string): boolean {
  return ALLOWED_GMAPS_HOST_RE.test(hostname.toLowerCase())
}

function extractGoogleMapsUrl(raw: string): { url: string; prefixText: string } | null {
  const match = raw.match(/https?:\/\/[^\s]+/i)
  if (!match) return null
  const candidateUrl = match[0].replace(/[),.。，]+$/, '')
  try {
    const parsed = new URL(candidateUrl)
    const host = parsed.hostname.toLowerCase()
    if (!isAllowedGoogleMapsHost(host)) return null
    if (
      host !== 'maps.app.goo.gl' &&
      !host.startsWith('maps.') &&
      !parsed.pathname.toLowerCase().includes('maps') &&
      host !== 'goo.gl'
    ) {
      return null
    }
    const prefixText = raw
      .slice(0, match.index || 0)
      .replace(/[-–—:：|\s]+$/, '')
      .trim()
    return { url: candidateUrl, prefixText }
  } catch {
    return null
  }
}

// 標準 Open Location Code (Google Plus Code) 離線解碼器（例如 8Q7F5344+8M8 → 精準經緯度）
const OLC_ALPHABET = '23456789CFGHJMPQRVWX'
function decodePlusCode(rawCode: string): { lat: number; lng: number } | null {
  const cleaned = rawCode.trim().toUpperCase().replace(/\+/g, '')
  if (cleaned.length < 8 || cleaned.length > 15) return null
  for (const ch of cleaned) {
    if (!OLC_ALPHABET.includes(ch)) return null
  }
  const pairLen = Math.min(10, cleaned.length - (cleaned.length % 2))
  let lat = 0
  let lng = 0
  let latRes = 20
  let lngRes = 20
  for (let i = 0; i < pairLen; i += 2) {
    const latDigit = OLC_ALPHABET.indexOf(cleaned[i])
    const lngDigit = OLC_ALPHABET.indexOf(cleaned[i + 1])
    if (latDigit < 0 || lngDigit < 0) return null
    lat += latDigit * latRes
    lng += lngDigit * lngRes
    if (i + 2 < pairLen) {
      latRes /= 20
      lngRes /= 20
    }
  }
  let latHeight = latRes
  let lngWidth = lngRes
  // 處理 10 碼後的 4x5 精細格點
  for (let i = 10; i < cleaned.length; i++) {
    const digit = OLC_ALPHABET.indexOf(cleaned[i])
    if (digit < 0) return null
    const row = Math.floor(digit / 4)
    const col = digit % 4
    latHeight /= 5
    lngWidth /= 4
    lat += row * latHeight
    lng += col * lngWidth
  }
  const centerLat = lat + latHeight / 2 - 90
  const centerLng = lng + lngWidth / 2 - 180
  if (centerLat < -90 || centerLat > 90 || centerLng < -180 || centerLng > 180) return null
  return { lat: centerLat, lng: centerLng }
}

function parseCoordsAndNameFromGoogleUrl(urlStr: string): {
  lat: number | null
  lng: number | null
  placeName: string
} {
  let lat: number | null = null
  let lng: number | null = null
  let placeName = ''

  // 1. 優先取真實地點座標 !3dLAT!4dLNG（比 @視角中心 更精準）
  const bangMatch = urlStr.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)
  if (bangMatch) {
    lat = Number(bangMatch[1])
    lng = Number(bangMatch[2])
  }

  // 2. 次選 @LAT,LNG
  if (lat === null || lng === null) {
    const atMatch = urlStr.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
    if (atMatch) {
      lat = Number(atMatch[1])
      lng = Number(atMatch[2])
    }
  }

  // 3. 新版 Google Maps App 短網址展開常夾帶 !20s<PlusCode>（例如 !20s8Q7F5344%2B8M8）
  if (lat === null || lng === null) {
    const plusMatch = urlStr.match(/!20s([23456789CFGHJMPQRVWX]+(?:%2B|\+)[23456789CFGHJMPQRVWX]*)/i)
    if (plusMatch?.[1]) {
      try {
        const decodedCode = decodeURIComponent(plusMatch[1])
        const coords = decodePlusCode(decodedCode)
        if (coords) {
          lat = coords.lat
          lng = coords.lng
        }
      } catch {
        // 忽略解碼失敗
      }
    }
  }

  // 4. 次選 ?q=LAT,LNG 或 ?ll=LAT,LNG
  if (lat === null || lng === null) {
    try {
      const u = new URL(urlStr)
      const qParam = u.searchParams.get('q') || u.searchParams.get('ll') || ''
      const qCoord = qParam.match(/^(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)$/)
      if (qCoord) {
        lat = Number(qCoord[1])
        lng = Number(qCoord[2])
      } else if (qParam && !placeName) {
        placeName = qParam.trim()
      }
    } catch {
      // 忽略
    }
  }

  // 5. 從 /maps/place/名稱/ 抽出店名
  const placePathMatch = urlStr.match(/\/maps\/place\/([^/]+)/i)
  if (placePathMatch && placePathMatch[1]) {
    try {
      const decoded = decodeURIComponent(placePathMatch[1].replace(/\+/g, ' ')).trim()
      if (decoded && !/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(decoded)) {
        placeName = decoded
      }
    } catch {
      // 忽略解碼失敗
    }
  }

  return { lat, lng, placeName }
}

async function tryResolveGoogleMapsLink(
  raw: string,
  citySuffix = '',
  googleKey?: string,
): Promise<GeocodeCandidate | null> {
  const extracted = extractGoogleMapsUrl(raw)
  if (!extracted) return null

  let finalUrl = extracted.url
  let pageTitle = ''

  // 若為短網址或尚未帶精準座標，跟隨轉址拿到最終 Google Maps URL 與標題
  const initialParsed = parseCoordsAndNameFromGoogleUrl(finalUrl)
  const needsExpand =
    finalUrl.includes('maps.app.goo.gl') ||
    finalUrl.includes('goo.gl/maps') ||
    initialParsed.lat === null ||
    !initialParsed.placeName

  let htmlLat: number | null = null
  let htmlLng: number | null = null

  if (needsExpand) {
    try {
      let currentUrl = finalUrl
      let finalResponse: Response | null = null
      // 手動逐跳檢查轉址（最多 5 跳），每跳皆驗證目標仍在 Google 官方白名單網域內
      for (let hop = 0; hop < 5; hop++) {
        const parsedHop = new URL(currentUrl)
        if (
          (parsedHop.protocol !== 'https:' && parsedHop.protocol !== 'http:') ||
          !isAllowedGoogleMapsHost(parsedHop.hostname)
        ) {
          break
        }
        // 若被導到 consent.google.com，直接從 continue 參數取出真正的 Google Maps 目標網址
        if (parsedHop.hostname.toLowerCase() === 'consent.google.com') {
          const cont = parsedHop.searchParams.get('continue')
          if (cont) {
            const contUrl = new URL(cont)
            if (isAllowedGoogleMapsHost(contUrl.hostname)) {
              currentUrl = contUrl.toString()
              finalUrl = currentUrl
              continue
            }
          }
          break
        }
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 4500)
        // maps.app.goo.gl / goo.gl 看到瀏覽器 UA 會回傳 200 DurableDeepLinkUi 前端跳轉頁；
        // 使用一般 HTTP Client UA 才會直接回傳 302 Location（內含真實地點名稱與 Plus Code / 座標）。
        const isShortLinkHost =
          parsedHop.hostname.toLowerCase() === 'maps.app.goo.gl' ||
          parsedHop.hostname.toLowerCase() === 'goo.gl'
        const res = await fetch(currentUrl, {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent': isShortLinkHost
              ? 'SmoothWay-LinkResolver/1.0'
              : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8',
          },
        })
        clearTimeout(timer)
        const location = res.headers.get('location')
        if (res.status >= 300 && res.status < 400 && location) {
          const nextUrl = new URL(location, currentUrl)
          if (!isAllowedGoogleMapsHost(nextUrl.hostname)) {
            break
          }
          currentUrl = nextUrl.toString()
          finalUrl = currentUrl
          // 若轉址後的 URL 本身已含精準座標與地點名稱，就不必再多發一次慢速 HTML 請求
          const midParsed = parseCoordsAndNameFromGoogleUrl(finalUrl)
          if (midParsed.lat !== null && midParsed.lng !== null && (extracted.prefixText || midParsed.placeName)) {
            break
          }
          continue
        }
        finalResponse = res
        finalUrl = currentUrl
        break
      }

      if (finalResponse) {
        const html = (await finalResponse.text()).slice(0, 80000)
        const ogTitleMatch = html.match(/property=["']og:title["'][^>]*content=["']([^"']+)["']/i)
          || html.match(/content=["']([^"']+)["'][^>]*property=["']og:title["']/i)
        const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
        const rawTitle = (ogTitleMatch?.[1] || titleMatch?.[1] || '')
          .replace(/\s*[-–—·]\s*Google\s*(Maps|地圖).*$/i, '')
          .replace(/^Google\s*(Maps|地圖)\s*$/i, '')
          .trim()
        if (rawTitle) {
          pageTitle = rawTitle
        }
        // 從 Google Maps 靜態縮圖 meta (center=LAT%2CLNG) 或內嵌連結抽座標
        const centerMatch = html.match(/center=(-?\d+\.\d+)(?:%2C|,)(-?\d+\.\d+)/i)
        const htmlBangMatch = html.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)
        if (htmlBangMatch) {
          htmlLat = Number(htmlBangMatch[1])
          htmlLng = Number(htmlBangMatch[2])
        } else if (centerMatch) {
          htmlLat = Number(centerMatch[1])
          htmlLng = Number(centerMatch[2])
        }
      }
    } catch {
      // 展開逾時或失敗時仍嘗試使用原始網址已有的資訊
    }
  }

  const parsed = parseCoordsAndNameFromGoogleUrl(finalUrl)
  let lat = parsed.lat ?? htmlLat
  let lng = parsed.lng ?? htmlLng
  let finalName = extracted.prefixText || parsed.placeName || pageTitle
  let displayName = finalName || 'Google Maps 分享地點'
  let category: PlaceCategory = '景點'
  let stayMinutes = 90
  let openHours = ''
  let googlePlaceId = ''

  // 第 2 層：Google Places 查營業時間（有 key 才查）。
  // 以前只有「連結抓不到座標」才查 Places，連結本身帶座標時只做
  // Nominatim 反查（幾乎沒有營業時間），所以貼了 Maps 連結還是沒營業時間。
  // 現在不管有沒有座標都查：連結帶 query_place_id 就直接查該地點，
  // 否則用店名＋城市搜尋，並以連結座標做 locationBias 挑最近的一筆。
  if (googleKey && (finalName || lat === null)) {
    try {
      const placeIdMatch = finalUrl.match(/[?&]query_place_id=([^&]+)/)
      const urlPlaceId = placeIdMatch ? decodeURIComponent(placeIdMatch[1]) : ''
      type GPlace = {
        id?: string
        displayName?: { text?: string }
        formattedAddress?: string
        location?: { latitude?: number; longitude?: number }
        regularOpeningHours?: { weekdayDescriptions?: string[] }
      }
      let gp: GPlace | undefined
      if (urlPlaceId) {
        gp = await $fetch<GPlace>(
          `https://places.googleapis.com/v1/places/${encodeURIComponent(urlPlaceId)}`,
          {
            headers: {
              'X-Goog-Api-Key': googleKey,
              'X-Goog-FieldMask':
                'id,displayName,formattedAddress,regularOpeningHours,location'
            }
          }
        )
      } else if (finalName) {
        const gpRes = await $fetch<{ places?: GPlace[] }>(
          'https://places.googleapis.com/v1/places:searchText',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': googleKey,
              'X-Goog-FieldMask':
                'places.id,places.displayName,places.formattedAddress,places.regularOpeningHours,places.location'
            },
            body: {
              textQuery: citySuffix ? `${finalName} ${citySuffix}` : finalName,
              languageCode: 'zh-TW',
              maxResultCount: 5,
              ...(lat !== null && lng !== null
                ? {
                    locationBias: {
                      circle: {
                        center: { latitude: lat, longitude: lng },
                        radius: 1000
                      }
                    }
                  }
                : {})
            }
          }
        )
        const withLoc = (gpRes?.places || []).filter(
          (pl) =>
            typeof pl.location?.latitude === 'number' &&
            typeof pl.location?.longitude === 'number'
        )
        gp =
          lat !== null && lng !== null
            ? withLoc.sort(
                (a, b) =>
                  Math.hypot(a.location!.latitude! - lat!, a.location!.longitude! - lng!) -
                  Math.hypot(b.location!.latitude! - lat!, b.location!.longitude! - lng!)
              )[0]
            : withLoc[0] || gpRes?.places?.[0]
      }
      if (gp) {
        googlePlaceId = gp.id || urlPlaceId
        const hours = summarizeWeekdayDescriptions(
          gp.regularOpeningHours?.weekdayDescriptions
        )
        if (hours) openHours = hours
        if (lat === null && gp.location?.latitude && gp.location?.longitude) {
          lat = gp.location.latitude
          lng = gp.location.longitude
          displayName = gp.formattedAddress || gp.displayName?.text || displayName
        }
      }
    } catch {
      // 忽略 Google Places 查詢失敗，繼續退回免費 Nominatim
    }
  }

  // 第 2b 層：若仍沒座標（未設 Google Key 或查無結果），用免費 Nominatim 補查座標（優先帶城市語境，查不到再查原名）
  if ((lat === null || lng === null) && finalName) {
    const queriesToTry = citySuffix ? [`${finalName} ${citySuffix}`, finalName] : [finalName]
    for (const qText of queriesToTry) {
      try {
        const u = new URL('https://nominatim.openstreetmap.org/search')
        u.searchParams.set('format', 'json')
        u.searchParams.set('limit', '1')
        u.searchParams.set('extratags', '1')
        u.searchParams.set('accept-language', 'zh-TW,zh,en')
        u.searchParams.set('q', qText)
        const items = await $fetch<Array<{ lat: string; lon: string; display_name: string; class?: string; type?: string; extratags?: Record<string, string> }>>(
          u.toString(),
          { headers: { 'User-Agent': 'SmoothWay-SEO-Planner/1.0' } },
        )
        if (items?.[0]?.lat && items?.[0]?.lon) {
          lat = Number(items[0].lat)
          lng = Number(items[0].lon)
          displayName = items[0].display_name || displayName
          const inferred = inferCategoryAndStay(items[0].class, items[0].type)
          category = inferred.category
          stayMinutes = inferred.stayMinutes
          if (items[0].extratags?.opening_hours) {
            openHours = cleanOpenHours(items[0].extratags.opening_hours)
          }
          break
        }
      } catch {
        // 忽略補查失敗
      }
    }
  } else if (lat !== null && lng !== null) {
    // 已有精準座標時，用免費 reverse geocode 補地址與分類
    try {
      const u = new URL('https://nominatim.openstreetmap.org/reverse')
      u.searchParams.set('format', 'json')
      u.searchParams.set('lat', String(lat))
      u.searchParams.set('lon', String(lng))
      u.searchParams.set('extratags', '1')
      u.searchParams.set('accept-language', 'zh-TW,zh,en')
      const rev = await $fetch<{ name?: string; display_name?: string; class?: string; type?: string; extratags?: Record<string, string> }>(
        u.toString(),
        { headers: { 'User-Agent': 'SmoothWay-SEO-Planner/1.0' } },
      )
      if (rev?.display_name) {
        displayName = rev.display_name
      }
      if (!finalName && rev?.name) {
        finalName = rev.name
      }
      if (rev?.class || rev?.type) {
        const inferred = inferCategoryAndStay(rev.class, rev.type)
        category = inferred.category
        stayMinutes = inferred.stayMinutes
      }
      if (rev?.extratags?.opening_hours) {
        openHours = cleanOpenHours(rev.extratags.opening_hours)
      }
    } catch {
      // 忽略反查失敗，保留 Google Maps 精準座標
    }
  }

  if (lat === null || lng === null) return null

  return {
    name: finalName || displayName.split(',')[0]?.trim() || 'Google Maps 地點',
    displayName,
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
    category,
    stayMinutes,
    openHours,
    summary: `已從 Google Maps 分享連結自動對齊座標：${displayName.split(',').slice(0, 3).join(' ')}`,
    website: extracted.url,
    mapsUrl: extracted.url,
    googlePlaceId: googlePlaceId || undefined,
    source: 'google_maps_link',
  }
}

const GENERIC_GEOCODE_TOKENS = new Set([
  'road', 'rd', 'street', 'st', 'avenue', 'ave', 'drive', 'dr', 'lane', 'ln',
  'new', 'zealand', 'australia', 'south', 'korea', 'japan', 'taiwan',
  'thailand', 'vietnam', 'singapore', 'malaysia', 'philippines', 'indonesia',
  'united', 'states', 'canada', 'kingdom', 'france', 'germany', 'italy', 'spain',
])

function geocodeTokens(value: string): string[] {
  return stripDiacritics(normalizeGeocodeQuery(value).toLowerCase())
    .split(/[^a-z0-9\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]+/)
    .filter((token) => token.length >= 2 && !GENERIC_GEOCODE_TOKENS.has(token))
}

// 避免只對到城市就誤判成功（例如不存在的店名只回 Rotorua 市中心），
// 也讓帶門牌號／建築物的結果排在整條路前面。
export function scoreGeocodeMatch(
  query: string,
  context: string,
  candidateText: string,
  candidateClass = '',
  candidateType = '',
  houseNumber = '',
): number {
  const contextTokens = new Set(geocodeTokens(context))
  const specificTokens = [...new Set(geocodeTokens(query))].filter(
    (token) => !contextTokens.has(token) && !/^\d+$/.test(token),
  )
  const haystack = stripDiacritics(candidateText.toLowerCase())
  const matched = specificTokens.filter((token) => haystack.includes(token))
  const queryHouseNumber = normalizeGeocodeQuery(query).match(/^\s*(\d+[A-Za-z]?)\b/)?.[1]
  const houseMatched = Boolean(
    queryHouseNumber &&
      (houseNumber.toLowerCase() === queryHouseNumber.toLowerCase() ||
        new RegExp(`(^|[^0-9])${queryHouseNumber}([^0-9]|$)`).test(candidateText)),
  )
  if (specificTokens.length >= 2 && matched.length < 2 && !houseMatched) return -1
  if (specificTokens.length === 1 && matched.length < 1 && !houseMatched) return -1

  let score = matched.length * 10
  if (houseMatched) score += 50
  const cls = candidateClass.toLowerCase()
  const type = candidateType.toLowerCase()
  if (['building', 'amenity', 'tourism', 'leisure', 'shop', 'historic'].includes(cls)) score += 12
  if (cls === 'highway') score -= 15
  if (cls === 'place' && ['city', 'town', 'village', 'suburb', 'hamlet'].includes(type) && queryHouseNumber) {
    score -= 20
  }
  return score
}

// 免 Key 免費多筆地點搜尋建議 API（同步支援 Google Maps 分享連結、地標、餐廳與日韓完整地址）
export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'geocode', 120, 60 * 1000)
  const query = getQuery(event)
  const q = String(query.q || '').trim()
  const cityId = String(query.city || 'busan') as CityId
  const customCity = String(query.customCity || '').trim()
  const limit = Math.min(6, Math.max(1, Number(query.limit || 5)))

  if (!q) {
    return { found: false, candidates: [] }
  }

  const cacheKey = `v10__${customCity ? `custom:${customCity.toLowerCase()}` : cityId}__${q.toLowerCase()}__${limit}`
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
  const cfEnv = (event?.context as any)?.cloudflare?.env || {}
  const config = useRuntimeConfig(event)
  const googleKey = String(
    cfEnv.GOOGLE_MAPS_API_KEY ||
      cfEnv.NUXT_GOOGLE_MAPS_API_KEY ||
      config.googleMapsApiKey ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '',
  ).trim()
  let candidates: GeocodeCandidate[] = []

  // 0. 優先辨識 Google Maps 分享連結（短網址 maps.app.goo.gl 或完整網址皆可自動展開對齊）
  const gmapsResolved = await tryResolveGoogleMapsLink(q, customCity || ctx.suffix, googleKey)
  if (gmapsResolved) {
    candidates = [gmapsResolved]
  }

  // 若已設定 Google Maps API Key，優先用 Google Places Text Search（含營業時間與簡介）
  if (candidates.length === 0 && googleKey) {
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
            'places.id,places.displayName,places.formattedAddress,places.editorialSummary,places.websiteUri,places.regularOpeningHours,places.location'
        },
        body: {
          textQuery: buildGeocodeQueryVariants(q, customCity || ctx.suffix)[0] || q,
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
            summarizeWeekdayDescriptions(p.regularOpeningHours?.weekdayDescriptions),
          summary:
            p.editorialSummary?.text ||
            `地址：${p.formattedAddress || q}`,
          website: p.websiteUri,
          googlePlaceId: (p as { id?: string }).id,
          source: 'google_places' as const
        }))
    } catch {
      // 失敗時降級至免費 Nominatim
    }
  }

  // 免 Key 免費方案：OpenStreetMap Nominatim（開啟 extratags=1 與 namedetails=1 抓取多語名稱、營業時間、官網與維基百科簡介）
  if (candidates.length === 0) {
    try {
      const buildNominatimUrl = (searchQuery: string, bounded: boolean) => {
        const u = new URL('https://nominatim.openstreetmap.org/search')
        u.searchParams.set('format', 'json')
        u.searchParams.set('limit', String(Math.max(limit, 5)))
        u.searchParams.set('extratags', '1')
        u.searchParams.set('namedetails', '1')
        u.searchParams.set('addressdetails', '1')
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
        namedetails?: Record<string, string>
        extratags?: Record<string, string>
        address?: Record<string, string | undefined>
      }

      // 自訂其他國家／城市時不鎖定日韓 viewbox，改以全球搜尋＋城市名稱輔助。
      // 地址依序試完整地址、括號拆解英文名、去郵遞區號、去變音符號、街道＋城市等變體。
      const queryVariants = buildGeocodeQueryVariants(
        q,
        customCity || ctx.suffix.split(' ')[0],
      )
      const contextForScoring = customCity || ctx.suffix
      let scoredResults: Array<{ item: OsmItem; score: number }> = []
      for (const [variantIndex, variant] of queryVariants.entries()) {
        let results: OsmItem[] = []
        try {
          results = await $fetch<OsmItem[]>(
            buildNominatimUrl(variant, !customCity && variantIndex === 0),
            {
              headers: { 'User-Agent': 'SmoothWay-SEO-Planner/1.0 (local-dev)' }
            }
          )
        } catch {
          results = []
        }
        const scored = (results || [])
          .filter((item) => item.lat && item.lon)
          .map((item) => {
            // namedetails 含 name:en / name:ja / name:zh，避免查英文店名但回中文 display_name 時被誤殺
            const allNames = item.namedetails ? Object.values(item.namedetails).join(' ') : ''
            const candidateText = `${item.name || ''} ${allNames} ${item.display_name}`
            const houseNo = item.address?.house_number || ''
            return {
              item,
              score: Math.max(
                scoreGeocodeMatch(q, contextForScoring, candidateText, item.class, item.type, houseNo),
                scoreGeocodeMatch(variant, contextForScoring, candidateText, item.class, item.type, houseNo),
              ),
            }
          })
          .filter((entry) => entry.score >= 0)
        if (scored.length > 0) {
          const bestScore = Math.max(...scored.map((entry) => entry.score))
          const previousBest = scoredResults.length
            ? Math.max(...scoredResults.map((entry) => entry.score))
            : -1
          if (bestScore > previousBest) scoredResults = scored
          // 門牌號命中或多個關鍵字＋建築物命中就夠準，不再多查
          if (bestScore >= 40) break
        }
        if (variantIndex >= 3 && scoredResults.length > 0) break
      }

      const validResults = scoredResults
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((entry) => entry.item)

      // 僅對第 1 筆最相關結果額外嘗試抓維基百科簡介，兼顧速度與豐富度
      candidates = await Promise.all(
        validResults.map(async (r, idx) => {
          const tags = r.extratags || {}
          const { category, stayMinutes } = inferCategoryAndStay(r.class, r.type)
          const shortTitle =
            r.name?.trim() || r.display_name.split(',')[0]?.trim() || q
          const openHours = cleanOpenHours(tags.opening_hours)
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

  // Nominatim 查不到時改試 Photon（同為 OpenStreetMap 資料，對地址與變音符號較寬容）。
  // 門牌地址若 Nominatim 只回整條路（座標是路段中心，可能偏近 1 公里），
  // 也試 Photon，命中門牌號／建築物才取代。
  const addressLikeWeak =
    /^\s*\d+[A-Za-z]?\s+/.test(q) &&
    candidates.length > 0 &&
    candidates.every((candidate) => candidate.source === 'nominatim') &&
    !candidates.some((candidate) =>
      new RegExp(`(^|[^0-9])${q.trim().match(/^\d+[A-Za-z]?/)?.[0]}([^0-9]|$)`).test(
        candidate.displayName,
      ),
    )
  if (candidates.length === 0 || addressLikeWeak) {
    const photonVariants = buildGeocodeQueryVariants(
      q,
      customCity || ctx.suffix.split(' ')[0],
    ).slice(0, 4)
    for (const variant of photonVariants) {
      try {
        const u = new URL('https://photon.komoot.io/api/')
        u.searchParams.set('q', variant)
        u.searchParams.set('limit', String(Math.max(limit, 5)))
        u.searchParams.set('lang', 'en')
        const res = await $fetch<{
          features?: Array<{
            geometry?: { coordinates?: [number, number] }
            properties?: Record<string, string | undefined>
          }>
        }>(u.toString(), {
          headers: { 'User-Agent': 'SmoothWay-SEO-Planner/1.0 (local-dev)' }
        })
        const scoreFeature = (props: Record<string, string | undefined>) => {
          const text = [props.name, props.housenumber, props.street, props.city, props.county, props.state, props.country]
            .filter(Boolean)
            .join(' ')
          const ctxText = customCity || ctx.suffix
          const houseNo = props.housenumber || ''
          return Math.max(
            scoreGeocodeMatch(q, ctxText, text, props.osm_key, props.osm_value, houseNo),
            scoreGeocodeMatch(variant, ctxText, text, props.osm_key, props.osm_value, houseNo),
          )
        }
        const scoredFeatures = (res?.features || [])
          .filter(
            (feature) =>
              Array.isArray(feature.geometry?.coordinates) &&
              feature.geometry.coordinates.length >= 2,
          )
          .map((feature) => ({
            feature,
            score: scoreFeature(feature.properties || {}),
          }))
          .filter((entry) => entry.score >= 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, limit)
        const bestPhotonScore = scoredFeatures.length
          ? Math.max(...scoredFeatures.map((entry) => entry.score))
          : -1
        const features = scoredFeatures.map((entry) => entry.feature)
        if (features.length > 0 && (candidates.length === 0 || bestPhotonScore >= 40)) {
          candidates = features.map((feature) => {
            const [lng, lat] = feature.geometry!.coordinates!
            const props = feature.properties || {}
            const displayName = [
              props.name,
              [props.housenumber, props.street].filter(Boolean).join(' '),
              props.city || props.county,
              props.state,
              props.country,
            ]
              .filter(Boolean)
              .filter((part, index, parts) => parts.indexOf(part) === index)
              .join(', ')
            const { category, stayMinutes } = inferCategoryAndStay(
              props.osm_key,
              props.osm_value,
            )
            return {
              name: props.name || displayName.split(',')[0]?.trim() || q,
              displayName: displayName || q,
              lat: Number(Number(lat).toFixed(5)),
              lng: Number(Number(lng).toFixed(5)),
              category,
              stayMinutes,
              openHours: '',
              summary: `位於 ${displayName.split(',').slice(0, 3).join(' ')}`,
              source: 'photon' as const,
            }
          })
          break
        }
      } catch {
        // 單一變體失敗就試下一個，全部失敗才回報查不到
      }
    }
  }

  // 日本地址免費官方備援：國土地理院（GSI）地址搜尋（OSM 常查不到日本「丁目-番-号」地址）
  const lookupViaGsi = async (rawAddress: string): Promise<GeocodeCandidate[]> => {
    const gsiQuery = normalizeJapanGsiAddress(rawAddress)
    const isJapanContext = ctx.suffix.includes('Japan') || /[都道府県]|日本/.test(gsiQuery)
    if (!isJapanContext || !isJapaneseAddressLike(gsiQuery)) return []
    try {
      const u = new URL('https://msearch.gsi.go.jp/address-search/AddressSearch')
      u.searchParams.set('q', gsiQuery)
      const res = await $fetch<Array<{
        geometry?: { coordinates?: [number, number] }
        properties?: { title?: string }
      }>>(u.toString(), {
        timeout: 4000,
        headers: { 'User-Agent': 'SmoothWay-SEO-Planner/1.0' }
      })
      // 確認回傳標題至少對中查詢裡的一個行政區／町名，避免誤中別縣市
      const areaTokens = gsiQuery.match(/[\u3400-\u9fff\u3040-\u30ff]{2,}(?:[都道府県市区町村])/g) || []
      const matched = (res || []).filter((item) => {
        const coords = item.geometry?.coordinates
        const title = item.properties?.title || ''
        if (!Array.isArray(coords) || coords.length < 2) return false
        const [lng, lat] = coords
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 24 || lat > 46 || lng < 122 || lng > 146) {
          return false
        }
        return areaTokens.length === 0 || areaTokens.some((tok) => title.includes(tok))
      })
      return matched.slice(0, limit).map((item) => {
        const [lng, lat] = item.geometry!.coordinates!
        const title = item.properties?.title || gsiQuery
        return {
          name: title,
          displayName: title,
          lat: Number(Number(lat).toFixed(5)),
          lng: Number(Number(lng).toFixed(5)),
          category: '景點' as const,
          stayMinutes: 60,
          openHours: '',
          summary: `地址：${title}`,
          source: 'gsi' as const,
        }
      })
    } catch {
      return []
    }
  }

  if (candidates.length === 0) {
    candidates = await lookupViaGsi(q)
  }

  // 最後備援（需明確帶 aiFallback=1）：OSM／Photon／GSI 都找不到時，請 Gemini 查官方當地名與街道地址，
  // 再拿地址回真實圖資（GSI／Nominatim／Photon）取得真實座標——絕不直接採用 AI 猜的經緯度。
  const allowAiFallback = String(query.aiFallback || '') === '1'
  if (candidates.length === 0 && allowAiFallback && q.length >= 3 && !/^https?:\/\//i.test(q)) {
    const geminiKey = String(cfEnv.GEMINI_API_KEY || (globalThis as any).process?.env?.GEMINI_API_KEY || '').trim()
    if (geminiKey && (await reserveAiQuota(event, 'geocode-ai'))) {
      const primaryModel = String(cfEnv.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim()
      const candidateModels = [...new Set([primaryModel, ...GEMINI_IMAGE_FALLBACK_MODELS])]
      const regionLabel = customCity || ctx.suffix
      const prompt = `使用者在規劃「${regionLabel}」行程時要定位這個地點：「${q}」。
如果你確定這個地點真實存在，請回傳它的官方當地語言名稱、當地語言街道地址與英文／羅馬拼音街道地址（供全球地圖系統定位），只回 JSON 物件：
{"found":true,"localName":"官方當地語言名稱（例如日文、韓文或英文）","address":"完整街道地址（含縣市與門牌號碼，用當地語言）","englishAddress":"英文或羅馬拼音街道地址（含街名、城市與國家，例如 266 Haeundaehaebyeon-ro, Haeundae-gu, Busan, South Korea）"}
規則：
- 只填你確定真實存在的官方名稱與街道地址，不確定或查無此地就回 {"found":false}，絕對不要猜測或編造。
- 不要回傳經緯度。`
      let lookup: { localName?: string; address?: string; englishAddress?: string } | null = null
      let anyModelSucceeded = false

      for (let i = 0; i < candidateModels.length; i++) {
        const model = candidateModels[i]
        if (i > 0) await new Promise((r) => setTimeout(r, 300))
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 12000)
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { responseMimeType: 'application/json', temperature: 0 }
              }),
              signal: controller.signal
            }
          )
          if (!res.ok) {
            await res.text().catch(() => '')
            if (res.status === 400 || res.status === 401 || res.status === 403) break
            continue
          }
          anyModelSucceeded = true
          const text = stripCodeFence(geminiResponseText(await res.json()))
          lookup = parseGeminiAddressLookup(JSON.parse(text || 'null'))
          break
        } catch {
          // 試下一個備援模型
        } finally {
          clearTimeout(timer)
        }
      }

      if (!anyModelSucceeded) {
        await releaseAiQuota(event, 'geocode-ai')
      }

      if (lookup) {
        const inExpectedCountry = (lat: number, lng: number) => {
          if (customCity) return true
          if (ctx.suffix.includes('Japan')) return lat >= 24 && lat <= 46 && lng >= 122 && lng <= 146
          if (ctx.suffix.includes('South Korea')) return lat >= 33 && lat <= 39 && lng >= 124 && lng <= 132
          return true
        }

        // 1. 若是日本地址，優先交給日本國土地理院（GSI）精準定位到街廓
        let verified: GeocodeCandidate | null = null
        if (lookup.address) {
          const gsiHits = await lookupViaGsi(lookup.address)
          if (gsiHits[0] && inExpectedCountry(gsiHits[0].lat, gsiHits[0].lng)) {
            verified = gsiHits[0]
          }
        }

        // 2. 全球通用（韓國、東南亞、歐美、紐澳、台灣等）：用查到的英文地址／當地地址／官方名回 Nominatim 與 Photon 取得真實座標
        if (!verified) {
          const ctxText = customCity || ctx.suffix
          const rawFollowUps = [lookup.englishAddress, lookup.address, lookup.localName].filter(Boolean) as string[]
          const followUps: string[] = []
          for (const rawItem of rawFollowUps) {
            for (const v of buildGeocodeQueryVariants(rawItem, '').slice(0, 2)) {
              if (!followUps.some((x) => x.toLowerCase() === v.toLowerCase())) followUps.push(v)
            }
          }

          for (const fq of followUps.slice(0, 5)) {
            try {
              const u = new URL('https://nominatim.openstreetmap.org/search')
              u.searchParams.set('format', 'json')
              u.searchParams.set('limit', '3')
              u.searchParams.set('namedetails', '1')
              u.searchParams.set('addressdetails', '1')
              u.searchParams.set('accept-language', 'zh-TW,zh,en')
              u.searchParams.set('q', fq)
              const res = await $fetch<Array<{
                name?: string
                class?: string
                type?: string
                lat: string
                lon: string
                display_name: string
                namedetails?: Record<string, string>
                address?: Record<string, string | undefined>
              }>>(u.toString(), {
                timeout: 4500,
                headers: { 'User-Agent': 'SmoothWay-SEO-Planner/1.0 (local-dev)' }
              })
              const hit = (res || [])
                .filter((item) => item.lat && item.lon && inExpectedCountry(Number(item.lat), Number(item.lon)))
                .map((item) => {
                  const allNames = item.namedetails ? Object.values(item.namedetails).join(' ') : ''
                  const candidateText = `${item.name || ''} ${allNames} ${item.display_name}`
                  return {
                    item,
                    score: scoreGeocodeMatch(fq, ctxText, candidateText, item.class, item.type, item.address?.house_number || ''),
                  }
                })
                .filter((e) => e.score >= 0)
                .sort((a, b) => b.score - a.score)[0]?.item
              if (hit) {
                const { category, stayMinutes } = inferCategoryAndStay(hit.class, hit.type)
                verified = {
                  name: q,
                  displayName: lookup.address || lookup.englishAddress || hit.display_name,
                  lat: Number(Number(hit.lat).toFixed(5)),
                  lng: Number(Number(hit.lon).toFixed(5)),
                  category,
                  stayMinutes,
                  openHours: '',
                  summary: `地址：${lookup.address || lookup.englishAddress || hit.display_name}`,
                  source: 'gemini_address',
                }
                break
              }
            } catch {
              // 試下一個
            }
          }

          // Nominatim 仍查不到時，改試 Photon（對韓國／歐美／紐澳／東南亞英文街道地址與變音符號寬容度高）
          if (!verified) {
            for (const fq of followUps.slice(0, 3)) {
              try {
                const u = new URL('https://photon.komoot.io/api/')
                u.searchParams.set('q', fq)
                u.searchParams.set('limit', '3')
                u.searchParams.set('lang', 'en')
                const res = await $fetch<{
                  features?: Array<{
                    geometry?: { coordinates?: [number, number] }
                    properties?: Record<string, string | undefined>
                  }>
                }>(u.toString(), {
                  timeout: 4500,
                  headers: { 'User-Agent': 'SmoothWay-SEO-Planner/1.0 (local-dev)' }
                })
                const hit = (res?.features || [])
                  .filter(
                    (f) =>
                      Array.isArray(f.geometry?.coordinates) &&
                      f.geometry.coordinates.length >= 2 &&
                      inExpectedCountry(Number(f.geometry.coordinates[1]), Number(f.geometry.coordinates[0])),
                  )
                  .map((f) => {
                    const p = f.properties || {}
                    const text = [p.name, p.housenumber, p.street, p.city, p.county, p.state, p.country].filter(Boolean).join(' ')
                    return {
                      feature: f,
                      score: scoreGeocodeMatch(fq, ctxText, text, p.osm_key, p.osm_value, p.housenumber || ''),
                    }
                  })
                  .filter((e) => e.score >= 0)
                  .sort((a, b) => b.score - a.score)[0]?.feature
                if (hit) {
                  const [lng, lat] = hit.geometry!.coordinates!
                  const p = hit.properties || {}
                  const { category, stayMinutes } = inferCategoryAndStay(p.osm_key, p.osm_value)
                  verified = {
                    name: q,
                    displayName: lookup.address || lookup.englishAddress || [p.name, p.street, p.city, p.country].filter(Boolean).join(', '),
                    lat: Number(Number(lat).toFixed(5)),
                    lng: Number(Number(lng).toFixed(5)),
                    category,
                    stayMinutes,
                    openHours: '',
                    summary: `地址：${lookup.address || lookup.englishAddress || [p.street, p.city, p.country].filter(Boolean).join(', ')}`,
                    source: 'gemini_address',
                  }
                  break
                }
              } catch {
                // 試下一個
              }
            }
          }
        }

        if (verified) {
          candidates = [
            {
              ...verified,
              name: q,
              displayName: lookup.address || lookup.englishAddress || verified.displayName,
              summary: `地址：${lookup.address || lookup.englishAddress || verified.displayName}`,
              source: 'gemini_address',
            },
          ]
        }
      }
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
    candidates,
    ...(first
      ? {}
      : {
          message:
            '查不到這個地址。建議改貼 Google Maps 分享連結，或簡化成「店名＋城市」（例如 Agrodome Rotorua）再試一次。',
        }),
  }
})
