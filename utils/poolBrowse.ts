import { PLACES } from '~/data/places'
import { PLACE_PHOTOS } from '~/data/placePhotos'
import { getRecommendedPoolPlaces } from '~/data/recommendedPlaces'
import type { Place } from '~/types/travel'
import { dayTripAreaAt } from '~/data/dayTripAreas'
import { isPlaceAreaName } from '~/utils/placeAreaName'
import { formatDurationZh } from '~/utils/routeMath'
import { matchesSearch } from '~/utils/searchText'

export type PoolKind = 'all' | 'spot' | 'meal' | 'snack'

export type PoolSubKind =
  | ''
  | 'breakfast'
  | 'bbq'
  | 'noodle'
  | 'soup'
  | 'seafood'
  | 'cafe'
  | 'dessert'
  | 'bakery'

export interface PoolSubKindOption {
  id: Exclude<PoolSubKind, ''>
  label: string
  count: number
}

/** 自動判斷是否早上 10:30 前就開門（24 小時營業，或 openHours 最早開門時間 <= 10:30） */
export function opensBefore1030(place: Pick<PoolPlace, 'openHours'>): boolean {
  const raw = (place.openHours || '').trim()
  if (!raw) return false
  if (/24\s*(小時|h|hr)|全天/i.test(raw)) return true
  let earliest = Number.POSITIVE_INFINITY
  // 抓「HH:MM -」「HH:MM–」「HH:MM~」「HH:MM〜」「HH:MM 起」等開門時間，避免誤抓打烊時間
  const re = /(\d{1,2}):(\d{2})\s*(?:[-–—~〜]|起)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(raw)) !== null) {
    const hh = Number(m[1])
    const mm = Number(m[2])
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      const mins = hh * 60 + mm
      if (mins < earliest) earliest = mins
    }
  }
  return earliest <= 10 * 60 + 30
}

const MEAL_SUB_RULES: Array<{ id: Exclude<PoolSubKind, '' | 'breakfast'>; label: string; re: RegExp }> = [
  { id: 'bbq', label: '烤肉・炸排', re: /烤肉|燒肉|牛腸|烤腸|五花肉|排骨|里脊|黑豚|炭烤|炸豬排|炸牛排|漢堡排|牛排|炸雞|치킨/i },
  { id: 'noodle', label: '拉麵・麵食', re: /拉麵|刀削麵|烏龍麵|蕎麥麵|沾麵|炸醬麵|冷麵|麵疙瘩|餃子|拌麵/i },
  { id: 'soup', label: '湯鍋・飯類', re: /湯飯|雪濃湯|牛肉湯|蔘雞湯|一隻雞|馬鈴薯湯|辣雞湯|釜飯|石鍋拌飯|丼飯|豬腳|定食|壽喜燒|涮涮鍋|鍋/i },
  { id: 'seafood', label: '海鮮・壽司', re: /壽司|生魚片|刺身|海鮮|醬蟹|烤貝|章魚|鰻魚|蟹|牡蠣|鮪魚/i }
]

const SNACK_SUB_RULES: Array<{ id: Exclude<PoolSubKind, '' | 'breakfast'>; label: string; re: RegExp }> = [
  { id: 'cafe', label: '咖啡・茶飲', re: /咖啡|cafe|coffee|烘焙|茶寮|抹茶|拿鐵/i },
  { id: 'dessert', label: '甜點・冰品', re: /甜點|蛋糕|布丁|泡芙|麻糬|冰淇淋|gelato|雪花冰|刨冰|聖代|優格|派|大福|和菓子|鯛魚燒|可麗餅/i },
  { id: 'bakery', label: '麵包・小吃', re: /麵包|可頌|貝果|bagel|吐司|餅乾|仙貝|糖餅|煎餅|小吃|市場|年糕|飯糰/i }
]

export function parsePoolSubKind(raw: unknown): PoolSubKind {
  const v = Array.isArray(raw) ? raw[0] : raw
  if (
    v === 'breakfast' ||
    v === 'bbq' ||
    v === 'noodle' ||
    v === 'soup' ||
    v === 'seafood' ||
    v === 'cafe' ||
    v === 'dessert' ||
    v === 'bakery'
  ) {
    return v
  }
  return ''
}

export function poolSubKindOf(place: PoolPlace, kind: 'meal' | 'snack'): Exclude<PoolSubKind, '' | 'breakfast'> | '' {
  const text = `${place.name} ${(place.tags || []).join(' ')} ${place.summary || ''}`
  const rules = kind === 'meal' ? MEAL_SUB_RULES : SNACK_SUB_RULES
  return rules.find((r) => r.re.test(text))?.id || ''
}

/** 指定城市＋地區＋分類＋搜尋詞下，回傳符合的料理細項（平常顯示 ≥2 家；搜尋中顯示 ≥1 家，且保留目前選中的細項讓使用者看得出為何是 0） */
export function poolSubKindOptions(
  places: PoolPlace[],
  slug: string,
  kind: PoolKind,
  region?: string,
  query?: string,
  activeSubKind?: PoolSubKind
): PoolSubKindOption[] {
  if (kind !== 'meal' && kind !== 'snack') return []
  const rules = kind === 'meal' ? MEAL_SUB_RULES : SNACK_SUB_RULES
  const counts = new Map<Exclude<PoolSubKind, ''>, number>()
  let breakfastCount = 0
  for (const p of places) {
    if (p.poolSlug !== slug) continue
    if (region && region !== 'all' && poolRegionId(p) !== region) continue
    if (kind === 'meal' && !isPoolRestaurant(p)) continue
    if (kind === 'snack' && !isPoolSnack(p)) continue
    if (!matchesPoolQuery(p, query)) continue
    if (opensBefore1030(p)) breakfastCount += 1
    const sub = poolSubKindOf(p, kind)
    if (sub) counts.set(sub, (counts.get(sub) || 0) + 1)
  }
  const minCount = (query || '').trim() ? 1 : 2
  const out: PoolSubKindOption[] = []
  if (breakfastCount >= minCount || activeSubKind === 'breakfast') {
    out.push({ id: 'breakfast', label: '10:30 前有開', count: breakfastCount })
  }
  for (const r of rules) {
    const count = counts.get(r.id) || 0
    if (count >= minCount || activeSubKind === r.id) out.push({ id: r.id, label: r.label, count })
  }
  return out
}

/** 舊網址的 ?kind=restaurant 等於現在的 meal，已經發出去的連結不要壞 */
export function parsePoolKind(raw: unknown): PoolKind {
  const v = Array.isArray(raw) ? raw[0] : raw
  if (v === 'restaurant' || v === 'meal') return 'meal'
  if (v === 'snack' || v === 'spot') return v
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
  // 機場車站不進清單頁：它是進出的點，沒人會當景點加進行程（2026-12-27 使用者定）。
  // 資料本身保留在 places 檔，生成與交通計算照用；這裡只決定清單顯示與計數，
  // 所以全部計數、搜尋、SEO 數字自動一致，不會一邊少一邊多。
  return [...builtin, ...getRecommendedPoolPlaces().filter((p) => !builtinIds.has(p.id))].filter(
    (p) => !isPoolTransit(p)
  )
}

/**
 * 停留時間標籤：與全站 formatDurationZh 一致（未滿 1 小時寫「45 分鐘」，以上寫「1小時15分」），
 * 避免出現「1.3 小時」「1.7 小時」這種小數小時。
 */
export function stayLabel(minutes: number | undefined): string {
  if (!Number.isFinite(minutes) || !minutes || minutes <= 0) return ''
  return formatDurationZh(minutes)
}

/**
 * 卡片清單顯示名稱（不改資料本體，避免影響行程生成）：
 * 廣藏市場在池子裡同時有商圈版與正餐版，清單顯示層區分用途。
 */
const POOL_DISPLAY_NAME_OVERRIDES: Record<string, string> = {
  'seoul-gwangjang': '廣藏市場邊走邊吃'
}
export function poolDisplayName(place: Pick<Place, 'id' | 'name'>): string {
  return POOL_DISPLAY_NAME_OVERRIDES[place.id] || place.name
}

/**
 * 車站短寫法（瘦卡與大卡 meta 行用）：
 * 保留「站名＋出口」（去掉括號內冗長路線名與步行分鐘），避免把後面的種類切掉。
 */
export function poolShortStation(nearestStation?: string): string {
  const raw = (nearestStation || '').trim()
  if (!raw) return ''
  // 多站並列只留第一站（「孔德站（5／6號線）／麻浦站（5號線）」→「孔德站」）
  const first = raw.split(/\s*[／/]\s*(?=[^）)]*站)/)[0] || raw
  // 去掉括號內的路線名（如「（2號線）」），保留出口資訊（「聖水站 2號出口」）
  const compact = first
    .replace(/[（(][^）)]*線[^）)]*[）)]/g, '')
    .replace(/步行約?\s*\d+\s*分(鐘)?/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return compact || raw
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

/** 卡片右上的分類徽章：種類＋更細的那一層（料理／古蹟類型），去重複字（不出現「點心咖啡・咖啡」） */
export function poolBadgeLabel(place: PoolPlace): string {
  const SCENE_OR_GENERIC = /^(雨天室內|一人友善|長輩好走|推車友善|必訪|必吃|排隊名店|老店|打卡|購物|夜景|親子|拍照|免費|伴手禮)$/
  const cuisineTags = (place.tags || []).filter(
    (t) => !/^(早|午|晚)餐$/.test(t) && !SCENE_OR_GENERIC.test(t) && t !== place.cityName && t.length <= 6
  )
  if (isPoolSnack(place)) {
    const snackDetail = cuisineTags.find((t) => SNACK_TAG.test(t)) || cuisineTags[0]
    if (!snackDetail || snackDetail === '點心咖啡') return '點心咖啡'
    // 咖啡／甜點／小吃本身已清楚，不重複冠上「點心咖啡・」
    if (/^(咖啡|甜點|小吃)$/.test(snackDetail)) return snackDetail
    return `點心・${snackDetail}`
  }
  const kind = isPoolRestaurant(place) ? '正餐' : '景點'
  const CUISINE_TAG = /海鮮|拉麵|居酒屋|烤肉|燒肉|豬排|烏龍|壽司|咖哩|壽喜燒|中式|洋食|天婦羅|鰻魚|成吉思汗|燒鳥|蕎麥|串燒|披薩|湯飯|排骨|黑豬|阿古豬|飯糰|螃蟹|炸雞|鄉土料理|漢堡|啤酒|海膽|涮涮鍋|丼|和牛|牛排|定食|飯捲|韓定食|咖啡|小吃|湯|麵|鍋|餃|餅/
  const detail = isPoolRestaurant(place)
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

/**
 * 地區篩選：大城市池混了好幾個聚落（京阪神有大阪、京都、神戶・有馬、奈良、宇治，
 * 東京混橫濱鎌倉與富士山…），只靠分類膠囊滑不到也分不出來。
 * 依座標分區、由上而下第一個命中的算，每區最後一個是兜底，
 * 所以一城的地點恰好被分完、不重複不漏（測試釘住）。
 * 釜山、濟州這類單一聚落不分區，膠囊列不出現。
 */
export interface PoolRegion {
  id: string
  label: string
  /** 是否為近郊／衛星聚落（本週精選抽選合計上限 2 個，不反客為主排擠主城市） */
  isSuburb?: boolean
}

type RegionDef = PoolRegion & { match: (p: Pick<Place, 'lat' | 'lng'>) => boolean }

const POOL_REGION_DEFS: Record<string, RegionDef[]> = {
  kansai: [
    { id: 'nara', label: '奈良', isSuburb: true, match: (p) => p.lat < 34.75 && p.lng >= 135.8 },
    // 宇治以外，姬路與天橋立・伊根這種要專程跑的近郊也歸這區
    { id: 'uji', label: '宇治・近郊', isSuburb: true, match: (p) => p.lng < 135 || p.lat > 35.4 || (p.lat < 34.92 && p.lng >= 135.79) },
    { id: 'kobe-arima', label: '神戶・有馬', match: (p) => p.lng < 135.35 },
    { id: 'kyoto', label: '京都', match: (p) => p.lat >= 34.92 },
    { id: 'osaka', label: '大阪', match: () => true }
  ],
  tokyo: [
    { id: 'fuji', label: '富士山・河口湖', isSuburb: true, match: (p) => p.lng < 139.1 },
    { id: 'yokohama-kamakura', label: '橫濱・鎌倉', isSuburb: true, match: (p) => p.lat < 35.55 },
    { id: 'tokyo-city', label: '東京市區', match: () => true }
  ],
  hokkaido: [
    { id: 'hakodate', label: '函館・大沼', match: (p) => p.lat < 42 },
    { id: 'noboribetsu-toya', label: '登別・洞爺湖', isSuburb: true, match: (p) => p.lat < 43 },
    { id: 'asahikawa', label: '旭川', match: (p) => p.lat >= 43.65 },
    { id: 'furano-biei', label: '富良野・美瑛', isSuburb: true, match: (p) => p.lng > 142.2 },
    { id: 'otaru', label: '小樽', isSuburb: true, match: (p) => p.lng < 141.15 },
    { id: 'sapporo', label: '札幌', match: () => true }
  ],
  // 首爾市區切 7 個子分區（每區 7–17 個，無一區 >30），仁川・松島與水原・近郊排在後面
  seoul: [
    { id: 'incheon', label: '仁川・松島', isSuburb: true, match: (p) => p.lng < 126.8 },
    // 水原以外，愛寶樂園這種首爾近郊也歸這區
    { id: 'suwon', label: '水原・近郊', isSuburb: true, match: (p) => p.lat < 37.45 },
    { id: 'seoul-seongsu', label: '聖水・首爾林', match: (p) => p.lng >= 127.03 && p.lat >= 37.535 && p.lat < 37.555 },
    // 江南・新沙・狎鷗亭・瑞草＋蠶室・松坡（樂天世界等）
    { id: 'seoul-gangnam', label: '江南・新沙・蠶室', match: (p) => p.lat < 37.535 && p.lng >= 126.99 },
    { id: 'seoul-hongdae', label: '弘大・延南・合井・望遠', match: (p) => p.lat >= 37.545 && p.lng >= 126.89 && p.lng < 126.945 },
    { id: 'seoul-yongsan', label: '汝矣島・龍山・麻浦', match: (p) => p.lng < 126.89 || (p.lat < 37.55 && p.lng < 127.015) },
    { id: 'seoul-dongdaemun', label: '東大門・新堂・藥水', match: (p) => p.lng >= 127.005 && p.lat >= 37.555 },
    { id: 'seoul-jongno', label: '鐘路・景福宮・北村・益善洞', match: (p) => p.lat >= 37.5685 },
    { id: 'seoul-myeongdong', label: '明洞・乙支路・南山', match: () => true }
  ],
  shikoku: [
    { id: 'kochi', label: '高知', match: (p) => p.lat < 33.7 },
    { id: 'matsuyama', label: '松山・道後', match: (p) => p.lng < 133 },
    { id: 'takamatsu', label: '高松・小豆島', match: (p) => p.lat >= 34.2 },
    { id: 'oboke-kotohira', label: '大步危・金刀比羅', isSuburb: true, match: () => true }
  ],
  okinawa: [
    { id: 'okinawa-north', label: '北部・名護', match: (p) => p.lat >= 26.5 },
    { id: 'okinawa-central', label: '中部・美國村', match: (p) => p.lat >= 26.26 },
    { id: 'okinawa-south', label: '那霸・南部', match: () => true }
  ]
}

/** 膠囊顯示順序跟判定順序分開：判定要先抓小聚落，顯示照旅人熟悉的大小排 */
const POOL_REGION_ORDER: Record<string, string[]> = {
  kansai: ['osaka', 'kyoto', 'kobe-arima', 'nara', 'uji'],
  tokyo: ['tokyo-city', 'yokohama-kamakura', 'fuji'],
  hokkaido: ['sapporo', 'otaru', 'hakodate', 'noboribetsu-toya', 'furano-biei', 'asahikawa'],
  seoul: [
    'seoul-hongdae',
    'seoul-myeongdong',
    'seoul-jongno',
    'seoul-seongsu',
    'seoul-gangnam',
    'seoul-yongsan',
    'seoul-dongdaemun',
    'incheon',
    'suwon'
  ],
  shikoku: ['takamatsu', 'matsuyama', 'kochi', 'oboke-kotohira'],
  okinawa: ['okinawa-south', 'okinawa-central', 'okinawa-north']
}

export function poolRegionsFor(slug: string): PoolRegion[] {
  const defs = POOL_REGION_DEFS[slug]
  if (!defs) return []
  const byId = new Map(defs.map((d) => [d.id, { id: d.id, label: d.label, isSuburb: d.isSuburb }]))
  return (POOL_REGION_ORDER[slug] || defs.map((d) => d.id)).map((id) => byId.get(id)!).filter(Boolean)
}

/** 判斷該地區是否為近郊／衛星聚落 */
export function isSuburbRegion(slug: string, regionId: string | null): boolean {
  if (!regionId) return false
  const defs = POOL_REGION_DEFS[slug]
  return Boolean(defs?.find((d) => d.id === regionId)?.isSuburb)
}

/** 該城市主聚落有幾個分區（>= 4 代表已切市區子分區，抽選單子分區上限改 3） */
export function mainRegionCount(slug: string): number {
  const defs = POOL_REGION_DEFS[slug]
  if (!defs) return 0
  return defs.filter((d) => !d.isSuburb).length
}

/** 地點歸哪一區；沒分區的城市回 null */
export function poolRegionId(place: PoolPlace): string | null {
  const defs = POOL_REGION_DEFS[place.poolSlug]
  if (!defs) return null
  return defs.find((d) => d.match(place))?.id ?? null
}

export type PoolSceneTagSlug = '' | 'solo' | 'indoor' | 'senior' | 'stroller'

export const POOL_SCENE_TAG_ITEMS: ReadonlyArray<{ slug: Exclude<PoolSceneTagSlug, ''>; label: string }> = [
  { slug: 'solo', label: '一人友善' },
  { slug: 'indoor', label: '雨天室內' },
  { slug: 'senior', label: '長輩好走' },
  { slug: 'stroller', label: '推車友善' }
]

const SCENE_TAG_BY_SLUG: Record<Exclude<PoolSceneTagSlug, ''>, string> = {
  solo: '一人友善',
  indoor: '雨天室內',
  senior: '長輩好走',
  stroller: '推車友善'
}

export function parsePoolSceneTag(raw: unknown): PoolSceneTagSlug {
  const v = Array.isArray(raw) ? raw[0] : raw
  if (v === 'solo' || v === 'indoor' || v === 'senior' || v === 'stroller') return v
  if (typeof v === 'string') {
    const hit = POOL_SCENE_TAG_ITEMS.find((item) => item.label === v)
    if (hit) return hit.slug
  }
  return ''
}

export function poolSceneTagLabel(slug: PoolSceneTagSlug): string {
  return slug ? SCENE_TAG_BY_SLUG[slug] : ''
}

export function placeHasSceneTag(place: Pick<Place, 'tags'>, slug: PoolSceneTagSlug): boolean {
  if (!slug) return true
  const label = SCENE_TAG_BY_SLUG[slug]
  return (place.tags || []).includes(label)
}

function matchesPoolQuery(p: PoolPlace, query?: string): boolean {
  const q = (query || '').trim()
  if (!q) return true
  const hay = [
    p.name,
    p.localName || '',
    p.summary,
    p.tips || '',
    p.category,
    p.nearestStation || '',
    p.cityName,
    ...p.tags
  ].join(' ')
  return matchesSearch(hay, q)
}

/** 地區膠囊上的數字（套用分類、場景標籤、料理細項與搜尋詞，數字跟點下去看到的一致） */
export function poolRegionCounts(
  places: PoolPlace[],
  slug: string,
  kind: PoolKind = 'all',
  sceneTag: PoolSceneTagSlug = '',
  subKind: PoolSubKind = '',
  query?: string
): Record<string, number> {
  const counts: Record<string, number> = { all: 0 }
  for (const r of poolRegionsFor(slug)) counts[r.id] = 0
  for (const p of places) {
    if (p.poolSlug !== slug) continue
    if (kind === 'meal' && !isPoolRestaurant(p)) continue
    if (kind === 'snack' && !isPoolSnack(p)) continue
    if (kind === 'spot' && (isPoolRestaurant(p) || isPoolSnack(p))) continue
    if (subKind && (kind === 'meal' || kind === 'snack')) {
      if (subKind === 'breakfast') {
        if (!opensBefore1030(p)) continue
      } else if (poolSubKindOf(p, kind) !== subKind) {
        continue
      }
    }
    if (sceneTag && !placeHasSceneTag(p, sceneTag)) continue
    if (!matchesPoolQuery(p, query)) continue
    counts.all += 1
    const id = poolRegionId(p)
    if (id) counts[id] += 1
  }
  return counts
}

/** 分類膠囊上的數字。三類互斥，加起來等於全部（套用地區與搜尋詞） */
export function poolKindCounts(
  places: PoolPlace[],
  slug: string,
  region?: string,
  query?: string
): Record<PoolKind, number> {
  const counts: Record<PoolKind, number> = { all: 0, spot: 0, meal: 0, snack: 0 }
  for (const p of places) {
    if (p.poolSlug !== slug) continue
    if (region && region !== 'all' && poolRegionId(p) !== region) continue
    if (!matchesPoolQuery(p, query)) continue
    counts.all += 1
    if (isPoolRestaurant(p)) counts.meal += 1
    else if (isPoolSnack(p)) counts.snack += 1
    else counts.spot += 1
  }
  return counts
}

/** 場景標籤膠囊上的數字（套用地區與搜尋詞，與點下去看到的數量一致） */
export function poolSceneTagCounts(
  places: PoolPlace[],
  slug: string,
  region?: string,
  query?: string
): Record<Exclude<PoolSceneTagSlug, ''>, number> {
  const counts: Record<Exclude<PoolSceneTagSlug, ''>, number> = {
    solo: 0,
    indoor: 0,
    senior: 0,
    stroller: 0
  }
  for (const p of places) {
    if (p.poolSlug !== slug) continue
    if (region && region !== 'all' && poolRegionId(p) !== region) continue
    if (!matchesPoolQuery(p, query)) continue
    for (const item of POOL_SCENE_TAG_ITEMS) {
      if ((p.tags || []).includes(item.label)) counts[item.slug] += 1
    }
  }
  return counts
}

/** 組內預設排序：正餐與點心咖啡在前、景點在後，同類依有無實景照、再依名稱穩定排序 */
export function sortPoolGroupRows(rows: PoolPlace[]): PoolPlace[] {
  const kindRank = (p: PoolPlace) => (isPoolRestaurant(p) ? 0 : isPoolSnack(p) ? 1 : 2)
  return [...rows].sort((a, b) => {
    const ka = kindRank(a)
    const kb = kindRank(b)
    if (ka !== kb) return ka - kb
    const pa = PLACE_PHOTOS[a.id] ? 0 : 1
    const pb = PLACE_PHOTOS[b.id] ? 0 : 1
    if (pa !== pb) return pa - pb
    return a.name.localeCompare(b.name, 'zh-Hant')
  })
}

/** 照地區分組（無地區定義的城市整城一組，不硬分）；預設組內吃的前、景點後 */
export function groupPoolByRegion(
  rows: PoolPlace[],
  slug: string,
  opts: { keepOrder?: boolean } = {}
): Array<{ id: string; label: string; rows: PoolPlace[] }> {
  const finalize = (list: PoolPlace[]) => (opts.keepOrder ? list : sortPoolGroupRows(list))
  const regions = poolRegionsFor(slug)
  if (!regions.length) {
    return rows.length ? [{ id: 'all', label: '', rows: finalize(rows) }] : []
  }
  const byId = new Map<string, PoolPlace[]>()
  for (const r of regions) byId.set(r.id, [])
  for (const p of rows) {
    const rid = poolRegionId(p)
    const bucket = (rid && byId.get(rid)) || byId.get(regions[0].id)!
    bucket.push(p)
  }
  return regions
    .map((r) => ({ id: r.id, label: r.label, rows: finalize(byId.get(r.id) || []) }))
    .filter((g) => g.rows.length > 0)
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
  opts: {
    slug: string
    kind: PoolKind
    subKind?: PoolSubKind
    query: string
    newestFirst?: boolean
    region?: string
    sceneTag?: PoolSceneTagSlug
  }
): PoolPlace[] {
  const q = opts.query.trim()
  const rows = places.filter((p) => {
    if (p.poolSlug !== opts.slug) return false
    if (opts.region && opts.region !== 'all' && poolRegionId(p) !== opts.region) return false
    if (opts.kind === 'meal' && !isPoolRestaurant(p)) return false
    if (opts.kind === 'snack' && !isPoolSnack(p)) return false
    if (opts.kind === 'spot' && (isPoolRestaurant(p) || isPoolSnack(p))) return false
    if (opts.subKind && (opts.kind === 'meal' || opts.kind === 'snack')) {
      if (opts.subKind === 'breakfast') {
        if (!opensBefore1030(p)) return false
      } else if (poolSubKindOf(p, opts.kind) !== opts.subKind) {
        return false
      }
    }
    if (opts.sceneTag && !placeHasSceneTag(p, opts.sceneTag)) return false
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
    return matchesSearch(hay, q)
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
