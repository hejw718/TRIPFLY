import { PLACES } from '~/data/places'
import { getRecommendedPoolPlaces } from '~/data/recommendedPlaces'
import type { Place } from '~/types/travel'
import { dayTripAreaAt } from '~/data/dayTripAreas'
import { isPlaceAreaName } from '~/utils/placeAreaName'

export type PoolKind = 'all' | 'spot' | 'meal' | 'snack' | 'transit'

/** 舊網址的 ?kind=restaurant 等於現在的 meal，已經發出去的連結不要壞 */
export function parsePoolKind(raw: unknown): PoolKind {
  const v = Array.isArray(raw) ? raw[0] : raw
  if (v === 'restaurant' || v === 'meal') return 'meal'
  if (v === 'snack' || v === 'spot' || v === 'transit') return v
  return 'all'
}

/** 池子頁的站點：內建城市與推薦池統一成 poolSlug（路由）＋ poolCityName（顯示名），
 *  不把「橫濱」這種城市名塞進 cityId 假裝是內建 CityId。 */
export type PoolPlace = Omit<Place, 'cityId'> & {
  poolSlug: string
  poolCityName: string
}

export interface PoolCity {
  slug: string
  cityName: string
  country: string
  total: number
  /** 正餐（category 是知名餐廳） */
  restaurants: number
  /** 點心・咖啡・小吃：標籤有甜點／小吃／咖啡的非正餐店家 */
  snacks: number
  /** 有標查證日期的站數（SEO 文案與誠實標示用，不假裝全部查過） */
  checked: number
  /** 最近一次查證日期，sitemap lastmod 用 */
  latestCheckedAt: string
  /** 內建城市才有：清單卡用它挑城市插畫；自訂目的地是 undefined，插畫走通用款 */
  cityId?: string
}

const BUILTIN_LABELS: Record<string, string> = {
  busan: '釜山',
  seoul: '首爾',
  kansai: '京阪神',
  tokyo: '東京',
  okinawa: '沖繩',
  shikoku: '四國',
  jeju: '濟州島',
  hokkaido: '北海道'
}

/** 內建城市池＋推薦池（名古屋、橫濱、福岡等自訂目的地池），id 重複以內建為準 */
export function allPoolPlaces(): PoolPlace[] {
  const builtin: PoolPlace[] = PLACES.map((p) => ({
    ...p,
    poolSlug: p.cityId,
    poolCityName: BUILTIN_LABELS[p.cityId] || p.cityName
  }))
  const builtinIds = new Set(builtin.map((p) => p.id))
  return [...builtin, ...getRecommendedPoolPlaces().filter((p) => !builtinIds.has(p.id))]
}

/**
 * 停留時間標籤：未滿一小時寫分鐘，以上換成小時（半小時用 .5）。
 * 池子裡每一站都有 stayMinutes，是「挑站排行程」最直接用得上的數字。
 */
export function stayLabel(minutes: number | undefined): string {
  if (!Number.isFinite(minutes) || !minutes || minutes <= 0) return ''
  if (minutes < 60) return `${minutes} 分鐘`
  const hours = minutes / 60
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} 小時`
}

/**
 * 近郊區標籤（江之島・鎌倉、富士山・河口湖…）；市區回 null。
 * 東京池有不少站其實要跑出市區，標出來瀏覽的人才知道要排一整天。
 * 用現成的 DAY_TRIP_AREAS，不用新資料。
 */
export function poolAreaLabel(place: { lat: number; lng: number }): string | null {
  return dayTripAreaAt(place.lat, place.lng)?.label ?? null
}

/**
 * 點心・咖啡・小吃：category 是「景點」但其實是甜點／小吃／咖啡店家。
 * 資料裡這些本來被歸在「景點」：東京景點側有不少是仙貝、抹茶冰淇淋、
 * 可麗餅、喫茶店這類，找景點的人被淹掉、找吃的人又掃不到。
 *
 * 只看 tags 會誤標（2026-12-27 全站盤點 78 筆裡 18 筆不是店家）：
 * 廣安里海灘、淺草寺、星空圖書館、黑門市場、聖水洞商圈都因為 tags 有
 * 「咖啡／小吃」被標成點心咖啡。所以 category 不是「景點」的一律不算
 * （海景散步、文化古蹟、美食商圈、自然景觀本身就是分類），
 * 名稱是街區／市場／公園／圖書館這種「一區」而不是「一家店」的也不算。
 */
const SNACK_TAG = /甜點|小吃|咖啡/
export function isPoolSnack(place: Pick<Place, 'category' | 'tags'> & { name?: string }): boolean {
  if (place.category !== '景點') return false
  if (isPlaceAreaName(place.name)) return false
  return (place.tags || []).some((t) => SNACK_TAG.test(t))
}

export function isPoolRestaurant(place: PoolPlace): boolean {
  return place.category === '知名餐廳'
}

/** 機場與車站自己一類：它們是進出的點，不是「想去哪」的候選 */
export function isPoolTransit(place: Pick<Place, 'category'>): boolean {
  return place.category === '交通樞紐'
}

/** 卡片右上的分類徽章：種類＋更細的那一層（料理／古蹟類型），兩者相同就只寫一個 */
export function poolBadgeLabel(place: PoolPlace): string {
  const kind = isPoolTransit(place)
    ? '交通樞紐'
    : isPoolRestaurant(place)
      ? '正餐'
      : isPoolSnack(place)
        ? '點心咖啡'
        : '景點'
  // 餐飲看料理標籤：午晚餐是時段、場景標籤（雨天室內／一人友善…）是情境、
  // 地名（淺草／函館）是位置，都不是料理，挑到會變成「正餐・一人友善」這種徽章。
  // 點心先挑甜點／咖啡這類本業標籤，不要被排在前面的地名搶走。
  const SCENE_OR_GENERIC = /^(雨天室內|一人友善|長輩好走|推車友善|必訪|必吃|排隊名店|老店|打卡|購物|夜景|親子|拍照|免費|伴手禮)$/
  const cuisineTags = (place.tags || []).filter(
    (t) => !/^(早|午|晚)餐$/.test(t) && !SCENE_OR_GENERIC.test(t) && t !== place.cityName && t.length <= 6
  )
  // 正餐細項只認料理字眼：標籤裡只有時段＋地名（湯豆腐嵯峨野只有「嵐山」）
  // 就只寫「正餐」，不要拿地名充料理。
  const CUISINE_TAG = /海鮮|拉麵|居酒屋|烤肉|燒肉|豬排|烏龍|壽司|咖哩|壽喜燒|中式|洋食|天婦羅|鰻魚|成吉思汗|燒鳥|蕎麥|串燒|披薩|湯飯|排骨|黑豬|阿古豬|飯糰|螃蟹|炸雞|鄉土料理|漢堡|啤酒|海膽|涮涮鍋|丼|和牛|牛排|定食|飯捲|韓定食|咖啡|小吃|湯|麵|鍋|餃|餅/
  const detail =
    isPoolSnack(place)
      ? cuisineTags.find((t) => SNACK_TAG.test(t)) || cuisineTags[0]
      : isPoolRestaurant(place)
        ? cuisineTags.find((t) => CUISINE_TAG.test(t))
        : place.category
  return detail && detail !== kind ? `${kind}・${detail}` : kind
}

/**
 * 卡片上那一行只放第一段時間：完整營業時間常常一長串（「境內全天開放；
 * 本堂 06:00–17:00（…）」），整串塞進卡片會被截斷成半句話。
 * 完整版在卡片底部的「營業時間與花費」裡。
 */
export function poolHoursShort(openHours?: string): string {
  const text = (openHours || '').trim()
  if (!text) return ''
  if (/24\s*小時/.test(text)) return '24 小時'
  const m = text.match(/(\d{1,2}:\d{2})\s*[-–—~至]\s*(\d{1,2}:\d{2})/)
  if (m) return `${m[1]}–${m[2]}`
  if (/全天|全日/.test(text)) return '全天開放'
  return ''
}

/** 分類膠囊上的數字。四類互斥，加起來等於全部 */
export function poolKindCounts(places: PoolPlace[], slug: string): Record<PoolKind, number> {
  const counts: Record<PoolKind, number> = { all: 0, spot: 0, meal: 0, snack: 0, transit: 0 }
  for (const p of places) {
    if (p.poolSlug !== slug) continue
    counts.all += 1
    if (isPoolTransit(p)) counts.transit += 1
    else if (isPoolRestaurant(p)) counts.meal += 1
    else if (isPoolSnack(p)) counts.snack += 1
    else counts.spot += 1
  }
  return counts
}

/** 城市清單依站數由多到少（以前是資料插入順序，等於隨機） */
export function poolCities(places: PoolPlace[]): PoolCity[] {
  const map = new Map<string, PoolCity>()
  for (const p of places) {
    const entry = map.get(p.poolSlug) || {
      slug: p.poolSlug,
      cityName: p.poolCityName,
      country: p.country,
      cityId: p.cityId,
      total: 0,
      restaurants: 0,
      snacks: 0,
      checked: 0,
      latestCheckedAt: ''
    }
    entry.total += 1
    if (isPoolRestaurant(p)) entry.restaurants += 1
    else if (isPoolSnack(p)) entry.snacks += 1
    if (p.checkedAt) {
      entry.checked += 1
      if (p.checkedAt > entry.latestCheckedAt) entry.latestCheckedAt = p.checkedAt
    }
    map.set(p.poolSlug, entry)
  }
  return [...map.values()].sort(
    (a, b) => b.total - a.total || a.cityName.localeCompare(b.cityName, 'zh-Hant')
  )
}

/** 市區 / 近郊分段：近郊站要跑出市區排一整天，跟市區順路是兩種決定，不混同一串。 */
export function splitPoolByArea(rows: PoolPlace[]): {
  city: PoolPlace[]
  areas: Array<{ label: string; rows: PoolPlace[] }>
} {
  const city: PoolPlace[] = []
  const byArea = new Map<string, PoolPlace[]>()
  for (const p of rows) {
    const label = poolAreaLabel(p)
    if (!label) {
      city.push(p)
      continue
    }
    const list = byArea.get(label) || []
    list.push(p)
    byArea.set(label, list)
  }
  return {
    city,
    areas: [...byArea.entries()]
      .map(([label, list]) => ({ label, rows: list }))
      .sort((a, b) => b.rows.length - a.rows.length || a.label.localeCompare(b.label))
  }
}

export function filterPool(
  places: PoolPlace[],
  opts: { slug: string; kind: PoolKind; query: string; newestFirst?: boolean }
): PoolPlace[] {
  const q = opts.query.trim().toLowerCase()
  const rows = places.filter((p) => {
    if (p.poolSlug !== opts.slug) return false
    if (opts.kind === 'transit' && !isPoolTransit(p)) return false
    if (opts.kind === 'meal' && (isPoolTransit(p) || !isPoolRestaurant(p))) return false
    if (opts.kind === 'snack' && (isPoolTransit(p) || !isPoolSnack(p))) return false
    if (opts.kind === 'spot' && (isPoolTransit(p) || isPoolRestaurant(p) || isPoolSnack(p))) return false
    if (!q) return true
    // 卡片上看得到的都要搜得到：車站、城市名也進搜尋範圍
    const hay = [
      p.name,
      p.localName || '',
      p.summary,
      p.tips || '',
      p.category,
      p.nearestStation || '',
      p.cityName,
      ...p.tags
    ]
      .join(' ')
      .toLowerCase()
    return hay.includes(q)
  })
  if (opts.newestFirst) {
    return [...rows].sort((a, b) => (b.checkedAt || '').localeCompare(a.checkedAt || ''))
  }
  return rows
}

/** 舊網址 ?city=橫濱／?city=tokyo 轉新 slug；找不到回 null */
export function resolvePoolSlug(places: PoolPlace[], raw: string): string | null {
  const q = raw.trim()
  if (!q) return null
  const hit = places.find(
    (p) => p.poolSlug === q || p.poolCityName === q || p.cityName === q
  )
  return hit?.poolSlug || null
}
