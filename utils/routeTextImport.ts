// 貼上網路行程（部落格／IG／Threads 的多天行程文字）→ AI 依天整理 → 逐站定位 → 加進自己的行程。
// AI 只負責「讀」：把文字拆成哪天、哪幾站、地址、可選段落；回來的東西在這裡一律驗證、裁長度，
// 不合格的欄位丟掉。不編造地點：原文沒提的不收，沒有具體店名的建議（「晚餐吃御好燒」）放進 tips。
// 加進行程沿用 routeDayInsert（取代／接在後面／新增一天），每站都是自己行程的獨立站。
import type { CityId, Place, PlaceCategory, PlannerState } from '~/types/travel'
import { cleanTime } from '~/utils/bookingImport'
import { calculateDistanceKm } from '~/utils/routeMath'
import { dayContentStopCounts, type RouteDay, type RouteInsertMode } from '~/utils/routeDayInsert'

export type RouteTextCategory = 'sight' | 'food' | 'shopping' | 'nature' | 'culture'

/**
 * guide：貼別人的攻略，只收景點（住宿、機場、轉乘車站都不收）。
 * own：貼自己排好的行程，住宿、航班、巴士／火車段也要，時間照原文，匯入後拿來檢查順不順。
 */
export type RouteTextMode = 'guide' | 'own'

/** 有寫地點名稱的一個位置（住宿、交通段的下車地點、機場），定位方式跟站點一樣 */
export interface RouteTextSpot {
  name: string
  localName?: string
  address?: string
  approx?: { lat: number; lng: number }
}

export type RouteTextTransitMode = 'bus' | 'train' | 'ferry' | 'other'

export interface RouteTextStop {
  name: string
  /** 當地語言名稱（日文／韓文／英文），定位用 */
  localName?: string
  /** 原文寫的地址，原樣保留 */
  address?: string
  /** AI 推估的大概座標：用來檢查地圖搜尋結果有沒有找錯城市，搜尋不到時當暫定位置 */
  approx?: { lat: number; lng: number }
  note?: string
  stayMinutes?: number
  startTime?: string
  /** 原文標為可選／備案／加購（例如「48H Pass 才有」「彌山（可選）」） */
  optional: boolean
  /** 可選段落的名稱，同一段的站一起勾 */
  group?: string
  category: RouteTextCategory
  /**
   * 只有 own 模式：transit＝固定時間的巴士／火車段。name 是上車地點，startTime 發車、
   * endTime 抵達、to 是下車地點；匯入後變成上車、下車兩站，時間照原文固定。
   */
  kind?: 'transit'
  endTime?: string
  to?: RouteTextSpot
  transitMode?: RouteTextTransitMode
  /** 交通段的顯示名稱，例如「濃飛巴士 名古屋 → 高山」 */
  lineName?: string
  /** 只有 own 模式：這類地點一般建議停留分鐘（原文沒寫停留時用來排，例如樂園 360） */
  suggestedStayMinutes?: number
  /** 只有 own 模式：原文寫的時段詞（「早上去新穗高」），用來檢查排的時間差太多 */
  timeOfDay?: RouteTextTimeOfDay
}

export type RouteTextTimeOfDay = 'morning' | 'noon' | 'afternoon' | 'evening' | 'night'

/** 時段詞：顯示用的中文與合理開始時間範圍（分鐘），排的時間超出範圍 30 分鐘以上就提醒 */
// 這個時段「開始」的合理範圍（已含寬限，檢查時不再放寬）：早上排到 11:47 才開始就該提醒
export const TIME_OF_DAY_RULES: Record<RouteTextTimeOfDay, { label: string; from: number; to: number }> = {
  morning: { label: '早上', from: 5 * 60 + 30, to: 11 * 60 },
  noon: { label: '中午', from: 10 * 60 + 30, to: 14 * 60 },
  afternoon: { label: '下午', from: 12 * 60, to: 17 * 60 },
  evening: { label: '傍晚', from: 15 * 60 + 30, to: 19 * 60 },
  night: { label: '晚上', from: 17 * 60, to: 23 * 60 + 30 },
}

export type RouteTextTransportMode = 'transit' | 'car' | 'taxi'

export interface RouteTextDay {
  title: string
  /** 只有 own 模式：這天主要移動方式（原文寫租車／自駕＝car、計程車＝taxi） */
  transportMode?: RouteTextTransportMode
  stops: RouteTextStop[]
  /** 沒有具體地點的建議（必吃清單、購物區域），不會變成站點 */
  tips: string[]
  /** 只有 own 模式：這天晚上住哪（原文有寫或明確可推知才有） */
  hotel?: RouteTextSpot
}

/** 只有 own 模式：原文寫的航班 */
export interface RouteTextFlight {
  /** 去程落地時間（當地） */
  arrivalTime?: string
  /** 回程起飛時間（當地） */
  departureTime?: string
  outboundFlightNo?: string
  returnFlightNo?: string
  arrivalAirport?: RouteTextSpot
  departureAirport?: RouteTextSpot
}

export interface RouteTextExtract {
  title?: string
  /** 文章的目的地（AI 判斷，定位時當城市提示） */
  destination?: string
  days: RouteTextDay[]
  flight?: RouteTextFlight
  /** 只有 own 模式：原文有寫的出發日期（YYYY-MM-DD） */
  startDate?: string
  /** 只有 own 模式：整趟主要移動方式（原文寫租車／自駕＝car） */
  transportMode?: RouteTextTransportMode
}

/**
 * 原文明寫租車／自駕就判自駕（不靠 AI 猜）：貼上檢查的移動時間與票券試算
 * 都看移動方式，原文寫了租車卻用大眾運輸算，整份健檢都會失真。
 * 只認明確的租車／自駕字眼；只寫「開車去」可能是別人載，不判。
 */
export function detectImportedTransportMode(text: string): 'car' | undefined {
  return /租車|自駕|取車|還車|レンタカー|rental car|rent a car/i.test(text || '') ? 'car' : undefined
}

export const ROUTE_TEXT_LIMITS = { maxChars: 8000, maxDays: 10, maxStopsPerDay: 15, maxStops: 60 }

export const ROUTE_TEXT_PROMPT = `你是旅遊行程整理助手。下面「原文」是使用者從網路複製的旅遊行程文章，請整理成 JSON（只回 JSON，不要其他文字）：
{
  "title": "文章標題，20 字內",
  "destination": "主要目的地城市，繁體中文，例如 釜山、廣島、京都",
  "days": [
    {
      "title": "這天的主題，例如 松島 → 海雲台",
      "stops": [
        {
          "name": "地點名稱，繁體中文",
          "localName": "當地語言的正式名稱（日本用日文、韓國用韓文、其他用英文），不確定就留空",
          "address": "原文有寫的地址，原樣照抄；原文沒寫就留空，不要自己補",
          "note": "原文對這站的重點，例如兌換時間、建議時段、怎麼去，80 字內",
          "stayMinutes": 原文有寫停留時間才填（分鐘，範圍取中間值），沒寫填 null,
          "startTime": "原文有寫幾點到才填 HH:MM，沒寫填 null",
          "optional": 原文標示可選、選擇性、備案、或只有某種方案才有（例如「如果買 48H 還可以」）就填 true,
          "group": "optional 為 true 時，那段的名稱，例如「48H Pass 加碼」「可選」；否則 null",
          "category": "sight / food / shopping / nature / culture 其中一個",
          "lat": 這個地點的緯度（小數 4 位），你確定位置才填，不確定填 null,
          "lng": 經度，同上
        }
      ],
      "tips": ["這天沒有具體地點的建議，例如「必吃：廣島御好燒、牡蠣」，每條 40 字內"]
    }
  ]
}
規則：
1. 有寫 Day 1、第一天、DAY 2 等就照原文分天；整篇沒有分天就全部放在同一天。
2. 只收原文明確提到、可以在地圖上找到的具體地點，不要自己加原文沒有的地點。
3. 不收住宿／飯店 Check-in、機場、單純轉乘的車站（例如「搭 JR 到宮島口站」的宮島口站不收；但車站本身是目的地，例如觀光列車的乘車站，可以收）。
4. 一行寫了好幾個地點（例如「宮島老街、五重塔、千疊閣」）要拆成好幾站。
5. 「晚餐吃御好燒」「本通商店街或百貨」這種沒有特定店家的建議，放 tips，不要當站點；但有明確商店街名稱且原文建議去逛的，可以當站點（category 用 shopping）。
6. 文章最後的通用補充（服裝、伴手禮清單、交通查詢）不要收。
7. 順序照原文。最多 10 天，每天最多 15 站。
8. 原文寫租車、取車、還車、自駕，那幾天 transportMode 填 car；只寫計程車的那天填 taxi。

原文：
`

/** 貼自己排好的行程：除了景點，住宿、航班、固定時間的交通段都要，時間照原文 */
export const ROUTE_TEXT_OWN_PROMPT = `你是旅遊行程整理助手。下面「原文」是使用者自己排好的旅遊行程，要匯入規劃工具檢查順不順。請整理成 JSON（只回 JSON，不要其他文字）：
{
  "title": "行程標題，20 字內",
  "destination": "主要目的地城市，繁體中文，例如 名古屋、釜山",
  "startDate": "原文有寫第一天的日期才填 YYYY-MM-DD（沒寫年份就填最近一個還沒過的那天），沒寫填 null",
  "transportMode": "整趟主要移動方式：原文寫租車／自駕填 car、主要搭計程車填 taxi、搭地鐵公車火車填 transit；看不出來填 null",
  "flight": {
    "arrivalTime": "去程班機落地時間 HH:MM（當地時間），原文沒寫填 null",
    "departureTime": "回程班機起飛時間 HH:MM（當地時間），原文沒寫填 null",
    "outboundFlightNo": "去程班號，沒寫填 null",
    "returnFlightNo": "回程班號，沒寫填 null",
    "arrivalAirport": { "name": "落地機場，繁體中文", "localName": "當地語言名稱", "lat": 緯度或 null, "lng": 經度或 null },
    "departureAirport": { "name": "回程起飛機場", "localName": "當地語言名稱", "lat": 緯度或 null, "lng": 經度或 null }
  },
  "days": [
    {
      "title": "這天的主題，例如 名古屋 → 高山",
      "transportMode": "這天主要移動方式 car / taxi / transit（例如第一天計程車到飯店、第二天起租車，第一天填 taxi、之後填 car）；跟整趟一樣或看不出來填 null",
      "stops": [
        {
          "kind": "place 或 transit",
          "name": "place：地點名稱，繁體中文；transit：上車的車站或巴士站",
          "localName": "當地語言的正式名稱（日本用日文、韓國用韓文、其他用英文），不確定就留空",
          "address": "原文有寫的地址，原樣照抄；沒寫就留空",
          "note": "原文對這站的重點，80 字內",
          "stayMinutes": 原文有寫停留時間才填（分鐘），沒寫填 null,
          "suggestedStayMinutes": 只有 place：這類地點一般建議停留幾分鐘（例如主題樂園 360、大型博物館 150、老街 90、單一餐廳 60），
          "startTime": "place：原文有寫幾點到才填 HH:MM；transit：發車時間 HH:MM；沒寫填 null",
          "timeOfDay": "原文用時段詞描述這站才填：morning（早上）/ noon（中午）/ afternoon（下午）/ evening（傍晚）/ night（晚上）；沒寫填 null",
          "endTime": "只有 transit：抵達時間 HH:MM，沒寫填 null",
          "lineName": "只有 transit：例如「濃飛巴士 名古屋 → 高山」「JR 特急 飛驒號」",
          "transitMode": "只有 transit：bus / train / ferry / other",
          "to": { "name": "只有 transit：下車的車站或巴士站", "localName": "當地語言名稱", "lat": 緯度或 null, "lng": 經度或 null },
          "optional": 原文標示可選、備案就填 true,
          "group": "optional 為 true 時那段的名稱；否則 null",
          "category": "sight / food / shopping / nature / culture 其中一個（transit 填 sight）",
          "lat": 這個地點的緯度（小數 4 位），你確定位置才填，不確定填 null,
          "lng": 經度，同上
        }
      ],
      "tips": ["這天沒有具體地點的建議，每條 40 字內"],
      "hotel": { "name": "這天晚上住的飯店（原文的名稱，只寫城市就寫「高山的住宿」）", "localName": "當地語言名稱", "address": "原文的地址", "lat": 緯度或 null, "lng": 經度或 null }
    }
  ]
}
規則：
1. 有寫 Day 1、第一天、D1 等就照原文分天；整篇沒有分天就全部放在同一天。
2. 只收原文寫到的東西，不要自己加地點、時間或飯店。
3. 搭飛機不要當站點，放 flight。原文沒寫航班就把 flight 填 null。
4. 有寫時間的長途巴士、火車、渡輪（例如「14:30 巴士去高山」）當成一站 kind=transit，時間照原文。市區內沒寫時間的地鐵、公車轉乘不收。
   搭車去玩的地方（例如「巴士去合掌村」的合掌村）除了 transit 的 to，還要在 transit 後面另外建一站 kind=place，不能只剩上下車的車站。
   原文寫「A 或 B」兩個班次時兩個都列出，第二個 optional=true、group 填「或」。
5. 住宿不要當站點，放那天的 hotel。原文寫「連住」「住 N 晚」或隔天一早從同一個地方出發，可以推知那晚住同一間就填同一間；推不出來填 null；最後一天搭機回國填 null。
6. 一行寫了好幾個地點要拆成好幾站。原文寫要去待的地方都要建站：就算只寫區域（例如「名古屋市區」「高山老街一帶」）也建一站 kind=place，name 照原文寫法，不要放 tips。只有「必吃 XX」這種沒有地點的建議才放 tips。
7. 順序照原文。最多 10 天，每天最多 15 站。
8. 原文寫租車、取車、還車、自駕，那幾天 transportMode 填 car；只寫計程車的那天填 taxi。

原文：
`

const CATEGORIES: RouteTextCategory[] = ['sight', 'food', 'shopping', 'nature', 'culture']
const TRANSIT_MODES: RouteTextTransitMode[] = ['bus', 'train', 'ferry', 'other']

function cleanApprox(r: Record<string, unknown>): { lat: number; lng: number } | undefined {
  const lat = typeof r.lat === 'number' ? r.lat : NaN
  const lng = typeof r.lng === 'number' ? r.lng : NaN
  // 0,0 或超出範圍的不收
  if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (Math.abs(lat) > 0.01 || Math.abs(lng) > 0.01)) {
    return { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) }
  }
  return undefined
}

function sanitizeSpot(raw: unknown): RouteTextSpot | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const name = clean(r.name, 40)
  if (!name) return undefined
  const spot: RouteTextSpot = { name }
  const localName = clean(r.localName, 60)
  if (localName && localName !== name) spot.localName = localName
  const address = clean(r.address, 120)
  if (address) spot.address = address
  const approx = cleanApprox(r)
  if (approx) spot.approx = approx
  return spot
}

function sanitizeFlight(raw: unknown): RouteTextFlight | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const f: RouteTextFlight = {}
  const arrivalTime = cleanTime(r.arrivalTime)
  if (arrivalTime) f.arrivalTime = arrivalTime
  const departureTime = cleanTime(r.departureTime)
  if (departureTime) f.departureTime = departureTime
  const outNo = clean(r.outboundFlightNo, 10)
  if (outNo) f.outboundFlightNo = outNo
  const retNo = clean(r.returnFlightNo, 10)
  if (retNo) f.returnFlightNo = retNo
  const arr = sanitizeSpot(r.arrivalAirport)
  if (arr) f.arrivalAirport = arr
  const dep = sanitizeSpot(r.departureAirport)
  if (dep) f.departureAirport = dep
  return f.arrivalTime || f.departureTime ? f : undefined
}

const clean = (v: unknown, max: number): string | undefined => {
  if (typeof v !== 'string') return undefined
  const s = v.replace(/\s+/g, ' ').trim().slice(0, max)
  return s || undefined
}

function cleanStay(v: unknown): number | undefined {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  if (!Number.isFinite(n) || n <= 0) return undefined
  // 以 15 分為單位，最多 15 小時（樂園整天）
  return Math.min(900, Math.max(15, Math.round(n / 15) * 15))
}

function sanitizeStop(raw: unknown, mode: RouteTextMode): RouteTextStop | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const name = clean(r.name, 40)
  if (!name) return null
  const isTransit = r.kind === 'transit'
  // 攻略模式不收交通段（規則本來就排除轉乘車站，AI 多給的也丟掉）
  if (isTransit && mode !== 'own') return null
  const optional = r.optional === true
  const category = CATEGORIES.includes(r.category as RouteTextCategory) ? (r.category as RouteTextCategory) : 'sight'
  const stop: RouteTextStop = { name, optional, category }
  const localName = clean(r.localName, 60)
  if (localName && localName !== name) stop.localName = localName
  const address = clean(r.address, 120)
  if (address) stop.address = address
  const note = clean(r.note, 120)
  if (note) stop.note = note
  const stay = cleanStay(r.stayMinutes)
  if (stay) stop.stayMinutes = stay
  const start = cleanTime(r.startTime)
  if (start) stop.startTime = start
  if (optional) stop.group = clean(r.group, 20) || '可選'
  const approx = cleanApprox(r)
  if (approx) stop.approx = approx
  if (isTransit) {
    // 沒有發車時間的交通段沒辦法檢查接不接得上，當一般站沒意義，不收
    if (!stop.startTime) return null
    stop.kind = 'transit'
    stop.category = 'sight'
    delete stop.stayMinutes
    const end = cleanTime(r.endTime)
    if (end) stop.endTime = end
    const to = sanitizeSpot(r.to)
    if (to) stop.to = to
    stop.transitMode = TRANSIT_MODES.includes(r.transitMode as RouteTextTransitMode) ? (r.transitMode as RouteTextTransitMode) : 'other'
    const lineName = clean(r.lineName, 40)
    if (lineName) stop.lineName = lineName
  }
  if (mode === 'own') {
    const suggested = cleanStay(r.suggestedStayMinutes)
    if (suggested && !isTransit) stop.suggestedStayMinutes = suggested
    if (typeof r.timeOfDay === 'string' && r.timeOfDay in TIME_OF_DAY_RULES) stop.timeOfDay = r.timeOfDay as RouteTextTimeOfDay
  }
  return stop
}

/** 驗證 AI 回傳；沒有任何站點就回 null。攻略模式（預設）不收住宿、航班、交通段 */
export function sanitizeRouteTextExtract(raw: unknown, mode: RouteTextMode = 'guide'): RouteTextExtract | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const rawDays = Array.isArray(r.days) ? r.days.slice(0, ROUTE_TEXT_LIMITS.maxDays) : []
  let total = 0
  const days: RouteTextDay[] = []
  for (const d of rawDays) {
    if (!d || typeof d !== 'object') continue
    const dr = d as Record<string, unknown>
    const stops: RouteTextStop[] = []
    const seen = new Set<string>()
    for (const s of Array.isArray(dr.stops) ? dr.stops : []) {
      if (stops.length >= ROUTE_TEXT_LIMITS.maxStopsPerDay || total >= ROUTE_TEXT_LIMITS.maxStops) break
      const stop = sanitizeStop(s, mode)
      if (!stop) continue
      // 自己的行程可能同一站去兩次（例如早晚各經過名古屋站搭車），有時間就分得開
      const key = (mode === 'own' ? `${stop.kind || ''}|${stop.name}|${stop.address || ''}|${stop.startTime || ''}` : `${stop.name}|${stop.address || ''}`).toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      stops.push(stop)
      total++
    }
    const tips = (Array.isArray(dr.tips) ? dr.tips : [])
      .map((t) => clean(t, 60))
      .filter((t): t is string => !!t)
      .slice(0, 6)
    const hotel = mode === 'own' ? sanitizeSpot(dr.hotel) : undefined
    const dayTransport = mode === 'own' && ['transit', 'car', 'taxi'].includes(dr.transportMode as string)
      ? (dr.transportMode as RouteTextTransportMode)
      : undefined
    // 自己的行程：空的天也保留（例如只寫「自由活動」），天數才對得上原文
    if (!stops.length && mode !== 'own') continue
    days.push({ title: clean(dr.title, 40) || '', stops, tips, ...(hotel ? { hotel } : {}), ...(dayTransport ? { transportMode: dayTransport } : {}) })
  }
  if (!days.length) return null
  if (mode === 'own' && !days.some((d) => d.stops.length || d.hotel)) return null
  const out: RouteTextExtract = { days }
  if (mode === 'own') {
    const flight = sanitizeFlight(r.flight)
    if (flight) out.flight = flight
    if (['transit', 'car', 'taxi'].includes(r.transportMode as string)) {
      out.transportMode = r.transportMode as RouteTextTransportMode
    }
    if (typeof r.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.startDate) && !Number.isNaN(Date.parse(r.startDate))) {
      out.startDate = r.startDate
    }
  }
  const title = clean(r.title, 40)
  if (title) out.title = title
  const destination = clean(r.destination, 20)
  if (destination) out.destination = destination
  return out
}

/**
 * 先跟站內清單比對：清單裡有的地點座標是查證過的，不要再去地圖搜尋同名地標。
 * 例如沖繩「美國村」地圖搜尋會找到大宜味村的アメリカ村顕彰碑，清單裡的
 * 北谷美國村才是大家要去的那個。名稱正規化後完全相同、或一方包含另一方
 * （美國村 ⊂ 北谷美國村與日落海灘）就算命中；多個命中挑名稱最接近的，
 * 有 AI 推估座標時再用距離打破平手。太短的名稱（2 字內）不做包含比對，避免誤中。
 */
export function matchPoolPlaceLocation(
  stop: Pick<RouteTextStop, 'name' | 'localName' | 'approx'>,
  places: Array<Pick<Place, 'name' | 'localName' | 'localAddress' | 'lat' | 'lng'>>,
): StopLocation | null {
  const norm = (v?: string) => (v || '').toLowerCase().replace(/[\s・·\-—_()（）【】\[\]]+/g, '')
  const queries = [norm(stop.name), norm(stop.localName)].filter((q) => q.length >= 2)
  if (!queries.length) return null
  let best: { place: (typeof places)[number]; score: number } | null = null
  for (const place of places) {
    const names = [norm(place.name), norm(place.localName)].filter(Boolean)
    let score = -1
    for (const q of queries) {
      for (const n of names) {
        if (q === n) score = Math.max(score, 100)
        else if (q.length >= 3 && n.includes(q)) score = Math.max(score, 80 - (n.length - q.length))
        else if (n.length >= 3 && q.includes(n)) score = Math.max(score, 70 - (q.length - n.length))
      }
    }
    if (score < 0) continue
    if (stop.approx) {
      const km = calculateDistanceKm(place.lat, place.lng, stop.approx.lat, stop.approx.lng)
      if (km > 60) continue
      score -= Math.min(20, km / 3)
    }
    if (!best || score > best.score) best = { place, score }
  }
  if (!best) return null
  return {
    lat: best.place.lat,
    lng: best.place.lng,
    displayAddress: best.place.localAddress || best.place.name,
  }
}

/** 定位查法：原文地址最準，再來當地語言名稱，最後中文名稱 */
export function stopGeocodeQueries(stop: Pick<RouteTextStop, 'name' | 'localName' | 'address'>): string[] {
  return [stop.address, stop.localName, stop.name]
    .map((q) => q?.trim() || '')
    .filter((q, i, arr) => q && arr.indexOf(q) === i)
}

export interface StopLocation {
  lat: number
  lng: number
  displayAddress?: string
  /** 地圖搜尋不到，用的是 AI 推估的位置 */
  approximate?: boolean
}

/** 地圖搜尋結果離 AI 推估位置超過這個距離，當成找到同名的別處（例如 厳島神社 找到橫濱那間） */
export const APPROX_MISMATCH_KM = 25

/** 地圖搜尋結果可不可信：沒有 AI 推估就信；有的話要離推估位置夠近 */
export function agreesWithApprox(found: Pick<StopLocation, 'lat' | 'lng'>, approx?: { lat: number; lng: number }): boolean {
  if (!approx) return true
  return calculateDistanceKm(found.lat, found.lng, approx.lat, approx.lng) <= APPROX_MISMATCH_KM
}

/**
 * 定位結果裡離其他站太遠的（同名地點定位到別的城市）當成沒定位到。
 * 至少要 3 個有定位的站才判斷；用中位數當中心，避免被那個錯的點拉走。
 * 回傳每個位置是否保留（與 locations 同順序）。
 */
export function keepPlausibleLocations(locations: Array<StopLocation | null>, maxKm = 120): boolean[] {
  const pts = locations.filter((l): l is StopLocation => !!l)
  if (pts.length < 3) return locations.map((l) => !!l)
  const median = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b)
    const m = Math.floor(s.length / 2)
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
  }
  const cLat = median(pts.map((p) => p.lat))
  const cLng = median(pts.map((p) => p.lng))
  return locations.map((l) => !!l && calculateDistanceKm(cLat, cLng, l.lat, l.lng) <= maxKm)
}

/** 匯入的站跟行程原本的站（不含住宿以外也算）中心點距離；任一邊沒有座標回 null */
export function importDistanceKm(imported: StopLocation[], existing: Array<Pick<Place, 'lat' | 'lng'>>): number | null {
  const valid = existing.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
  if (!imported.length || !valid.length) return null
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
  return calculateDistanceKm(
    avg(imported.map((p) => p.lat)), avg(imported.map((p) => p.lng)),
    avg(valid.map((p) => p.lat)), avg(valid.map((p) => p.lng)),
  )
}

export type RouteTextTarget = { mode: RouteInsertMode; dayIndex?: number } | { mode: 'skip' }

/**
 * 預設放哪：從第一個還沒排景點的天開始，依序放進之後還空著的天；
 * 空的天用完就新增在最後。整份行程都排滿了就全部新增在最後。
 */
export function defaultRouteTextTargets(plan: PlannerState, importDays: number): RouteTextTarget[] {
  const counts = dayContentStopCounts(plan)
  const out: RouteTextTarget[] = []
  let cursor = counts.findIndex((c) => c === 0)
  for (let i = 0; i < importDays; i++) {
    if (cursor < 0 || cursor >= counts.length) {
      out.push({ mode: 'new-end' })
      continue
    }
    out.push({ mode: 'replace', dayIndex: cursor })
    let next = cursor + 1
    while (next < counts.length && counts[next] > 0) next++
    cursor = next
  }
  return out
}

export const CATEGORY_TO_PLACE: Record<RouteTextCategory, PlaceCategory> = {
  sight: '景點',
  food: '知名餐廳',
  shopping: '美食商圈',
  nature: '自然景觀',
  culture: '文化古蹟',
}

// 匯入站的簡介：每站都寫「從貼上的行程匯入」只是雜訊，有地址就只放地址；
// 只在位置不可靠時講一句短的。UNLOCATED 要含「尚未定位」（規劃器靠它判斷沒定位的站）。
export const UNLOCATED_SUMMARY = '尚未定位，補貼 Google Maps 連結就能算準路線。'
// 「推估」跟「還沒定位」看起來像同一件事；改說「大概」，一看就知道有位置、只是不一定準
export const APPROX_SUMMARY = '位置是大概的，出發前再確認一下。'
const LEGACY_APPROX_SUMMARY = '位置是推估的，出發前確認一下。'

/** 站卡顯示用：舊存檔裡的「推估」說法換成現在的寫法（存檔不改） */
export function stopSummaryForDisplay(summary: string): string {
  return summary === LEGACY_APPROX_SUMMARY ? APPROX_SUMMARY : summary
}

/** 匯入站的簡介：沒定位、推估位置各一句短提醒；定位到的只放地址（沒有地址就留白，不重複站名） */
export function importedStopSummary(location: Pick<StopLocation, 'approximate' | 'displayAddress'> | null, address?: string): string {
  if (!location) return UNLOCATED_SUMMARY
  if (location.approximate) return APPROX_SUMMARY
  return location.displayAddress || address || ''
}

/** 舊資料的匯入簡介（「從貼上的行程匯入：…」「從 IG 靈感匯入（尚未定位…）」）轉成現在的寫法 */
export function cleanImportedSummary(summary: string, placeName?: string): string {
  const s = (summary || '').trim()
  if (!/^從(貼上的行程| ?IG 靈感)匯入/.test(s)) return summary
  if (s.includes('尚未定位')) return UNLOCATED_SUMMARY
  if (s.includes('推估')) return APPROX_SUMMARY
  const rest = s.replace(/^從(貼上的行程| ?IG 靈感)匯入[：:]\s*/, '')
  return rest === s || rest === placeName ? '' : rest
}

export interface RouteTextBuildContext {
  cityId: CityId
  cityLabel: string
  country: string
  customDestination?: string
  sourceTitle: string
  /** 整批都沒定位時的暫放座標（行程裡最後一個站或城市中心） */
  fallback: Pick<Place, 'lat' | 'lng'>
  now?: number
}

/**
 * 把勾選的站組成 routeDayInsert 用的 RouteDay。
 * 沒定位的站暫放在同一天前一個有定位的站（或整批第一個有定位的站），摘要寫「尚未定位」，
 * 規劃器會提示補 Google Maps 連結。
 */
export function buildRouteDaysFromText(
  days: Array<{ title: string; stops: Array<{ stop: RouteTextStop; location: StopLocation | null }> }>,
  ctx: RouteTextBuildContext,
): RouteDay[] {
  const now = ctx.now ?? Date.now()
  const firstLocated = days.flatMap((d) => d.stops).find((s) => s.location)?.location
  let seq = 0
  return days
    .map((day, di) => {
      const places: Place[] = []
      const stops: RouteDay['stops'] = []
      let lastLoc: Pick<Place, 'lat' | 'lng'> | null = null
      for (const { stop, location } of day.stops) {
        const pos = location || lastLoc || firstLocated || ctx.fallback
        if (location) lastLoc = location
        const id = `txt-${ctx.cityId}-${now.toString(36)}-${(seq++).toString(36)}`
        places.push({
          id,
          name: stop.name,
          cityId: ctx.cityId,
          cityName: ctx.cityLabel,
          country: ctx.country,
          category: CATEGORY_TO_PLACE[stop.category],
          lat: pos.lat,
          lng: pos.lng,
          stayMinutes: stop.stayMinutes || (stop.category === 'food' ? 60 : 90),
          openHours: '',
          summary: importedStopSummary(location, stop.address),
          estimatedCostTwd: stop.category === 'food' ? 400 : 300,
          tags: ['文字匯入'],
          ...(stop.localName ? { localName: stop.localName } : {}),
          ...(stop.address ? { localAddress: stop.address } : {}),
          aiUnverified: true,
        })
        stops.push({
          placeId: id,
          ...(stop.stayMinutes ? { stay: stop.stayMinutes } : {}),
          ...(stop.startTime ? { startOverride: stop.startTime } : {}),
          ...(stop.note ? { note: stop.note } : {}),
        })
      }
      return {
        slug: 'text-import',
        sourceTitle: ctx.sourceTitle,
        dayNumber: di + 1,
        title: day.title,
        cityId: ctx.cityId,
        ...(ctx.customDestination ? { customDestination: ctx.customDestination } : {}),
        stops,
        places,
        passIds: [],
      }
    })
}
