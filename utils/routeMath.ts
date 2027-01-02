import { findKnownTransitSegment, KNOWN_ENDPOINT_NAME_ALIASES, KNOWN_TRANSIT_ENDPOINTS, KNOWN_TRANSIT_SEGMENTS } from '~/data/knownTransit'
import { getPlaceById } from '~/data/places'
import { getRecommendedPlaceById } from '~/data/recommendedPlaces'
import { openHoursRanges } from '~/utils/openHours'

// 路段表端點可能在自訂城市推薦池（福岡 kyushu-*），不在內建 PLACES 裡也要查得到座標／站名；
// 機場／天神一帶這種只供認端點的座標在 KNOWN_TRANSIT_ENDPOINTS，不進推薦池
function getKnownPlaceById(id: string) {
  const place = getPlaceById(id) ?? getRecommendedPlaceById(id)
  if (place) return place
  const endpoint = KNOWN_TRANSIT_ENDPOINTS[id]
  return endpoint ? { id, ...endpoint } : undefined
}
import { resolveDestinationProfile } from '~/utils/destination'
import { parseTripTheme } from '~/utils/tripTheme'
import { parseSeasonStyle } from '~/utils/seasonStyle'
import { sanitizeMeetup } from '~/utils/dayMeetup'
import type { FlightSchedule, Place, PlannerState, SegmentOverride, StopMealTag } from '~/types/travel'

/** 預設規則：回程務必在起飛前 2.5 小時抵達機場（最晚到機場時間 = 起飛時間 − 150 分鐘） */
export const AIRPORT_ARRIVAL_BUFFER_MINUTES = 150
/** 落地後入境／通關＋領行李（自動排與時間軸共用同一個數字） */
export const ARRIVAL_CLEARANCE_MINUTES = 60
/**
 * 到機場緩衝分級（橫幅與警告列共用同一把尺）：
 * 剩不到 2 小時＝紅色警告；2–2.5 小時＝中性提醒（比建議晚一點，路上別耽擱）；
 * 2.5 小時以上＝不提醒。不要晚 9 分鐘就跟剩 60 分鐘同等嚴重。
 */
export const AIRPORT_TIGHT_BUFFER_MINUTES = 120
/** 單日站間移動合計達此分鐘數顯示「拉車偏久」：生成品質驗收與規劃器警告共用同一把尺 */
export const DAY_TRAVEL_WARNING_MINUTES = 180
export function airportBufferLevel(bufferMinutes: number): 'ok' | 'note' | 'warn' {
  if (bufferMinutes < AIRPORT_TIGHT_BUFFER_MINUTES) return 'warn'
  if (bufferMinutes < AIRPORT_ARRIVAL_BUFFER_MINUTES) return 'note'
  return 'ok'
}

const MEAL_TAG_LABELS: Record<Exclude<StopMealTag, 'none'>, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  tea: '下午茶',
  dinner: '晚餐',
  supper: '宵夜',
}

// 排除明顯非餐飲站點（避免把超市、商店街、機場、飯店、診所誤標為用餐）
const NON_FOOD_NAME_RE =
  /超市|樂天|百貨|地下街|商圈|光復路|商店街|免稅|outlet|機場|車站|地鐵|港口|飯店|酒店|旅館|民宿|醫院|診所|皮膚科|醫美|藥局|公園|海水浴場|文化村|纜車|塔|神社|寺|城|博物館|美術館|影城|樂園|前往/i

// 餐飲關鍵字（涵蓋常見台／日／韓餐廳、咖啡廳、烤肉、湯飯、麵食、甜點等）
const FOOD_NAME_RE =
  /餐廳|食堂|餐酒|料理|屋|亭|軒|家|麵|飯|肉|韓牛|烤肉|燒肉|海鮮|鍋|湯|粥|餃|壽司|拉麵|烏龍|蕎麥|丼|牛舌|豬排|炸雞|咖啡|cafe|coffee|茶|甜點|蛋糕|鬆餅|冰|早午餐|brunch|早餐|午餐|晚餐|宵夜|黑糖餅|豬肉湯飯|冷麵|本家|本店|分店|市場|屋台|夜市|居酒屋|串燒|餐|restaurant|bistro|bakery|patisserie|egg\s*drop|toast|sandwich|burger|pizza|한우|식당|국밥|갈비|삼겹살|카페/i

// 依手動覆寫、預設餐飲節點或站點類型＋實際抵達時間，推算「早餐／午餐／下午茶／晚餐／宵夜」標籤
export function inferStopMealLabel(
  place: Place,
  actualStartMin?: number,
  override?: StopMealTag,
): string | null {
  if (override === 'none') return null
  if (override && override in MEAL_TAG_LABELS) {
    return MEAL_TAG_LABELS[override]
  }
  // 被推到隔天凌晨的餐站不再叫晚餐（手動覆寫除外，上面已處理）
  if (typeof actualStartMin === 'number' && actualStartMin >= 24 * 60) {
    const name0 = place.name || ''
    if (!NON_FOOD_NAME_RE.test(name0) && (FOOD_NAME_RE.test(name0) || place.id.startsWith('meal-'))) return '宵夜'
  }
  if (place.id.startsWith('meal-breakfast-')) return '早餐'
  if (place.id.startsWith('meal-lunch-')) return '午餐'
  if (place.id.startsWith('meal-dinner-')) return '晚餐'

  const name = place.name || ''
  // 景點分類的站不是用餐站（韓市場是逛的市場，不要跟午餐餐廳重複標籤）
  if (['景點', '文化古蹟', '自然景觀', '海景散步', '文化體驗'].includes(place.category)) return null
  // 住宿、機場、車站永遠不是用餐站：「住宿（暫以名古屋市中心出發）」的「屋」
  // 會被店名關鍵字當成餐廳，住宿卡被標成午餐／早餐
  if (place.category === '交通樞紐' || isHotelPlace(place) || isAirportPlace(place)) return null
  // 分類就是知名餐廳的站直接算用餐站：外文店名（Bếp Cuốn、Madame Lân）
  // 沒有中文餐飲關鍵字，只認店名會讓餐別標籤消失
  if (place.category !== '知名餐廳' && NON_FOOD_NAME_RE.test(name)) return null

  const isFoodStop =
    place.category === '知名餐廳' ||
    FOOD_NAME_RE.test(name) ||
    (place.category === '美食商圈' &&
      (place.tags || []).some((t) => /餐|食|吃|咖啡|甜點|美食|早餐|午餐|晚餐/.test(t)))

  if (!isFoodStop) return null

  const min = typeof actualStartMin === 'number' ? actualStartMin % (24 * 60) : 12 * 60
  if (min >= 5 * 60 && min < 10 * 60 + 30) return '早餐'
  if (min >= 10 * 60 + 30 && min < 14 * 60 + 30) return '午餐'
  if (min >= 14 * 60 + 30 && min < 17 * 60) return '下午茶'
  if (min >= 17 * 60 && min < 21 * 60) return '晚餐'
  return '宵夜'
}

// 使用 Haversine 公式計算兩組經緯度的直線距離（公里）
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const earthRadiusKm = 6371
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Number((earthRadiusKm * c).toFixed(2))
}

/** 一組站的中心點（經緯度平均）；空的回 null */
export function meanLatLng(points: Array<{ lat: number; lng: number }>): { lat: number; lng: number } | null {
  if (!points.length) return null
  return {
    lat: points.reduce((sum, p) => sum + p.lat, 0) / points.length,
    lng: points.reduce((sum, p) => sum + p.lng, 0) / points.length
  }
}

// 實際道路比直線長：全站統一用「路程（直線 × 1.35 迂迴係數）」顯示距離，
// 不再混用直線距離與路程——否則同一段路會出現兩種數字，頁首總計也會對不上各段加總。
// 注意：即時路況 API（Kakao / Google / ODsay）與 OSRM 地圖幾何雖有真實路程，
// 但都是非同步、按段回傳，且路況分鐘預設僅供參考不自動套用；沒有任何一處能同步
// 提供全日所有段的真實路程，所以同步計算（時間軸／頁首總計／順路對照）仍用此估算值；
// 單段若有即時路況回傳，planner 的 getSegmentBetween 會優先採用其實測 distanceKm。
export const ROAD_CIRCUITRY_FACTOR = 1.35

export function roadDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  return Number((calculateDistanceKm(lat1, lng1, lat2, lng2) * ROAD_CIRCUITRY_FACTOR).toFixed(2))
}

// 單段移動時間超過此值即視為不可信（通常是地點座標錯誤導致），
// 顯示為上限估算而非假精確時間，避免把行程時間軸推到半夜。
export const MAX_ESTIMATED_TRANSIT_MINUTES = 300
export const MAX_ESTIMATED_CAR_MINUTES = 240

function isValidCoords(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  )
}

// 自訂／地圖搜尋地點沒有內建 id：若它落在某個內建地點 10 公里內，
// 就用該內建地點的身分去查常見路段參考表（例如地圖搜尋到的「道後溫泉茶玻瑠」
// 對應內建的 shikoku-dogo-onsen），而不是因為 id 對不上就掉回直線估算。
// 依據「常見路段參考表 → 修正後長短途公式」估算點對點移動時間（分鐘）。
// 誠實原則：沒有真實數據的長途一律標示為估算；座標異常或距離離譜時
// 回傳上限估算（isCapped）而非假精確數字，避免時間軸被推到半夜。
/** 兩點間交通估算結果（estimateTravelMinutes 回傳；segmentDisplay 以此擴充） */
export interface TravelEstimate {
  distanceKm: number
  minutes: number
  modeLabel: string
  isVerified: boolean
  /** true = 數字已封頂的上限估算，不可當成準確時刻表使用 */
  isCapped: boolean
}

// 路段參考表的端點座標只建一次（以前每算一段都對全部端點 getPlaceById 一輪，
// 自動生成會呼叫上萬次，首爾 7 日要好幾秒）
let knownEndpointCache: Array<{ id: string; lat: number; lng: number }> | null = null
function knownEndpoints() {
  if (knownEndpointCache) return knownEndpointCache
  const out: Array<{ id: string; lat: number; lng: number }> = []
  const seen = new Set<string>()
  for (const entry of KNOWN_TRANSIT_SEGMENTS) {
    for (const id of [entry.a, entry.b]) {
      if (seen.has(id)) continue
      seen.add(id)
      const p = getKnownPlaceById(id)
      if (p) out.push({ id, lat: p.lat, lng: p.lng })
    }
  }
  knownEndpointCache = out
  return out
}

// 候選身分：自己的 id 優先，其次是 3 公里內有路段資料的內建地點（近到遠）。
// 同一個地點（id＋座標）結果固定，快取起來；上限避免長時間開著的頁面無限長大
const candidateCache = new Map<string, string[]>()

// 已知路段表是雙向查分鐘數，但線路名常寫死方向（例如「JR 山手線直達上野」）。
// 反向使用時標題目的地要照實際目的地：單線直達就改寫目的地，
// 轉乘順序也會反的就退回泛稱，不要借鄰近配對借出反方向標題。
function directionalKnownTransitLabel(
  label: string,
  from: Place,
  to: Place,
  matchedFromId: string,
  matchedToId: string
): string {
  const match = label.match(/(至|直達)([^\s／/→，、]+)/)
  if (!match || /^(列車|特急|快速|巴士|公車|機場巴士)/.test(match[2])) return label
  // 雙向標籤（博多⇄大濠公園…）正反向都成立，借鄰近端點也不退回泛稱；轉乘鏈除外
  if (label.includes('⇄') && !label.includes('轉')) return label
  const dest = match[2].replace(/站$/, '')
  const matchedTo = getKnownPlaceById(matchedToId)
  const destTexts = [to.name, to.nearestStation, matchedTo?.name, matchedTo?.nearestStation]
    .filter((text): text is string => Boolean(text))
  const destCores = destTexts.flatMap((text) =>
    text
      .replace(/（[^）]*）/g, '')
      .split(/[・／/\s]/)
      .map((part) => part.replace(/站$/, '').trim())
      .filter((part) => part.length >= 2)
  )
  if (destCores.some((core) => core.includes(dest) || dest.includes(core))) return label

  // 轉乘鏈反向：線路順序不保證成立，寧可講泛稱。單線直達就改寫目的地：
  // 住宿佔位卡借上野端點查到「山手線直達上野」，反向是「直達澀谷」，
  // 兩端都認得準（nearEnough）時這句話成立，不要退回泛稱。
  if (label.includes('→') || label.includes('轉')) return '大眾運輸'

  const station = (to.nearestStation || matchedTo?.nearestStation || '')
    .replace(/（[^）]*）\s*$/, '')
    .replace(/站$/, '')
    .trim()
  return station ? label.replace(match[0], `${match[1]}${station}`) : '大眾運輸'
}

function knownCandidateIds(place: Place): string[] {
  const key = `${place.id}|${place.name}|${place.lat}|${place.lng}`
  const hit = candidateCache.get(key)
  if (hit) return hit
  const near: Array<[string, number]> = []
  for (const known of knownEndpoints()) {
    const d = calculateDistanceKm(place.lat, place.lng, known.lat, known.lng)
    if (d <= 3) near.push([known.id, d])
  }
  const sorted = near.sort((a, b) => a[1] - b[1]).map(([id]) => id)
  // 名稱別名排最後：未定位住宿（東橫INN 博多口站前，座標 0,0）靠名稱認博多端點；
  // 有座標的站先用距離近的端點，別名只補位不搶。
  const aliasIds = Object.entries(KNOWN_ENDPOINT_NAME_ALIASES)
    .filter(([, aliases]) => aliases.some((alias) => place.name.includes(alias)))
    .map(([id]) => id)
  const out = [place.id, ...[...sorted, ...aliasIds].filter((id, i, all) => id !== place.id && all.indexOf(id) === i)]
  if (candidateCache.size > 5000) candidateCache.clear()
  candidateCache.set(key, out)
  return out
}

/** 快照存的泛稱標籤（大眾運輸）沒有搭法資訊：有已知路線就換成具體線路名，沒有才保留泛稱 */
export function specificTransitLabel(from: Place, to: Place, storedLabel: string): string {
  if (!/^(大眾運輸|地鐵 \/ 大眾運輸|地鐵)$/.test(storedLabel.trim())) return storedLabel
  const est = estimateTravelMinutes(from, to, 'transit')
  return est.isVerified && est.modeLabel !== '大眾運輸' ? est.modeLabel : storedLabel
}

/** 簡介裡標記「還沒定位」的寫法（匯入、手動新增的站）；unlocatedStop.ts 轉出去共用 */
export const UNLOCATED_SUMMARY_RE = /座標暫設|尚未定位|還沒定位/

const UNLOCATED_ESTIMATE: TravelEstimate = {
  distanceKm: 0,
  minutes: 0,
  modeLabel: '尚未定位（可補貼 Google Maps 連結）',
  isVerified: false,
  isCapped: false
}

export function estimateTravelMinutes(
  from: Place,
  to: Place,
  mode: 'transit' | 'car' | 'taxi' = 'transit'
): TravelEstimate {
  // 任一端還沒定位（座標是借前一站的）：進站、出站兩段都算不出來，不拿借來的座標編路程
  if (from.id !== to.id && (UNLOCATED_SUMMARY_RE.test(from.summary || '') || UNLOCATED_SUMMARY_RE.test(to.summary || ''))) {
    return { ...UNLOCATED_ESTIMATE }
  }
  // 座標異常（經緯度互換、0,0、超出範圍，常見於地圖搜尋回傳錯誤座標）：
  // 不做任何距離推算，直接回傳待確認的上限估算。
  if (!isValidCoords(from.lat, from.lng) || !isValidCoords(to.lat, to.lng)) {
    // 未定位站（住宿座標 0,0）先用名稱別名查已知路線：東橫INN 博多口站前→櫻井神社
    // 查得到博多直達糸島巴士，就不要整段退回「座標異常／大眾運輸」。
    for (const fromId of knownCandidateIds(from)) {
      for (const toId of knownCandidateIds(to)) {
        if (fromId === toId) continue
        const known = findKnownTransitSegment(fromId, toId)
        if (!known) continue
        return {
          distanceKm: 0,
          minutes: mode !== 'transit' ? known.carMinutes : known.transitMinutes,
          modeLabel: mode === 'car' ? '自駕' : mode === 'taxi' ? '計程車' : known.transitLine,
          isVerified: true,
          isCapped: false
        }
      }
    }
    return {
      distanceKm: 0,
      minutes: 60,
      modeLabel: '移動時間待確認（座標異常）',
      isVerified: false,
      isCapped: true
    }
  }

  const straightKm = calculateDistanceKm(from.lat, from.lng, to.lat, to.lng)
  // 對外一律回傳路程（直線 × 迂迴係數），不再回傳直線距離：
  // 時間軸、順路對照、頁首總計、匯出表單共用同一個數字才對得起來。
  const roadKm = Number((straightKm * ROAD_CIRCUITRY_FACTOR).toFixed(1))

  // 距離離譜（>500 公里，同一趟行程內不可能）：座標一定有問題，封頂處理。
  if (straightKm > 500) {
    return {
      distanceKm: roadKm,
      minutes: MAX_ESTIMATED_TRANSIT_MINUTES,
      modeLabel: '移動時間待確認（距離異常）',
      isVerified: false,
      isCapped: true
    }
  }

  // 自訂城市的機場站帶有「到市區常見交通時間」（目的地資料）：機場快線比距離公式快很多，
  // 名古屋中部機場到市區直線 37 公里，公式會估 95 分，實際名鐵 μ-SKY 約 30 分＋轉乘
  const transferEnd = from.cityTransferMinutes ? from : to.cityTransferMinutes ? to : null
  if (transferEnd && mode === 'transit' && straightKm >= 5) {
    return {
      distanceKm: roadKm,
      minutes: transferEnd.cityTransferMinutes!,
      modeLabel: transferEnd.cityTransferLabel ? `${transferEnd.cityTransferLabel}（約）` : '機場交通（約）',
      isVerified: false,
      isCapped: false
    }
  }

  // Layer 1：優先命中六大城市常見路段參考表。
  // 自訂地點沒有內建 id 時，用座標鄰近（10 公里內）的內建地點代查。
  // 候選身分：自己的 id 優先，其次是 3 公里內的內建地點（近到遠）。
  // 只認最近的一個會認錯（例如難波飯店離黑門市場比難波站近），
  // 認錯就整段查不到表、掉回公式估出誇張時間，所以逐一試配對。
  // 自己的 id 直接命中表格優先；沒命中又在步行距離內，就不借鄰近地點的路段
  // （例如松島兩個相隔 100 公尺的設施，會被代成「松島纜車 ↔ 甘川洞」的公車 20 分）。
  let known: ReturnType<typeof findKnownTransitSegment> = findKnownTransitSegment(from.id, to.id)
  // 借鄰近地點的配對只借分鐘數，不借線路名：上野住宿→晴空塔借到
  // 「上野→淺草 銀座線直達」，線路跟實際下車站（押上・半藏門線）打架，
  // 使用者照著搭會搭錯。線路名只在兩端就是表格那兩個地點時才寫。
  let knownExact = Boolean(known)
  let matchedFromId = from.id
  let matchedToId = to.id
  const walkable = roadKm < 1.1
  if (!known) {
    // 逐一試配對，優先兩端都認得準（線路名成立）的；第一個借到的配對
    // 若有一端太遠（上野→銀座天婦羅先借到上野→築地），不要就此停手
    // 退回泛稱，後面可能有認得準的配對（上野→銀座）。
    let fallback: {
      candidate: NonNullable<ReturnType<typeof findKnownTransitSegment>>
      fromId: string
      toId: string
    } | null = null
    outer: for (const fromId of knownCandidateIds(from)) {
      for (const toId of knownCandidateIds(to)) {
        if (fromId === toId) continue
        const candidate = findKnownTransitSegment(fromId, toId)
        if (!candidate) continue
        const nameRadiusKm = candidate.nameRadiusKm ?? 0.6
        const nearEnough = (place: Place, id: string) => {
          if (place.id === id) return true
          const cand = getKnownPlaceById(id)
          return cand != null && calculateDistanceKm(place.lat, place.lng, cand.lat, cand.lng) <= nameRadiusKm
        }
        const exact = nearEnough(from, fromId) && nearEnough(to, toId)
        if (walkable && !(candidate.transitLine.startsWith('步行') && exact)) continue
        if (exact) {
          known = candidate
          knownExact = true
          matchedFromId = fromId
          matchedToId = toId
          break outer
        }
        if (!fallback) fallback = { candidate, fromId, toId }
      }
    }
    if (!known && fallback) {
      known = fallback.candidate
      knownExact = false
      matchedFromId = fallback.fromId
      matchedToId = fallback.toId
    }
  }
  if (known) {
    return {
      distanceKm: roadKm,
      minutes: mode !== 'transit' ? known.carMinutes : known.transitMinutes,
      modeLabel:
        mode === 'car'
          ? '自駕'
          : mode === 'taxi'
            ? '計程車'
            : knownExact
              ? directionalKnownTransitLabel(known.transitLine, from, to, matchedFromId, matchedToId)
              : '大眾運輸',
      isVerified: knownExact,
      isCapped: false
    }
  }

  // 兩站座標幾乎重疊（多半是手動自訂地點尚未定位，暫套了前一站座標）：不假裝步行 5 分鐘，也不多扣移動時間
  if (straightKm < 0.01 && from.id !== to.id) {
    return { ...UNLOCATED_ESTIMATE }
  }

  // 實際道路迂迴已含在 roadKm（直線 × 1.35），以下分鐘估算沿用 roadKm；
  // distanceKm 對外也一律回傳 roadKm，不再回傳直線。
  if (roadKm < 1.1) {
    return {
      distanceKm: roadKm,
      minutes: Math.max(5, Math.round((roadKm / 4.2) * 60)),
      modeLabel: '步行',
      isVerified: false,
      isCapped: false
    }
  }

  if (mode !== 'transit') {
    const avgCarSpeed = roadKm >= 80 ? 55 : roadKm >= 20 ? 42 : 30
    const minutes = Math.max(8, Math.round((roadKm / avgCarSpeed) * 60 + 8))
    const cap = MAX_ESTIMATED_CAR_MINUTES
    return {
      distanceKm: roadKm,
      minutes: Math.min(minutes, cap),
      modeLabel:
        minutes > cap ? `${mode === 'taxi' ? '計程車' : '自駕'}（最多 4 小時）` : mode === 'taxi' ? '計程車' : '自駕',
      isVerified: false,
      isCapped: minutes > cap
    }
  }

  // 長距離鐵道：80 公里以上為城際特急／快速（平均約 60 km/h，含停站）；
  // 15–80 公里市區大眾運輸含停站、轉乘與等車，門到門平均約 35 km/h；
  // 短程 22 km/h。另加 15 分鐘等車／轉乘緩衝，避免低估。
  const avgTransitSpeed = roadKm >= 80 ? 60 : roadKm >= 15 ? 35 : 22
  const minutes = Math.max(12, Math.round((roadKm / avgTransitSpeed) * 60 + 15))
  const cap = MAX_ESTIMATED_TRANSIT_MINUTES
  return {
    distanceKm: roadKm,
    minutes: Math.min(minutes, cap),
    // 長距離跨城段要寫明從哪到哪，不要只寫「大眾運輸」
    modeLabel:
      minutes > cap
        ? '大眾運輸（最多 5 小時）'
        : straightKm >= 50
          ? `大眾運輸（${from.name}→${to.name}）`
          : '大眾運輸',
    isVerified: false,
    isCapped: minutes > cap
  }
}

// 交通分鐘合理性下限：手動覆寫／即時路況若快到物理上不可能
// （例如 626 公里寫自駕 60 分、步行 10 分，多半是座標或站點放錯），
// 顯示與時間軸改用依最高合理速度推的下限，不假裝到得了。
export function sanitizeSegmentMinutes(
  minutes: number,
  distanceKm: number,
  mode: 'walk' | 'transit' | 'car' | 'taxi'
): { minutes: number; corrected: boolean } {
  if (!Number.isFinite(minutes) || minutes < 0) return { minutes: 0, corrected: false }
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return { minutes, corrected: false }
  // 計程車走一般道路，速度上限同自駕
  const maxSpeedKmh = mode === 'walk' ? 6 : mode === 'car' || mode === 'taxi' ? 90 : 160
  const floor = Math.ceil((distanceKm / maxSpeedKmh) * 60)
  if (minutes >= floor) return { minutes, corrected: false }
  return { minutes: Math.min(floor, 600), corrected: true }
}

export interface SegmentPlainInput {
  fromName: string
  toName: string
  modeLabel: string
  minutes?: number
  distanceKm?: number | null
  isVerified?: boolean
  /** false = 只講怎麼走（分鐘／公里已在主線顯示，不重複） */
  includeTotals?: boolean
}

// 站間交通白話句：把「JR 山手線 1 站 / 步行 8 分鐘・2.8 公里」這種縮寫標籤
// 講成完整句子——從哪站出發、搭什麼、到哪站、步行是替代方案還是下車後要走、
// 分鐘是整段總時間。沒有步行分鐘的拆分資料時絕不假裝「下車步行 X 分鐘」。
export function describeSegmentPlain(input: SegmentPlainInput): string {
  const from = (input.fromName || '').trim()
  const to = (input.toName || '').trim()
  // 去掉（估算）（即時路況）這類括號註記；出口編號（3 號出口）保留
  const label = (input.modeLabel || '')
    .replace(/（(?:估算|即時路況|最多[^）]*)[^）]*）/g, '')
    .trim()

  const totals: string[] = []
  if (input.includeTotals !== false) {
    if (typeof input.minutes === 'number' && input.minutes > 0) {
      totals.push(`共${input.isVerified ? '' : '約'}${formatDurationZh(input.minutes)}`)
    }
    if (typeof input.distanceKm === 'number' && input.distanceKm > 0) {
      totals.push(`${input.distanceKm.toFixed(1)} 公里`)
    }
  }
  const suffix = totals.length ? `，${totals.join('・')}` : ''

  if (!from || !to || !label) return label ? `${label}${suffix}` : ''
  // 座標異常／尚未定位：原樣講清楚，不編路線
  if (/待確認|尚未定位/.test(label)) return `從「${from}」到「${to}」：${label}${suffix}`
  if (label === '步行' || label === '步行可達') return `從「${from}」步行到「${to}」${suffix}`
  if (label === '計程車') return `從「${from}」搭計程車到「${to}」${suffix}`
  if (label === '自駕') return `從「${from}」自駕到「${to}」${suffix}`
  if (label === '自駕 / 計程車' || label === '計程車 / 自駕') {
    return `從「${from}」開車到「${to}」${suffix}`
  }
  if (label === '大眾運輸' || label === '地鐵 / 大眾運輸' || label === '地鐵') {
    return `從「${from}」搭大眾運輸到「${to}」${suffix}`
  }
  // 即時路線已寫明上車站 → 下車站（例如「地鐵 2 號線 西面 → 南浦下車（3 號出口）」），
  // 只補出發站點與總時間，不再套一層從／到造成重複
  if (/→/.test(label) && /下車/.test(label)) {
    return `從「${from}」出發：${label.replace(/\s*轉\s*/g, '，轉乘')}${suffix}`
  }

  // 轉乘鏈逐段拆：每段再拆「A / B」替代方案；步行是替代走法，不是下車後步行
  let walkAlternative = ''
  const parts = label.split(/\s*→\s*/).map((part) => {
    const alternatives = part.split(/\s*[/／]\s*/).filter(Boolean)
    const rides: string[] = []
    for (const alt of alternatives) {
      if (/^步行/.test(alt)) walkAlternative = alt
      else rides.push(alt)
    }
    return rides.join(' 或 ')
  }).filter(Boolean)

  if (parts.length === 0) {
    // 整段只有步行（例如「步行過橋」）
    return `從「${from}」${walkAlternative || '步行'}到「${to}」${suffix}`
  }

  const ridePhrase = parts
    .map((part, i) => {
      if (/^步行/.test(part)) return i === 0 ? part : `再${part}`
      return i === 0 ? `搭${part}` : `轉乘${part}`
    })
    .join('，')
  // 路線名已寫到站名（至 X／直達 X／步行至 X）時，下車後再前往目的地站點；
  // 沒寫到站名就直接講到目的地，不讓人猜從哪坐到哪
  const lastPart = parts[parts.length - 1]
  const endsAtStation = /(?:至|直達|到)[^，。]*$/.test(lastPart) || /^步行/.test(lastPart)
  const arrival = endsAtStation ? `，再前往「${to}」` : `到「${to}」`
  const walkText = walkAlternative
    ? `，也可以${walkAlternative === '步行' ? '直接步行' : walkAlternative}`
    : ''
  return `從「${from}」${ridePhrase}${arrival}${walkText}${suffix}`
}

/**
 * 站間交通短句（出門手冊時間軸用）：上下卡片已寫站名，這裡只講「怎麼走・多久・多遠」，
 * 例如「計程車・約 14 分鐘・3.2 公里」「地鐵 2 號線 西面 → 南浦下車（3 號出口）・約 25 分鐘」。
 * 匯出文字（LINE／Excel）仍用 describeSegmentPlain 的完整句子。
 */
export function describeSegmentShort(input: {
  modeLabel: string
  minutes?: number
  distanceKm?: number | null
  isVerified?: boolean
  /** false：距離另外給（手冊時間軸窄螢幕放不下，分開才能只藏距離） */
  includeDistance?: boolean
}): string {
  const label = (input.modeLabel || '')
    .replace(/（(?:估算|即時路況|最多[^）]*)[^）]*）/g, '')
    .replace(/\s*[/／]\s*/g, ' 或 ')
    .trim()
  const parts: string[] = []
  if (label) parts.push(label === '步行可達' ? '步行' : label)
  if (typeof input.minutes === 'number' && input.minutes > 0) {
    parts.push(`${input.isVerified ? '' : '約 '}${formatDurationZh(input.minutes)}`)
  }
  if (input.includeDistance !== false && typeof input.distanceKm === 'number' && input.distanceKm > 0) {
    parts.push(`${input.distanceKm.toFixed(1)} 公里`)
  }
  return parts.join('・')
}

/** 站間距離單獨一段（含前置「・」），給放不下時可以整段藏掉的版面用 */
export function segmentDistanceSuffix(distanceKm?: number | null): string {
  if (typeof distanceKm !== 'number' || !(distanceKm > 0)) return ''
  return `・${distanceKm.toFixed(1)} 公里`
}

// 判斷該地點是否為機場／主要出入境交通樞紐
export function isAirportPlace(place?: Place): boolean {
  if (!place) return false
  // 只認機場本身：一般車站同樣是「交通樞紐」分類，不能套入境／等飛機文案
  return (place.tags || []).includes('機場') || /機場|airport/i.test(place.name || '')
}

// 判斷是否為住宿站點（飯店／民宿）：與規劃器 isHotelNode 同一套辨識，
// 匯入的自訂飯店常只剩名稱＋過夜停留可認。
export function isHotelPlace(place?: Place): boolean {
  if (!place) return false
  if (
    (place.id || '').startsWith('hotel-') ||
    (place.category || '').includes('住宿') ||
    (place.tags || []).includes('住宿')
  ) return true
  return (
    /(飯店|酒店|旅館|民宿|hotel|airbnb)/i.test(place.name || '') &&
    (place.stayMinutes >= 360 || /(check-?in|入住|住宿)/i.test(place.openHours || ''))
  )
}

// 當天最後一站是飯店／機場時，往那裡的那一段是「回飯店／回機場」的必要聯外段，
// 不是回頭折返；回傳標籤文字，否則 null。
export function returnBaseLegLabel(place?: Place): string | null {
  if (isHotelPlace(place)) return '回飯店'
  if (isAirportPlace(place)) return '回機場'
  return null
}

function isBasePlace(place?: Place): boolean {
  return isAirportPlace(place) || isHotelPlace(place)
}

// 判斷是否為舊資料中把「交通移動」誤建成景點的假站點（例如「西面前往南浦」、「機場前往西面」）
export function isTransitPlaceholderPlace(place?: Place): boolean {
  if (!place) return false
  return /(前往|移動至|搭車至|坐車去|搭地鐵去)/.test(place.name || '')
}

// 計算單日行程的順路程度評分（排除出發／回飯店／回機場的必要聯外路段，
// 專注評估市區景點之間是否折返；跨城市玩一天再回飯店睡覺不是走回頭路）
export function evaluateDayEfficiency(places: Place[]): {
  totalKm: number
  score: number
  label: string
  tone: 'emerald' | 'amber' | 'rose'
  /** 最大折返段的白話說明（例：「北谷美國村來回折返」），讓摘要條不再只寫抽象的「可能繞路」 */
  detourDetail?: string
} {
  if (places.length <= 1) {
    return { totalKm: 0, score: 100, label: '極順路', tone: 'emerald' }
  }

  // 若最後一站就在當日住宿 2 公里內（例如玩完郊區順路回飯店旁吃晚餐），
  // 視為順路回住宿，不當成市區折返繞路扣分
  const stayBase = places.find((p) => isHotelPlace(p))
  const lastPlace = places[places.length - 1]
  const lastNearStay = Boolean(
    stayBase &&
    lastPlace &&
    stayBase !== lastPlace &&
    !isBasePlace(lastPlace) &&
    calculateDistanceKm(stayBase.lat, stayBase.lng, lastPlace.lat, lastPlace.lng) <= 2
  )

  let totalKm = 0
  let sightseeingKm = 0
  let backtrackPenalty = 0
  let worstBacktrack = { penalty: 0, pivotName: '', nextName: '' }

  for (let i = 0; i < places.length - 1; i++) {
    // 頁首「移動總計」與各段顯示一律用路程，否則總計（直線加總）會對不上各段（路程）
    totalKm += roadDistanceKm(
      places[i].lat,
      places[i].lng,
      places[i + 1].lat,
      places[i + 1].lng
    )
    const segKm = calculateDistanceKm(
      places[i].lat,
      places[i].lng,
      places[i + 1].lat,
      places[i + 1].lng
    )

    // 從機場／飯店出發、最後回飯店／回機場（或順路回飯店 2km 內吃晚餐）都屬於必要聯外交通，
    // 不計入市區長距離扣分（例如博多住宿、去小倉玩一天再回來）
    const isBaseLeg =
      (i === 0 && isBasePlace(places[0])) ||
      (i === places.length - 2 && (isBasePlace(lastPlace) || lastNearStay))
    if (!isBaseLeg) {
      sightseeingKm += segKm
    }
  }

  // 檢查相鄰三點夾角是否形成明顯折返，但排除「從機場／飯店出發」與
  // 「最後回飯店／回機場（或回住宿 2km 內）」的必要方向轉換——回住宿本來就會往回走，不扣分
  for (let i = 0; i < places.length - 2; i++) {
    const isLeavingBase = i === 0 && isBasePlace(places[0])
    const isReturningToBase =
      i === places.length - 3 && (isBasePlace(lastPlace) || lastNearStay)
    if (isLeavingBase || isReturningToBase) continue
    // 任一段是跨城市長途（>30 公里）時，方向轉換是抵達／離開樞紐的必然結果，
    // 不算市區折返（例如博多搭車到小倉站，再往西南走去旦過市場）
    const leg1Km = calculateDistanceKm(places[i].lat, places[i].lng, places[i + 1].lat, places[i + 1].lng)
    const leg2Km = calculateDistanceKm(places[i + 1].lat, places[i + 1].lng, places[i + 2].lat, places[i + 2].lng)
    if (leg1Km > 30 || leg2Km > 30) continue

    const v1x = places[i + 1].lng - places[i].lng
    const v1y = places[i + 1].lat - places[i].lat
    const v2x = places[i + 2].lng - places[i + 1].lng
    const v2y = places[i + 2].lat - places[i + 1].lat
    const mag1 = Math.hypot(v1x, v1y)
    const mag2 = Math.hypot(v2x, v2y)
    if (mag1 > 0.005 && mag2 > 0.005) {
      const cosAngle = (v1x * v2x + v1y * v2y) / (mag1 * mag2)
      if (cosAngle < -0.25) {
        // 扣分依實際折返距離：較短那段 × 折返程度（-cos）。
        // 市區 1–2 公里轉個方向（海灘回市區吃午餐）不是走回頭路，
        // 跟郊區來回 10 公里同扣 18 分會把排得好好的市區日打成「可能繞路」。
        const retracedKm = Math.min(leg1Km, leg2Km) * -cosAngle
        const pen = Math.min(18, Math.round(retracedKm * 4))
        backtrackPenalty += pen
        if (pen > worstBacktrack.penalty) {
          worstBacktrack = {
            penalty: pen,
            pivotName: places[i + 1].name,
            nextName: places[i + 2].name
          }
        }
      }
    }
  }

  // 市區日景點間移動超過 15km 就是跨區繞（淺草→銀座→鐵塔→豐洲→回淺草約 20km），
  // 不能因為沒超過跨城市的 45km 門檻就給 95 分；長途郊區日靠上面的折返判定，
  // 這裡上限 25 分不會把郊區日打到不及格
  const distancePenalty =
    sightseeingKm > 15 ? Math.min(25, Math.round((sightseeingKm - 15) * 2.5)) : 0
  const score = Math.max(40, Math.min(100, 100 - backtrackPenalty - distancePenalty))

  const shortStopName = (raw: string) => raw.replace(/[（(][^）)]*[）)]/g, '').trim().slice(0, 10)
  const detourDetail =
    worstBacktrack.penalty >= 6
      ? `${shortStopName(worstBacktrack.pivotName)} → ${shortStopName(worstBacktrack.nextName)}折返`
      : distancePenalty >= 15
        ? '跨區距離偏長'
        : undefined

  if (score >= 85) {
    return { totalKm: Number(totalKm.toFixed(1)), score, label: '動線非常順路', tone: 'emerald' }
  }
  if (score >= 68) {
    return { totalKm: Number(totalKm.toFixed(1)), score, label: '順路度良好', tone: 'amber', detourDetail }
  }
  return { totalKm: Number(totalKm.toFixed(1)), score, label: '略有回頭路，建議微調順序', tone: 'rose', detourDetail }
}

export interface OptimizeDayOrderOptions {
  dayNumber?: number
  flight?: FlightSchedule
  stayOverrides?: Record<number, number>
  startTime?: string
  lockedIndices?: Set<number>
  mealOverrides?: Record<number, StopMealTag>
  /**
   * 候選順序可不可以推薦（規劃器用來排除「會多出營業時間／時段衝突」的走法）。
   * 有給時從最短的候選往下找第一個可以的；都不行就維持原順序。
   */
  acceptOrder?: (ordered: Place[]) => boolean
}

// 解析景點營業時間窗（例如 "10:30 - 22:00"）；24 小時或無法解析時回傳 null
function parseOpenHoursWindow(openHours?: string): { openMin: number; closeMin: number } | null {
  const raw = (openHours || '').trim()
  if (!raw || /24\s*小時|全天|全日|outdoor/i.test(raw)) return null
  // 分段營業取最早開門～最晚關門，只看第一段會把晚餐店罰分排掉
  const ranges = openHoursRanges(raw)
    .map(([openMin, closeMin]) => ({ openMin, closeMin }))
    // 跨午夜（17:00–02:00）展開成 26 點制，不然最晚關門只剩午餐段、晚上排它被罰分
    .map((r) => (r.closeMin < r.openMin ? { ...r, closeMin: r.closeMin + 1440 } : r))
    .filter((r) => r.closeMin > r.openMin)
  if (!ranges.length) return null
  return {
    openMin: Math.min(...ranges.map((r) => r.openMin)),
    closeMin: Math.max(...ranges.map((r) => r.closeMin)),
  }
}

const MEAL_TIME_WINDOWS: Record<string, { minStart: number; maxStart: number }> = {
  早餐: { minStart: 5 * 60 + 30, maxStart: 10 * 60 + 30 },
  // 午餐目標 11:30–13:00 開始；窗拉到 14:30 會讓排序把午餐推到一點多還不扣分
  午餐: { minStart: 11 * 60, maxStart: 13 * 60 + 30 },
  下午茶: { minStart: 14 * 60, maxStart: 17 * 60 + 30 },
  晚餐: { minStart: 17 * 60, maxStart: 21 * 60 + 30 },
  宵夜: { minStart: 20 * 60 + 30, maxStart: 24 * 60 },
}

function parseStartTimeMinutes(
  dayNumber: number,
  flight?: FlightSchedule,
  startTime?: string,
): number {
  if (startTime) {
    const [h, m] = startTime.split(':').map(Number)
    if (!Number.isNaN(h) && !Number.isNaN(m)) return h * 60 + m
  }
  if (dayNumber === 1 && flight?.arrivalTime) {
    const [h, m] = flight.arrivalTime.split(':').map(Number)
    if (!Number.isNaN(h) && !Number.isNaN(m)) return h * 60 + m
  }
  return 9 * 60 + 30
}

// 單日智慧順路推薦演算法：
// 1. 固定第 1 站、返程機場末站，以及使用者手動鎖定的固定行程（原地不動）
// 2. Day 1 抵達日先去飯店放行李是合理順序、不是繞路：機場後那間飯店鎖定原位，
//    原本排在飯店後的站（例如晚餐）不可被「更順」搬到飯店前，拖著行李先吃飯。
//    只鎖使用者原本的相對順序，不強迫把原本排後面的飯店硬拉到最前面。
// 3. 評估每種排法的「總距離 + 營業時間衝突罰分 + 餐別時段偏離罰分」，避免把超市排到早起或把午餐排到晚上
export function suggestOptimizedDayOrder(
  places: Place[],
  mode: 'transit' | 'car' | 'taxi' = 'transit',
  options?: OptimizeDayOrderOptions
): {
  hasImprovement: boolean
  optimizedPlaces: Place[]
  originalKm: number
  optimizedKm: number
  savedKm: number
  savedMinutes: number
  optimizedScore: number
  /** 與更順走法同一把尺的原本評分：能省 14% 路程就不會顯示 100 分 */
  originalScore: number
  savedPercent: number
  /** 被 acceptOrder 擋掉的最短走法（沒有就不給），用來告訴使用者為什麼不換 */
  rejectedPlaces?: Place[]
} {
  const originalEval = evaluateDayEfficiency(places)
  const lockEndBase =
    places.length >= 3 && isBasePlace(places[places.length - 1])

  // Day 1 抵達飯店（放行李）：首站機場之後的第一間飯店。
  // 未傳 dayNumber 的內部自動排呼叫也套用——機場後接飯店本來就是抵達動線；
  // 規劃器會明確傳 dayNumber，非第 1 天不套用。
  const arrivalHotelIdx =
    (options?.dayNumber === undefined || options.dayNumber === 1) &&
    places.length >= 3 &&
    isAirportPlace(places[0])
      ? places.findIndex((p, i) => i > 0 && isHotelPlace(p))
      : -1

  // 建立固定槽位集合（第 0 站、末站回飯店／回機場、以及使用者鎖定的站點）；
  // 末站住宿不能被「更順順序」搬到中間，否則會建議先回飯店再出門玩
  const fixedSlots = new Set<number>([0])
  if (arrivalHotelIdx > 0) fixedSlots.add(arrivalHotelIdx)
  if (lockEndBase) fixedSlots.add(places.length - 1)
  options?.lockedIndices?.forEach((idx) => {
    if (idx >= 0 && idx < places.length) fixedSlots.add(idx)
  })

  const movableSlots: number[] = []
  for (let i = 0; i < places.length; i++) {
    if (!fixedSlots.has(i)) movableSlots.push(i)
  }

  // 若可重排的彈性站點 <= 1 個，無須調整
  if (movableSlots.length <= 1) {
    return {
      hasImprovement: false,
      optimizedPlaces: places,
      originalKm: originalEval.totalKm,
      optimizedKm: originalEval.totalKm,
      savedKm: 0,
      savedMinutes: 0,
      optimizedScore: originalEval.score,
      originalScore: originalEval.score,
      savedPercent: 0
    }
  }

  // 預先取得原始順序各站的停留時間、營業時間窗與目標餐別
  const dayNumber = options?.dayNumber || 1
  const baseStartMin = parseStartTimeMinutes(dayNumber, options?.flight, options?.startTime)
  const origTimeline = computeDayTimeline(
    places,
    dayNumber,
    mode,
    options?.flight,
    options?.stayOverrides,
    options?.startTime,
  )

  const stayByOrigIdx = places.map((p, idx) => {
    const ov = options?.stayOverrides?.[idx]
    if (typeof ov === 'number' && ov > 0) return ov
    if (isAirportPlace(p)) return idx === 0 ? 60 : 150
    return p.stayMinutes
  })
  const openWinByOrigIdx = places.map((p) => parseOpenHoursWindow(p.openHours))
  const mealLabelByOrigIdx = places.map((p, idx) => {
    const startStr = origTimeline[idx]?.arrivalTime
    const startMin = startStr
      ? Number(startStr.split(':')[0]) * 60 + Number(startStr.split(':')[1])
      : undefined
    return inferStopMealLabel(p, startMin, options?.mealOverrides?.[idx])
  })

  // 預先建立任兩站之間的直線距離與預估移動分鐘矩陣，加速搜尋
  const n = places.length
  const distMat: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  const minMat: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue
      distMat[i][j] = roadDistanceKm(places[i].lat, places[i].lng, places[j].lat, places[j].lng)
      minMat[i][j] = estimateTravelMinutes(places[i], places[j], mode).minutes
    }
  }

  // 評估一組站點原索引排列的綜合成本（總公里數 + 營業時間衝突罰分 + 餐別時段偏離罰分）
  const evaluateOrderCost = (orderIdx: number[]): { cost: number; dist: number } => {
    let dist = 0
    let penalty = 0
    let cursorMin = baseStartMin

    for (let pos = 0; pos < orderIdx.length; pos++) {
      const origIdx = orderIdx[pos]
      if (pos > 0) {
        const prevOrig = orderIdx[pos - 1]
        dist += distMat[prevOrig][origIdx]
        cursorMin += minMat[prevOrig][origIdx]
      }
      const arrMin = cursorMin
      const depMin = arrMin + stayByOrigIdx[origIdx]

      // 營業時間窗檢查
      const win = openWinByOrigIdx[origIdx]
      if (win) {
        if (arrMin < win.openMin) {
          penalty += 25 + (win.openMin - arrMin) * 0.15
        }
        if (depMin > win.closeMin) {
          penalty += 25 + (depMin - win.closeMin) * 0.15
        }
      }

      // 餐別時段檢查（保持早／午／晚餐在合理時段內）
      const mealLabel = mealLabelByOrigIdx[origIdx]
      if (mealLabel && MEAL_TIME_WINDOWS[mealLabel]) {
        const mw = MEAL_TIME_WINDOWS[mealLabel]
        if (arrMin < mw.minStart) {
          penalty += 60 + (mw.minStart - arrMin) * 0.5
        } else if (arrMin > mw.maxStart) {
          penalty += 60 + (arrMin - mw.maxStart) * 0.5
        }
      }

      cursorMin = depMin
    }

    return { cost: dist + penalty, dist }
  }

  // 抵達飯店是分界：原本在飯店前的站只能留在飯店前、飯店後的站只能留在飯店後。
  // 光鎖飯店槽位不夠——飯店排第 3 站時，晚餐仍可能被搬進飯店前的空槽。
  const crossesArrivalHotel = (origIdx: number, targetSlot: number): boolean =>
    arrivalHotelIdx > 0 &&
    (origIdx < arrivalHotelIdx) !== (targetSlot < arrivalHotelIdx)

  const origOrderIdx = Array.from({ length: n }, (_, i) => i)
  const origEvalCost = evaluateOrderCost(origOrderIdx)
  let bestOrderIdx = [...origOrderIdx]
  let bestCost = origEvalCost.cost
  let bestDist = origEvalCost.dist
  const acceptOrder = options?.acceptOrder
  let rejectedOrderIdx: number[] | null = null
  // 有 acceptOrder 時多留幾組次佳候選，最短那組被擋就往下找（只留比原順序短的）
  const TOP_KEEP = 20
  const topCandidates: Array<{ cost: number; dist: number; order: number[] }> = []
  const keepCandidate = (cost: number, dist: number, order: number[]) => {
    if (!acceptOrder || cost + 0.05 >= origEvalCost.cost) return
    let at = topCandidates.findIndex((c) => c.cost > cost)
    if (at < 0) at = topCandidates.length
    if (at >= TOP_KEEP) return
    topCandidates.splice(at, 0, { cost, dist, order: [...order] })
    if (topCandidates.length > TOP_KEEP) topCandidates.pop()
  }

  if (movableSlots.length <= 7) {
    // 精確回溯搜尋（固定槽位不動，僅重排彈性槽位）
    const used = new Array<boolean>(movableSlots.length).fill(false)
    const currentOrder = [...origOrderIdx]

    const dfs = (slotPos: number) => {
      if (slotPos === movableSlots.length) {
        const res = evaluateOrderCost(currentOrder)
        keepCandidate(res.cost, res.dist, currentOrder)
        if (res.cost + 0.05 < bestCost) {
          bestCost = res.cost
          bestDist = res.dist
          bestOrderIdx = [...currentOrder]
        }
        return
      }
      const targetSlot = movableSlots[slotPos]
      for (let i = 0; i < movableSlots.length; i++) {
        if (used[i]) continue
        if (crossesArrivalHotel(movableSlots[i], targetSlot)) continue
        used[i] = true
        currentOrder[targetSlot] = movableSlots[i]
        dfs(slotPos + 1)
        used[i] = false
      }
    }

    dfs(0)
    // 最短那組會多出衝突：依序找下一組可以的，都不行就維持原順序
    if (acceptOrder && bestOrderIdx.some((v, i) => v !== i) && !acceptOrder(bestOrderIdx.map((i) => places[i]))) {
      rejectedOrderIdx = bestOrderIdx
      const ok = topCandidates.find(
        (c) => c.order.some((v, i) => v !== bestOrderIdx[i]) && acceptOrder(c.order.map((i) => places[i])),
      )
      bestOrderIdx = ok ? ok.order : [...origOrderIdx]
      bestCost = ok ? ok.cost : origEvalCost.cost
      bestDist = ok ? ok.dist : origEvalCost.dist
    }
  } else {
    // 超過 7 個彈性站點時使用 2-opt 局部優化（僅交換彈性槽位）
    const working = [...origOrderIdx]
    let improved = true
    while (improved) {
      improved = false
      for (let a = 0; a < movableSlots.length - 1; a++) {
        for (let b = a + 1; b < movableSlots.length; b++) {
          const slotA = movableSlots[a]
          const slotB = movableSlots[b]
          // 不跨抵達飯店交換（飯店前／後各自優化）
          if (
            arrivalHotelIdx > 0 &&
            (slotA < arrivalHotelIdx) !== (slotB < arrivalHotelIdx)
          ) continue
          const cand = [...working]
          const tmp = cand[slotA]
          cand[slotA] = cand[slotB]
          cand[slotB] = tmp
          const res = evaluateOrderCost(cand)
          if (res.cost + 0.05 < bestCost) {
            if (acceptOrder && !acceptOrder(cand.map((i) => places[i]))) {
              if (!rejectedOrderIdx) rejectedOrderIdx = cand
              continue
            }
            bestCost = res.cost
            bestDist = res.dist
            bestOrderIdx = cand
            working.splice(0, working.length, ...cand)
            improved = true
          }
        }
      }
    }
  }

  const bestOrder = bestOrderIdx.map((i) => places[i])
  const optimizedEval = evaluateDayEfficiency(bestOrder)
  const originalKm = Number(origEvalCost.dist.toFixed(1))
  const optimizedKm = Number(bestDist.toFixed(1))
  const savedKm = Number(Math.max(0, originalKm - optimizedKm).toFixed(1))

  const calcTotalMinutes = (list: Place[]) => {
    let mins = 0
    for (let i = 0; i < list.length - 1; i++) {
      mins += estimateTravelMinutes(list[i], list[i + 1], mode).minutes
    }
    return mins
  }
  const savedMinutes = Math.max(0, calcTotalMinutes(places) - calcTotalMinutes(bestOrder))

  const savedPercent =
    originalKm > 0 ? Math.round((savedKm / originalKm) * 100) : 0
  // 評分與「更順走法省 X%」必須同一把尺：原本評分只看折返角度與總距離門檻，
  // 短程市區繞路可能拿 100 分、同時又被算出可省 14%，看起來自相矛盾。
  // 只要有實質可省路程，原本評分就以 100 − 省下百分比封頂（省 14% → 最高 86 分）。
  const originalScore =
    savedKm >= 0.5
      ? Math.min(originalEval.score, 100 - Math.max(1, savedPercent))
      : originalEval.score
  // 微小收益不跳建議：少走不到 1 公里、又省不到 5 分鐘，為了這點差距
  // 打開行程就跳「建議順序」只會吵（初次生成尤其不該跳）。
  const meaningfulSaving = savedKm >= 1 || savedMinutes >= 5
  const hasImprovement =
    meaningfulSaving &&
    ((savedKm >= 0.5 && savedPercent >= 2) ||
      optimizedEval.score >= originalScore + 5)
  // 更順走法的評分不可比原本還低，否則對照卡又自相矛盾
  const optimizedScore = Math.max(optimizedEval.score, originalScore)

  return {
    hasImprovement,
    optimizedPlaces: bestOrder,
    originalKm,
    optimizedKm,
    savedKm,
    savedMinutes,
    optimizedScore,
    originalScore,
    savedPercent,
    ...(rejectedOrderIdx ? { rejectedPlaces: rejectedOrderIdx.map((i) => places[i]) } : {})
  }
}

// 產生 Naver Map 網頁版點對點路線連結（韓國境內導航專用，座標順序為 經度,緯度）
export function buildNaverMapDirectionsUrl(
  from: Place,
  to: Place,
  mode: 'transit' | 'car' | 'taxi' = 'transit'
): string {
  // 計程車走一般道路，與開車同一種路線（與 Excel 匯出一致）
  const naverMode = mode === 'car' || mode === 'taxi' ? 'car' : 'transit'
  // 標籤優先當地語言名稱：中文名在 Naver 可能對不到點，座標才是定位依據
  const startLabel = encodeURIComponent(from.localName || from.name)
  const endLabel = encodeURIComponent(to.localName || to.name)
  return `https://map.naver.com/p/directions/${from.lng},${from.lat},${startLabel}/${to.lng},${to.lat},${endLabel}/-/${naverMode}`
}

// 判斷是否為全日型大型主題樂園（停留時間 >= 360 分鐘，應獨立安排一整天）
export function isFullDayAttraction(place: Place): boolean {
  return place.stayMinutes >= 360 || (place.tags || []).includes('全日行程')
}

// 用餐站：午餐錨定與抵達日先吃飯再逛都用這個判斷
export function isMealPlace(place: Place): boolean {
  const text = `${place.name} ${place.category} ${(place.tags || []).join(' ')}`
  return /餐廳|美食|小吃|食堂|市場|夜市|午餐|晚餐|早餐|咖啡/.test(text)
}

// 階梯／爬坡重的站：有阿公阿嬤同行時自動排要避開，硬排也要跳警告
export function isStairsHeavyPlace(place: Place): boolean {
  const text = `${place.name} ${place.summary || ''} ${(place.tags || []).join(' ')}`
  return /金刀比羅|785\s*階|石階|階梯|爬坡|登山步道|陡坡/.test(text)
}

/** 全日主題樂園（迪士尼／環球／樂天世界這類）：開園前到場排隊、待到閉園看夜間秀是正常排法 */
export function isThemeParkPlace(place: Place): boolean {
  return (
    ((/環球影城|迪士尼|USJ|主題樂園|樂園|海洋公園|太陽世界|Sun World/i.test(place.name) ||
      (place.tags || []).includes('主題樂園')) &&
      (place.stayMinutes || 0) >= 240) ||
    (place.stayMinutes || 0) >= 360
  )
}
/** 樂園開園前多久到場排隊不算「還沒開門就到」的衝突 */
export const PARK_QUEUE_EARLY_MIN = 60

/**
 * 這一站建議開門前幾分鐘到（排隊、領整理券）。這是「目標值」：
 * 產生器用它倒推出發時間。沒上稿的主題樂園沿用 30 分，跟產生器原本寫死的值一樣。
 */
export function arriveEarlyMinOf(place: Place): number {
  if (place.arriveEarlyMin != null) return Math.max(0, place.arriveEarlyMin)
  return isThemeParkPlace(place) ? PARK_QUEUE_EARLY_DEFAULT_MIN : 0
}

/** 沒上稿的主題樂園：開園前 30 分到入口排隊 */
export const PARK_QUEUE_EARLY_DEFAULT_MIN = 30

/**
 * 早到幾分鐘以內算刻意、不跳「尚未開門」。這是「容許值」，比目標值寬：
 * 產生器瞄準的是目標值，但車程是估的，抓太緊會因為估算誤差忽亮忽暗。
 * 沒上稿的樂園維持原本的 60 分。
 */
export function earlyArrivalGraceMin(place: Place): number {
  return Math.max(arriveEarlyMinOf(place), isThemeParkPlace(place) ? PARK_QUEUE_EARLY_MIN : 0)
}

// 樂園／水族館／展望台這類「一進去就半天」的站：抵達日不要落地就衝
export function isParkLikePlace(place: Place): boolean {
  const text = `${place.name} ${place.category} ${(place.tags || []).join(' ')}`
  return isFullDayAttraction(place) || /樂園|迪士尼|環球影城|水族館|展望台|SKY/i.test(text)
}

// 時間字串 "HH:MM" 與分鐘數互轉工具
function parseTimeToMinutes(timeStr: string | null | undefined, fallbackMinutes: number): number {
  // 有 fallbackMinutes 就代表「時間不能用的時候走預設」，所以連 undefined 也要吃得下。
  // 原本第一行就 .split()，表單填了班號但時間留「還沒決定」時整個規劃器會 500。
  const parts = typeof timeStr === 'string' ? timeStr.split(':') : []
  if (parts.length !== 2) return fallbackMinutes
  const h = Number(parts[0])
  const m = Number(parts[1])
  if (Number.isNaN(h) || Number.isNaN(m)) return fallbackMinutes
  return h * 60 + m
}

export function formatMinutesToTime(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440
  const h = Math.floor(normalized / 60)
  const m = normalized % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

// 依出發日期 YYYY-MM-DD 與第 N 天計算顯示用的「M月D日 X」與星期文字
export function formatTripDayDate(
  startDate: string | undefined,
  dayNumber: number
): { shortLabel: string; weekdayChar: string; month: number } | null {
  if (!startDate) return null
  const parts = startDate.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
  const date = new Date(parts[0], parts[1] - 1, parts[2])
  date.setDate(date.getDate() + Math.max(0, dayNumber - 1))
  const weekdays = ['日', '一', '二', '三', '四', '五', '六']
  const weekdayChar = weekdays[date.getDay()]
  return {
    shortLabel: `${date.getMonth() + 1}月${date.getDate()}日 (${weekdayChar})`,
    weekdayChar,
    month: date.getMonth() + 1
  }
}

/** 時間軸上一站的預估時刻（computeDayTimeline 回傳陣列的元素） */
export interface TimelineItem {
  arrivalTime: string
  departTime: string
  stayMinutes: number
  gapMinutesBefore: number
  /**
   * 未繞回午夜的原始分鐘（跨日會大於 1440）。
   * arrivalTime／departTime 是顯示字串，已對 1440 取模，
   * 反解析回分鐘會把「隔天 02:18」讀成「當天 02:18」，
   * 因此需要分鐘的下游（延誤引擎、當日提醒）一律讀這兩個欄位。
   */
  arrivalMin: number
  departMin: number
}

// 依據每日出發時間、各站停留時間（支援自訂覆寫）、各站指定開始時間與站間交通／空檔覆寫，即時計算每一站的預估抵達與離開時刻
/**
 * 當天沒自訂出發時間時從幾點開始排：
 * - Day 1 有班機：第一站是機場＝落地就到（機場站自己的停留就是通關）；
 *   第一站不是機場（手動排、匯入的行程）＝落地後先出關領行李才出發，
 *   不能讓第一站從落地那一分鐘就開始。
 * - 其餘 09:30。規劃器標題列的「幾點出發」也用這個，兩邊才會一致。
 */
export function defaultDayStartMin(dayNumber: number, flight?: FlightSchedule, firstPlace?: Place): number {
  // 要有落地時間才按落地算。只填班號、時間選「還沒決定」時不要假裝 13:30 落地，
  // 照一般的 09:30 出發比較誠實。
  if (dayNumber === 1 && flight?.arrivalTime) {
    const landing = parseTimeToMinutes(flight.arrivalTime, 13 * 60 + 30)
    return firstPlace && !isAirportPlace(firstPlace) ? landing + ARRIVAL_CLEARANCE_MINUTES : landing
  }
  return 9 * 60 + 30
}

export function computeDayTimeline(
  places: Place[],
  dayNumber: number,
  mode: 'transit' | 'car' | 'taxi',
  flight?: FlightSchedule,
  stayOverrides?: Record<number, number>,
  customStartTime?: string,
  stopStartOverrides?: Record<number, string>,
  segmentOverrides?: Record<number, SegmentOverride>,
  liveSegmentMinutes?: Record<number, number>
): TimelineItem[] {
  if (places.length === 0) return []

  // 若當日有自訂出發時間則優先採用；否則 Day 1 依班機落地時間（見 defaultDayStartMin）、其餘預設 09:30
  let cursorMin = customStartTime
    ? parseTimeToMinutes(customStartTime, 9 * 60 + 30)
    : defaultDayStartMin(dayNumber, flight, places[0])

  // 回程日只有「住宿 → 機場」且有回程航班：依起飛時間回推出發，
  // 不要固定 09:30 太早到機場、再自己跳「可以多玩」提示
  if (
    !customStartTime &&
    dayNumber > 1 &&
    places.length === 2 &&
    isHotelPlace(places[0]) &&
    isAirportPlace(places[1]) &&
    flight?.departureTime &&
    !stopStartOverrides?.[0] &&
    !stopStartOverrides?.[1]
  ) {
    const depMin = parseTimeToMinutes(flight.departureTime, -1)
    if (depMin > 0) {
      const travelMin = estimateTravelMinutes(places[0], places[1], mode).minutes
      const hotelStay = places[0].stayMinutes || 45
      cursorMin = Math.max(0, depMin - 150 - travelMin - hotelStay)
    }
  }

  let pendingBufferFromPrev = 0
  let lunchAnchored = false

  return places.map((place, idx) => {
    let gapMinutesBefore = pendingBufferFromPrev
    pendingBufferFromPrev = 0

    // 使用者明確指定開始時間（例如訂位 17:40）一律覆蓋自動推算，
    // 不管比推算早或晚；差額記為空檔（負值代表與前段重疊，顯示端自行夾取）。
    const explicitStart = stopStartOverrides?.[idx]
    if (explicitStart) {
      const explicitMin = parseTimeToMinutes(explicitStart, -1)
      if (explicitMin >= 0) {
        if (idx > 0) gapMinutesBefore += explicitMin - cursorMin
        cursorMin = explicitMin
      }
    }

    // 午餐錨定 11:30–13:00：餐廳若會在 10:00–11:30 之間開始，
    // 先空檔等到 11:30 再吃，不要 10 點多就吃午餐；使用者指定時間優先。
    // 市場這類景點不錨定（是去逛的），不然會白白空等到 11:30。
    const isLunchAnchorPlace =
      place.id.startsWith('meal-lunch-') ||
      (place.category === '知名餐廳' && (place.tags || []).includes('午餐'))
    if (
      !lunchAnchored &&
      idx > 0 &&
      !explicitStart &&
      isLunchAnchorPlace &&
      cursorMin >= 10 * 60 + 30 &&
      cursorMin < 11 * 60 + 30
    ) {
      gapMinutesBefore += 11 * 60 + 30 - cursorMin
      cursorMin = 11 * 60 + 30
      lunchAnchored = true
    } else if (isLunchAnchorPlace && cursorMin >= 11 * 60 + 30) {
      lunchAnchored = true
    }

    const arrivalMin = cursorMin
    const arrivalTime = formatMinutesToTime(cursorMin)
    const isReturnAirportStop =
      isAirportPlace(place) && idx > 0 && idx === places.length - 1
    let defaultStay = isAirportPlace(place)
      ? idx === 0
        ? 60
        : 150
      : place.stayMinutes

    // 返程機場站若已知回程起飛時間，結束時間封頂在起飛時刻，絕不超過班機起飛時間
    if (isReturnAirportStop && flight?.departureTime) {
      const flightDepMin = parseTimeToMinutes(flight.departureTime, -1)
      if (flightDepMin > cursorMin) {
        defaultStay = Math.min(defaultStay, flightDepMin - cursorMin)
      }
    }

    let stayMin =
      typeof stayOverrides?.[idx] === 'number' && stayOverrides[idx] >= 0
        ? stayOverrides[idx]
        : defaultStay

    // 返程機場站的停留覆寫也不能超過回程起飛時刻
    if (isReturnAirportStop && flight?.departureTime) {
      const flightDepMin = parseTimeToMinutes(flight.departureTime, -1)
      if (flightDepMin > cursorMin) {
        stayMin = Math.min(stayMin, flightDepMin - cursorMin)
      }
    }

    const departMin = cursorMin + stayMin
    const departTime = formatMinutesToTime(departMin)

    if (idx < places.length - 1) {
      const segOv = segmentOverrides?.[idx]
      let travelMin: number
      if (typeof segOv?.minutes === 'number' && segOv.minutes >= 0) {
        const dist = estimateTravelMinutes(place, places[idx + 1], segOv?.mode && segOv.mode !== 'walk' ? segOv.mode : 'transit').distanceKm
        travelMin = sanitizeSegmentMinutes(segOv.minutes, dist, segOv?.mode || mode).minutes
      } else if (typeof liveSegmentMinutes?.[idx] === 'number' && liveSegmentMinutes[idx] >= 0) {
        const dist = estimateTravelMinutes(place, places[idx + 1], mode).distanceKm
        travelMin = sanitizeSegmentMinutes(liveSegmentMinutes[idx], dist, mode).minutes
      } else {
        // 單段覆寫：自駕／計程車照道路估，步行另算（下方），其餘大眾運輸
        const segMode = segOv?.mode && segOv.mode !== 'walk' ? segOv.mode : 'transit'
        const baseSeg = estimateTravelMinutes(place, places[idx + 1], segOv?.mode ? segMode : mode)
        travelMin =
          segOv?.mode === 'walk'
            // baseSeg.distanceKm 已是路程（直線 × 1.35），不再另乘迂迴係數
            ? Math.max(3, Math.round((Math.max(0.2, baseSeg.distanceKm) / 4.2) * 60))
            : baseSeg.minutes
      }
      const extraBuffer =
        typeof segOv?.bufferMinutes === 'number' && segOv.bufferMinutes > 0
          ? segOv.bufferMinutes
          : 0
      pendingBufferFromPrev = extraBuffer
      cursorMin = departMin + travelMin + extraBuffer
    }

    return { arrivalTime, departTime, stayMinutes: stayMin, gapMinutesBefore, arrivalMin, departMin }
  })
}

// 行程某一天的實際日期字串（YYYY-MM-DD）：出發日 + (dayNumber - 1) 天。
// 用來判斷「這一天是不是目的地當地的今天」——即時路況只對今天有意義，
// 未來日期跳出「現在路況比較塞」只會製造假焦慮。
export function tripDayDateString(
  startDate: string | undefined,
  dayNumber: number
): string | null {
  if (!startDate) return null
  const parts = startDate.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
  const date = new Date(parts[0], parts[1] - 1, parts[2])
  date.setDate(date.getDate() + Math.max(0, dayNumber - 1))
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

// 分鐘數轉白話時長：45 →「45 分鐘」、90 →「1小時30分」、120 →「2小時」、150 →「2小時30分」
export function formatDurationZh(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes))
  if (m < 60) return `${m} 分鐘`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r === 0 ? `${h}小時` : `${h}小時${r}分`
}

// 緊湊版時長（時間軸連接線用）：45 →「45分」、122 →「2小時2分」，
// 超過一小時一律換算成小時，不讓使用者自己心算。
export function formatDurationShortZh(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes))
  return m < 60 ? `${m}分` : formatDurationZh(m)
}

// 約略時長（給「中間約 4 小時都在機場等」這種句子）：90 分鐘以上四捨五入到半小時，
// 不要寫出「4 小時 2 分鐘」這種假精確、又讓人要自己換算的數字。
export function formatApproxDurationZh(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes))
  if (m < 90) return formatDurationZh(m)
  return formatDurationZh(Math.round(m / 30) * 30)
}

// 站間時間帳：出發到到達之間每一分鐘都要交代。
// span = 到達 - 出發；gap = 移動以外的空檔（等下一站固定時間、自己留的緩衝）；
// overlap = 移動時間比可用時間還長（照排會晚到）。三者必居其一，顯示端不准留白。
export function segmentTimeAccounting(
  departMin: number,
  arriveMin: number,
  travelMinutes: number
): { spanMinutes: number; gapMinutes: number; overlapMinutes: number } {
  const spanMinutes = arriveMin - departMin
  return {
    spanMinutes,
    gapMinutes: Math.max(0, spanMinutes - travelMinutes),
    overlapMinutes: Math.max(0, travelMinutes - spanMinutes)
  }
}

export interface AirportWaitSummary {
  arriveMin: number
  flightMin: number
  /** 最晚要到機場的時間（起飛前 2.5 小時），例如 22:00 起飛 → 19:30 */
  deadlineMin: number
  totalWaitMinutes: number
  /** 比最晚到機場時間還早到的分鐘數（>0 代表有空檔、可以晚一點出發） */
  extraPlayMinutes: number
  excessive: boolean
  /** 剩不到 2 小時才算 risky；2–2.5 小時是 note 中性提醒 */
  risky: boolean
  level: 'ok' | 'note' | 'warn'
  text: string
  suggestionText: string | null
}

// 回程機場等待只講一次、講白話，並永遠明寫預設規則：
// 「22:00 起飛，最晚 19:30 要到機場（起飛前 2.5 小時）」。
// 早到就說比最晚時間早多久（晚出發建議絕不晚於最晚時間）；
// 晚到就明說太晚了。arriveMin 是「抵達機場」的分鐘數（末站開始）。
export function airportWaitSummary(
  arriveMin: number,
  departureTime?: string
): AirportWaitSummary | null {
  if (!departureTime) return null
  const flightMin = parseTimeToMinutes(departureTime, -1)
  if (flightMin < 0) return null
  const totalWaitMinutes = flightMin - arriveMin
  const deadlineMin = flightMin - AIRPORT_ARRIVAL_BUFFER_MINUTES
  const deadlineText = formatMinutesToTime(deadlineMin)
  const extraPlayMinutes = Math.max(0, deadlineMin - arriveMin)
  const excessive = totalWaitMinutes > 180 && extraPlayMinutes >= 30
  const level = airportBufferLevel(totalWaitMinutes)
  const risky = level === 'warn'
  // 建議多玩的時間往下取整到半小時，不誇大，且絕不建議晚於最晚到機場時間
  const suggestedExtra = Math.floor(extraPlayMinutes / 30) * 30
  const arriveText = formatMinutesToTime(arriveMin)
  // 只講一句白話：太早→可以多玩多久＋幾點前到就好；太晚→提早出發；剛好→不用改。
  // 不重複最晚時間、不並列兩個相近的時長讓人自己換算。
  const text = totalWaitMinutes <= 0
    ? `這樣趕不上：你 ${arriveText} 才到機場，已經超過 ${departureTime} 起飛時間，請提早出發。`
    : risky
      ? `這樣太晚了：你 ${arriveText} 才到機場，距離 ${departureTime} 起飛只剩 ${formatDurationZh(totalWaitMinutes)}，${deadlineText} 前就要到，請提早出發。`
      : level === 'note'
        ? `到機場時間比建議晚一點：${arriveText} 到，距離 ${departureTime} 起飛約 ${formatDurationZh(totalWaitMinutes)}。建議 ${deadlineText} 前到（起飛前 2.5 小時），路上別再耽擱就好。`
        : excessive
          ? `你 ${arriveText} 就到機場，太早了。可以多玩約 ${formatDurationZh(suggestedExtra)}，${deadlineText} 前到機場就好（${departureTime} 起飛）。`
          : extraPlayMinutes > 0
            ? `${arriveText} 到機場，時間剛好（${departureTime} 起飛，${deadlineText} 前到就好）。`
            : `${arriveText} 到機場，剛好是最晚時間，不要再晚（${departureTime} 起飛）。`
  return {
    arriveMin,
    flightMin,
    deadlineMin,
    totalWaitMinutes,
    extraPlayMinutes,
    excessive,
    risky,
    level,
    text,
    suggestionText: null
  }
}

// 即時檢核當日行程是否符合班機時間窗（直接採用 computeDayTimeline 唯一資料源，與時間軸 100% 同步）
export function evaluateDayFlightWindow(
  dayNumber: number,
  totalDays: number,
  places: Place[],
  mode: 'transit' | 'car' | 'taxi',
  flight?: FlightSchedule,
  stayOverrides?: Record<number, number>,
  customStartTime?: string,
  stopStartOverrides?: Record<number, string>,
  segmentOverrides?: Record<number, SegmentOverride>
): {
  active: boolean
  roleLabel: string
  timelineText: string
  status: 'ok' | 'note' | 'warn'
  message: string
} {
  if (!flight || (dayNumber !== 1 && dayNumber !== totalDays)) {
    return { active: false, roleLabel: '', timelineText: '', status: 'ok', message: '' }
  }

  const hasArrival = parseTimeToMinutes(flight.arrivalTime, -1) >= 0
  const hasDeparture = parseTimeToMinutes(flight.departureTime, -1) >= 0

  // 只有班號、時間留「還沒決定」時不要硬算落地／起飛檢核，否則會印出 undefined 或假時間
  if (dayNumber === 1 && totalDays === 1) {
    if (!hasArrival && !hasDeparture) {
      return { active: false, roleLabel: '', timelineText: '', status: 'ok', message: '' }
    }
  } else if (dayNumber === 1) {
    if (!hasArrival) {
      return { active: false, roleLabel: '', timelineText: '', status: 'ok', message: '' }
    }
  } else if (!hasDeparture) {
    return { active: false, roleLabel: '', timelineText: '', status: 'ok', message: '' }
  }

  const timeline = computeDayTimeline(
    places,
    dayNumber,
    mode,
    flight,
    stayOverrides,
    customStartTime,
    stopStartOverrides,
    segmentOverrides,
  )

  const firstPlace = places[0]
  const lastPlace = places[places.length - 1]
  const firstItem = timeline[0]
  const lastItem = timeline[timeline.length - 1]

  // 單日快閃（同一天入境又出境）：有落地也有起飛時，同時呈現離開機場與回程報到檢核
  if (dayNumber === 1 && totalDays === 1 && hasArrival && hasDeparture) {
    const leaveAirportText =
      firstItem && isAirportPlace(firstPlace)
        ? firstItem.departTime
        : formatMinutesToTime(parseTimeToMinutes(flight.arrivalTime, 9 * 60) + 60)
    const isEndAirport = lastPlace && places.length > 1 && isAirportPlace(lastPlace)
    const arriveAirportStr = lastItem
      ? isEndAirport
        ? lastItem.arrivalTime
        : lastItem.departTime
      : leaveAirportText
    const endStr = lastItem ? lastItem.departTime : leaveAirportText

    const arriveMin = parseTimeToMinutes(arriveAirportStr, 0)
    const summary = airportWaitSummary(arriveMin, flight.departureTime)
    const level = summary?.level || 'ok'

    // 頁首只留一行摘要；機場要等多久在時間軸最後一站講一次就好，不在這裡重複，
    // 也不再寫「時間充裕」這種會跟路況警告互相矛盾的保證。沒風險就不多話。
    return {
      active: true,
      roleLabel: `當日往返 · ${flight.arrivalTime} 落地 / ${flight.departureTime} 起飛`,
      timelineText: isEndAirport
        ? `${leaveAirportText} 離開機場 → ${arriveAirportStr} 回到機場`
        : `${leaveAirportText} 離開機場 → ${endStr} 結束本日行程`,
      status: level,
      message: summary && level !== 'ok' ? summary.text : ''
    }
  }

  if (dayNumber === 1 && hasArrival) {
    const leaveAirportText =
      firstItem && isAirportPlace(firstPlace)
        ? firstItem.departTime
        : formatMinutesToTime(parseTimeToMinutes(flight.arrivalTime, 13 * 60 + 30) + 60)
    const endStr = lastItem ? lastItem.departTime : leaveAirportText
    const endMin = parseTimeToMinutes(endStr, 0)
    const isTooLate = endMin > 22 * 60 + 30

    return {
      active: true,
      roleLabel: `去程班機 ${flight.arrivalTime} 落地`,
      timelineText: `預估 ${leaveAirportText} 離開機場 → ${endStr} 結束本日行程`,
      status: isTooLate ? 'warn' : 'ok',
      message: isTooLate
        ? '第一天落地後行程偏滿（預計超過 22:30），建議將最後 1 站移至隔天。'
        : ''
    }
  }

  // 最後一天（或單日只填回程時間）：回程班機檢核
  const departMin = parseTimeToMinutes(flight.departureTime, 16 * 60)
  const airportDeadlineMin = departMin - AIRPORT_ARRIVAL_BUFFER_MINUTES // 預設規則：起飛前 2.5 小時務必要到機場
  const isEndAirport = lastPlace && isAirportPlace(lastPlace)
  const arriveAirportStr = lastItem
    ? isEndAirport
      ? lastItem.arrivalTime
      : lastItem.departTime
    : '09:30'
  const arriveAirportMin = parseTimeToMinutes(arriveAirportStr, 9 * 60 + 30)
  const summary = airportWaitSummary(arriveAirportMin, flight.departureTime)
  const level = summary?.level || 'ok'

  // 同單日往返：頁首一行摘要，等待多久在最後一站講一次；沒風險不多話。
  return {
    active: true,
    roleLabel: `回程班機 ${flight.departureTime} 起飛`,
    timelineText: `${formatMinutesToTime(airportDeadlineMin)} 前到機場就好（${flight.departureTime} 起飛），目前預估 ${arriveAirportStr} 到`,
    status: level,
    message: summary && level !== 'ok' ? summary.text : ''
  }
}

// 將排程器狀態編碼成網址安全字串，免後端資料庫即可產生「唯讀分享短網址」
export function encodePlannerSharePayload(state: PlannerState): string {
  const compact = {
    t: state.title,
    c: state.cityId,
    // 自訂目的地必須一起編碼，否則分享／複製後會掉回 cityId 的釜山預設
    cd: state.customDestination?.trim() || undefined,
    th: state.handbookTheme || undefined,
    ss: state.handbookSeasonStyle || undefined,
    sd: state.startDate || undefined,
    m: state.transportMode,
    // 當地端的抵達／回程機場（多據點城市選了不同機場進出）跟著走，否則航班卡只剩「當地」
    f: state.flight
      ? [
          state.flight.arrivalTime,
          state.flight.departureTime,
          state.flight.outboundFlightNo || '',
          state.flight.returnFlightNo || '',
          ...(state.flight.outboundToCode || state.flight.outboundToName || state.flight.returnFromCode || state.flight.returnFromName
            ? [
                state.flight.outboundToCode || '',
                state.flight.outboundToName || '',
                state.flight.returnFromCode || '',
                state.flight.returnFromName || ''
              ]
            : [])
        ]
      : undefined,
    ht: state.hotel
      ? {
          i: state.hotel.id,
          n: state.hotel.name,
          la: state.hotel.lat,
          ln: state.hotel.lng,
          su: state.hotel.summary,
          sm: state.hotel.stayMinutes || undefined,
          // 查證過的最近車站要跟著走，否則建立流程編碼後住宿段只剩單端站名
          ns: state.hotel.nearestStation || undefined
        }
      : undefined,
    hn: state.hotelNote || undefined,
    ts: state.travelStyles?.length ? state.travelStyles : undefined,
    ii: state.interestIds?.length ? state.interestIds : undefined,
    mb: state.members || undefined,
    dr: state.dismissedRouteDays?.length ? state.dismissedRouteDays : undefined,
    tk: state.tripKind === 'local' ? 'local' : undefined,
    // 自動排的條件與種子：規劃器「換一組」用
    ag: state.autoGenerate || undefined,
    hs:
      state.hotels && state.hotels.length > 0
        ? state.hotels.map((h) => ({
            id: h.id,
            ci: h.checkInDay,
            co: h.checkOutDay,
            nt: h.note || undefined,
            p: {
              i: h.place.id,
              n: h.place.name,
              la: h.place.lat,
              ln: h.place.lng,
              su: h.place.summary,
              sm: h.place.stayMinutes || undefined,
              ns: h.place.nearestStation || undefined
            }
          }))
        : undefined,
    cr: state.carRental
      ? [
          state.carRental.company,
          state.carRental.pickupLocation,
          state.carRental.pickupTime,
          state.carRental.returnTime,
          state.carRental.note || ''
        ]
      : undefined,
    cp:
      state.customPlaces && state.customPlaces.length > 0
        ? state.customPlaces.map((p) => ({
            i: p.id,
            n: p.name,
            la: p.lat,
            ln: p.lng,
            ca: p.category,
            sm: p.stayMinutes,
            oh: p.openHours,
            su: p.summary,
            tg: p.tags && p.tags.length > 0 ? p.tags : undefined,
            tp: p.tips || undefined,
            bu: p.bookingUrl || undefined,
            // 當地語言名稱／地址、查證日、AI 未查證標記：非個人資料，跟著分享走
            ln2: p.localName || undefined,
            la2: p.localAddress || undefined,
            ca2: p.checkedAt || undefined,
            ai: p.aiUnverified ? 1 : undefined,
            // 機場站到市區常見交通時間（目的地資料）
            ct: p.cityTransferMinutes || undefined,
            cl: p.cityTransferLabel || undefined,
            // 查證過的最近車站（交通段上下車站顯示）
            ns: p.nearestStation || undefined
          }))
        : undefined,
    d: state.days.map((day) => ({
      n: day.dayNumber,
      t: day.title,
      p: day.placeIds,
      k: day.passIds && day.passIds.length > 0 ? day.passIds : undefined,
      sp:
        day.segmentPasses && Object.keys(day.segmentPasses).length > 0
          ? day.segmentPasses
          : undefined,
      st:
        day.stayOverrides && Object.keys(day.stayOverrides).length > 0
          ? day.stayOverrides
          : undefined,
      ml:
        day.meals && (day.meals.breakfast || day.meals.lunch || day.meals.dinner)
          ? [day.meals.breakfast || '', day.meals.lunch || '', day.meals.dinner || '']
          : undefined,
      // 建立流程走這條編碼進規劃器：開跑時間、餐別覆寫、指定開始、備註掉任何一個，
      // 線上時間軸就跟生成端算的不一樣（回程日 09:00 變 09:30、晚餐變下午茶）。
      // 個人票券（tickets／憑證連結）絕不進分享編碼，這裡只帶行程本身的欄位。
      sa: day.startTime || undefined,
      // 每日集合時間＋地點：[時間, 地點]
      mu:
        day.meetup && (day.meetup.time || day.meetup.place)
          ? [day.meetup.time || '', day.meetup.place || '']
          : undefined,
      mo:
        day.stopMealOverrides && Object.keys(day.stopMealOverrides).length > 0
          ? day.stopMealOverrides
          : undefined,
      so:
        day.stopStartOverrides && Object.keys(day.stopStartOverrides).length > 0
          ? day.stopStartOverrides
          : undefined,
      nt:
        day.stopNotes && Object.keys(day.stopNotes).length > 0
          ? day.stopNotes
          : undefined,
      sg:
        day.segmentOverrides && Object.keys(day.segmentOverrides).length > 0
          ? day.segmentOverrides
          : undefined,
      nm:
        day.stopNameOverrides && Object.keys(day.stopNameOverrides).length > 0
          ? day.stopNameOverrides
          : undefined,
      // 這天的主要移動方式（沒填跟整趟預設）；分享／複製不能掉，否則那天交通時間全變
      tm: day.transportMode || undefined
    }))
  }
  const json = JSON.stringify(compact)
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  bytes.forEach((b) => {
    binary += String.fromCharCode(b)
  })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodePlannerSharePayload(token: string, fallbackId: string): PlannerState | null {
  try {
    const padded = token.replace(/-/g, '+').replace(/_/g, '/')
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes))
    if (!parsed || !Array.isArray(parsed.d)) return null
    // 自訂目的地解析出的國家（例如紐西蘭），解析不到才退回內建城市的國家，
    // 避免分享連結解開後把紐西蘭的飯店／景點標成韓國或日本。
    const decodedCountry =
      resolveDestinationProfile(typeof parsed.cd === 'string' ? parsed.cd : undefined)
        ?.country ||
      (typeof parsed.cd === 'string' && parsed.cd.trim()
        ? parsed.cd.trim()
        : parsed.c === 'busan' || parsed.c === 'seoul' || parsed.c === 'jeju' ? '韓國' : '日本')
    return {
      id: fallbackId,
      title: String(parsed.t || '我的自由行行程'),
      cityId: parsed.c || 'busan',
      customDestination: typeof parsed.cd === 'string' ? parsed.cd : undefined,
      handbookTheme: parseTripTheme(parsed.th) || undefined,
      handbookSeasonStyle: parseSeasonStyle(parsed.ss),
      startDate: typeof parsed.sd === 'string' ? parsed.sd : undefined,
      transportMode: parsed.m === 'car' ? 'car' : parsed.m === 'taxi' ? 'taxi' : 'transit',
      flight:
        Array.isArray(parsed.f) && parsed.f.length >= 2
          ? {
              arrivalTime: String(parsed.f[0]),
              departureTime: String(parsed.f[1]),
              outboundFlightNo: parsed.f[2] ? String(parsed.f[2]) : undefined,
              returnFlightNo: parsed.f[3] ? String(parsed.f[3]) : undefined,
              ...(parsed.f[4] ? { outboundToCode: String(parsed.f[4]).slice(0, 8) } : {}),
              ...(parsed.f[5] ? { outboundToName: String(parsed.f[5]).slice(0, 40) } : {}),
              ...(parsed.f[6] ? { returnFromCode: String(parsed.f[6]).slice(0, 8) } : {}),
              ...(parsed.f[7] ? { returnFromName: String(parsed.f[7]).slice(0, 40) } : {})
            }
          : undefined,
      hotel:
        parsed.ht && typeof parsed.ht === 'object'
          ? {
              id: String(parsed.ht.i),
              name: String(parsed.ht.n),
              cityId: parsed.c || 'busan',
              cityName: '',
              country: decodedCountry,
              category: '住宿區域' as const,
              lat: Number(parsed.ht.la),
              lng: Number(parsed.ht.ln),
              // 停留時間跟著編碼走；舊連結沒帶就用佔位卡預設 30，不要變 45
              stayMinutes: Number(parsed.ht.sm) || 30,
              openHours: '入住 15:00／退房 11:00',
              summary: parsed.ht.su || '本趟行程下榻飯店。',
              estimatedCostTwd: 0,
              tags: ['住宿'],
              nearestStation:
                typeof parsed.ht.ns === 'string' && parsed.ht.ns.trim()
                  ? parsed.ht.ns.trim().slice(0, 80)
                  : undefined
            }
          : undefined,
      hotelNote: typeof parsed.hn === 'string' ? parsed.hn : undefined,
      travelStyles: Array.isArray(parsed.ts) ? parsed.ts.map(String) : undefined,
      interestIds: Array.isArray(parsed.ii) ? parsed.ii.map(String) : undefined,
      dismissedRouteDays: Array.isArray(parsed.dr) ? parsed.dr.map(String) : undefined,
      tripKind: parsed.tk === 'local' ? 'local' : undefined,
      autoGenerate:
        parsed.ag && typeof parsed.ag === 'object' && Number.isFinite(parsed.ag.seed) && parsed.ag.input && typeof parsed.ag.input === 'object'
          ? { seed: Number(parsed.ag.seed), input: parsed.ag.input, ...(typeof parsed.ag.sig === 'string' ? { sig: parsed.ag.sig } : {}) }
          : undefined,
      members: parsed.mb && typeof parsed.mb === 'object' ? parsed.mb : undefined,
      hotels: Array.isArray(parsed.hs)
        ? parsed.hs.map(
            (h: {
              id: string
              ci: number
              co: number
              nt?: string
              p: { i: string; n: string; la: number; ln: number; su?: string; sm?: number; ns?: string }
            }) => ({
              id: String(h.id),
              checkInDay: Number(h.ci) || 1,
              checkOutDay: Number(h.co) || 2,
              note: h.nt ? String(h.nt) : undefined,
              place: {
                id: String(h.p.i),
                name: String(h.p.n),
                cityId: parsed.c || 'busan',
                cityName: '',
                country: decodedCountry,
                category: '住宿區域' as const,
                lat: Number(h.p.la),
                lng: Number(h.p.ln),
                stayMinutes: Number(h.p.sm) || 30,
                openHours: '入住 15:00／退房 11:00',
                summary: h.p.su || '本趟行程下榻飯店。',
                estimatedCostTwd: 0,
                tags: ['住宿'],
                nearestStation:
                  typeof h.p.ns === 'string' && h.p.ns.trim() ? h.p.ns.trim().slice(0, 80) : undefined
              }
            })
          )
        : undefined,
      carRental:
        Array.isArray(parsed.cr) && parsed.cr.length >= 4
          ? {
              company: String(parsed.cr[0] || ''),
              pickupLocation: String(parsed.cr[1] || ''),
              pickupTime: String(parsed.cr[2] || '11:00'),
              returnTime: String(parsed.cr[3] || '14:00'),
              note: parsed.cr[4] ? String(parsed.cr[4]) : undefined
            }
          : undefined,
      customPlaces: Array.isArray(parsed.cp)
        ? parsed.cp.map(
            (cp: {
              i: string
              n: string
              la: number
              ln: number
              ca?: Place['category']
              sm?: number
              oh?: string
              su?: string
              tg?: string[]
              tp?: string
              bu?: string
              ln2?: string
              la2?: string
              ca2?: string
              ai?: number
              ct?: number
              cl?: string
              ns?: string
            }) => ({
              id: String(cp.i),
              name: String(cp.n),
              cityId: parsed.c || 'busan',
              cityName: '',
              country: decodedCountry,
              category: cp.ca || ('景點' as const),
              lat: Number(cp.la),
              lng: Number(cp.ln),
              stayMinutes: Number(cp.sm) || 90,
              openHours: cp.oh || '',
              summary: cp.su || '使用者自訂加入的必去口袋景點。',
              estimatedCostTwd: 500,
              tags: Array.isArray(cp.tg) && cp.tg.length ? cp.tg.map(String) : ['必去', '自訂'],
              tips: cp.tp ? String(cp.tp) : undefined,
              bookingUrl: cp.bu ? String(cp.bu) : undefined,
              localName: cp.ln2 ? String(cp.ln2) : undefined,
              localAddress: cp.la2 ? String(cp.la2) : undefined,
              checkedAt: cp.ca2 ? String(cp.ca2) : undefined,
              aiUnverified: cp.ai ? true : undefined,
              cityTransferMinutes: Number(cp.ct) > 0 ? Math.min(300, Number(cp.ct)) : undefined,
              cityTransferLabel: cp.cl ? String(cp.cl).slice(0, 40) : undefined,
              nearestStation:
                typeof cp.ns === 'string' && cp.ns.trim() ? cp.ns.trim().slice(0, 80) : undefined
            })
          )
        : [],
      days: parsed.d.map(
        (
          day: {
            n: number
            t: string
            p: string[]
            k?: string[]
            sp?: Record<number, string>
            st?: Record<number, number>
            ml?: [string, string, string]
            sa?: string
            mu?: [string, string]
            mo?: Record<number, StopMealTag>
            so?: Record<number, string>
            nt?: Record<number, string>
            sg?: Record<number, SegmentOverride>
            nm?: Record<number, string>
            tm?: string
          },
          idx: number
        ) => ({
          dayNumber: day.n || idx + 1,
          title: String(day.t || `第 ${idx + 1} 天`),
          startTime: typeof day.sa === 'string' && day.sa ? day.sa : undefined,
          meetup: Array.isArray(day.mu) ? sanitizeMeetup({ time: day.mu[0], place: day.mu[1] }) : undefined,
          placeIds: Array.isArray(day.p) ? day.p : [],
          passIds: Array.isArray(day.k) ? day.k : [],
          segmentPasses: day.sp && typeof day.sp === 'object' ? day.sp : {},
          segmentOverrides: day.sg && typeof day.sg === 'object' ? day.sg : undefined,
          stayOverrides: day.st && typeof day.st === 'object' ? day.st : {},
          stopStartOverrides: day.so && typeof day.so === 'object' ? day.so : undefined,
          stopNameOverrides: day.nm && typeof day.nm === 'object' ? day.nm : undefined,
          stopNotes: day.nt && typeof day.nt === 'object' ? day.nt : undefined,
          stopMealOverrides: day.mo && typeof day.mo === 'object' ? day.mo : undefined,
          transportMode:
            day.tm === 'car' || day.tm === 'taxi' || day.tm === 'transit' ? day.tm : undefined,
          meals:
            Array.isArray(day.ml) && day.ml.length === 3
              ? {
                  breakfast: String(day.ml[0] || ''),
                  lunch: String(day.ml[1] || ''),
                  dinner: String(day.ml[2] || '')
                }
              : {}
        })
      )
    }
  } catch {
    return null
  }
}
