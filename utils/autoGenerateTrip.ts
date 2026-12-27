import { getPlaceById, getPlacesByCity } from '~/data/places'
import { getRecommendedPlacesForDestination, satelliteGroupsForWishlist } from '~/data/recommendedPlaces'
import { findRouteTemplate, findRouteTemplateForDestination, type RouteTemplate } from '~/data/routeTemplates'
import {
  defaultTransportModeForCity,
  rankPlacesByInterestTags,
  recommendByFamily,
  type FamilyComposition
} from '~/utils/familyRecommender'
import { AIRPORT_ARRIVAL_BUFFER_MINUTES, calculateDistanceKm, computeDayTimeline, DAY_TRAVEL_WARNING_MINUTES, estimateTravelMinutes, inferStopMealLabel, isMealPlace, meanLatLng, isParkLikePlace, isStairsHeavyPlace, isThemeParkPlace, arriveEarlyMinOf, earlyArrivalGraceMin, suggestOptimizedDayOrder } from '~/utils/routeMath'
import { buildPlaceholderHotel } from '~/data/sampleHotels'
import { autoDayTitle } from '~/utils/autoDayTitle'
// 舊的匯入點（測試與其他檔案從這裡拿），實作搬到 utils/autoDayTitle.ts
export { dayHighlightLabel } from '~/utils/autoDayTitle'
import { resolveDestinationProfile } from '~/utils/destination'
import { isClosedOnWeekday, isKoreanMonthlyClosedStore, openHoursRanges, seasonalOpenHours } from '~/utils/openHours'
import { bestTimeOf, EVENING_FROM_MIN, eveningWaitStarts, MORNING_UNTIL_MIN } from '~/utils/timeSlot'
import type { CityId, FlightSchedule, Place, PlannerState, StopMealTag } from '~/types/travel'

// 依喜好自動排的目的地清單（首頁與建立彈窗共用，順序一致）
export const AUTO_TRIP_CITIES: Array<{
  id: CityId
  code: string
  label: string
  shortName: string
  hint: string
}> = [
  { id: 'busan', code: 'PUS', label: '韓國・釜山', shortName: '釜山', hint: '海景膠囊列車、山城與夜市' },
  { id: 'seoul', code: 'ICN', label: '韓國・首爾', shortName: '首爾', hint: '明洞聖水洞咖啡、選物與韓屋' },
  { id: 'kansai', code: 'KIX', label: '日本・京阪神', shortName: '京阪神', hint: '大阪難波、京都古蹟與神戶港' },
  { id: 'tokyo', code: 'NRT', label: '日本・東京', shortName: '東京', hint: '淺草晴空塔、澀谷新宿與迪士尼' },
  { id: 'okinawa', code: 'OKA', label: '日本・沖繩', shortName: '沖繩', hint: '美麗海水族館、美國村與自駕' },
  { id: 'shikoku', code: 'TAK', label: '日本・四國', shortName: '四國', hint: '高松庭園、烏龍麵與道後溫泉' },
  { id: 'jeju', code: 'CJU', label: '韓國・濟州島', shortName: '濟州島', hint: '城山日出峰、牛島與自駕環島' },
  { id: 'hokkaido', code: 'CTS', label: '日本・北海道', shortName: '北海道', hint: '札幌小樽、富良野美瑛與函館夜景' }
]

// 預設同行成員：2 位成人，長輩與小孩都是 0
export function defaultFamilyMembers(): FamilyComposition {
  return { adults: 2, seniors: 0, teens: 0, kids: 0, toddlers: 0 }
}

// 預設出發日為兩週後
export function defaultStartDate(): string {
  const d = new Date()
  d.setDate(d.getDate() + 14)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// 旅遊風格（可複選）：影響步調、每日站數與景點加權
export const TRAVEL_STYLES: Array<{ id: string; label: string; keywords: string[]; stopsDelta: number }> = [
  { id: 'slow', label: '慢旅放鬆', keywords: ['溫泉', '庭園', '公園', '海景', '咖啡', '散步'], stopsDelta: -1 },
  { id: 'food', label: '美食吃貨', keywords: ['美食', '市場', '餐廳', '小吃', '咖啡', '夜市'], stopsDelta: 0 },
  { id: 'shopping', label: '購物血拚', keywords: ['購物', '百貨', '商店街', '商圈', '免稅', 'outlet'], stopsDelta: 0 },
  { id: 'family', label: '親子同樂', keywords: ['親子', '樂園', '水族館', '動物'], stopsDelta: -1 },
  { id: 'seniors', label: '孝親長輩', keywords: ['長輩好走', '溫泉', '庭園', '平坦'], stopsDelta: -1 },
  { id: 'classic', label: '經典打卡', keywords: ['地標', '必訪', '經典', '塔', '城'], stopsDelta: 1 },
  { id: 'nature', label: '自然戶外', keywords: ['自然', '海景', '公園', '山', '湖', '戶外'], stopsDelta: 0 },
  { id: 'culture', label: '文化歷史', keywords: ['古蹟', '寺', '神社', '博物館', '歷史', '文化'], stopsDelta: 0 },
]

export { isTransitHubSight } from '~/utils/transitHub'
import { isTransitHubSight } from '~/utils/transitHub'
import { dayTripAreaAt, type DayTripArea } from '~/data/dayTripAreas'
import { MULTI_BASE_MIN_DAYS, multiBaseCityFor, planBases, regionIndexOfAirport, type HotelSwitchChoice } from '~/data/multiBaseCities'
import { midBaseAdviceFor, stayAdviceFor } from '~/utils/stayAdvice'
import { clampFirstNights, comboParts, defaultFirstNights, MULTI_CITY_MIN_DAYS } from '~/data/cityCombos'

/**
 * 建立表單與規劃器 STEP 1 的天數上限（兩邊必須一致，不要再各寫一次 14）。
 * 伺服器端另有自己的上限 MAX_DAYS_ALLOWED（server/utils/tripStore.ts，目前 21），
 * 前端比較嚴是刻意的；要放寬請兩邊一起看。
 */
export const TRIP_DAYS_MAX = 14

export interface AutoGenerateTripInput {
  cityId: CityId
  cityShortName: string
  // 其他國家自訂目的地名稱；有填時只建天數骨架，站點自己加
  customDestination?: string
  startDate: string
  days: number
  members: FamilyComposition
  interestIds: string[]
  travelStyleIds?: string[]
  wishlist?: Array<{ place: Place; isCustom: boolean }>
  aiPlaces?: Place[]
  hotel?: Place | null
  flight?: FlightSchedule
  /** 當地路線（一日遊、Pass 路線）：不帶航班、不放住宿與機場站 */
  tripKind?: 'local'
  /** 換一組的種子（見 GeneratePoolOptions.variantSeed） */
  variantSeed?: number
  /** 最近排過的站序（plannerDaysSignature）：同條件再排時盡量避開，不要連續兩次一樣 */
  avoidSignatures?: string[]
  /** 多據點城市（北海道、四國）住宿安排：auto 看進出機場（同一區住一個地方、不同區沿路換） */
  hotelSwitch?: HotelSwitchChoice
  /** 第二據點住幾晚（表單上自己選；沒給就用城市預設） */
  secondBaseNights?: number
  /** 住哪一個第二據點（regions 的索引；沒給就是第 1 個） */
  secondBaseRegion?: number
  /** 中途過夜的完整安排（可多段） */
  baseStays?: Array<{ region: number; nights: number }>
  /** 多城市（tokyo-kansai）：第一城住幾晚；沒給照兩邊能玩的量自動分 */
  firstCityNights?: number
}

/**
 * 依喜好自動排：不是複製範本，而是依同行成員（步調／每日站數）、
 * 選擇的玩法類型與目的地，挑景點、順路分天產出行程。
 * 首頁規劃列與建立彈窗共用同一套邏輯。
 */

// 生成收尾（內建與自訂城市共用同一套）：最順排序＋22:00 收尾＋營業時間衝突處理。
// 營業衝突先救站再刪站：太早到（夜市還沒開）挪到晚上、太晚離開先縮短停留，
// 不要一衝突就把樂園整站刪掉、留下一天只剩一餐。
export function finalizeGeneratedDay(
  inputPlaces: Place[],
  idx: number,
  mode: 'transit' | 'car' | 'taxi',
  flight?: FlightSchedule,
  airportId?: string | string[],
  hotelId?: string | string[],
  isLastDay = false,
  stayOverrides?: Record<number, number>,
  customStartTime?: string,
  /** 站序已照搭車分鐘排好（近郊日）：不再用公里數重排 */
  keepOrder = false,
  /** 當天月份（1–12）：營業時間有冬季／月份時段時照當月判斷 */
  month?: number
): { places: Place[]; stayOverrides?: Record<number, number>; startTime?: string } {
  let places = [...inputPlaces]
  // 第一站就早到（只排當地沒有住宿站，一出門就是景點）：晚點出門等開門，不要把它挪走或刪掉
  let shiftedStart: string | undefined
  // 停留覆寫以站點 id 追蹤，排序／刪站後再換回索引，避免覆寫套到別站
  const overrideById = new Map<string, number>()
  if (stayOverrides) {
    for (const [k, v] of Object.entries(stayOverrides)) {
      const p = inputPlaces[Number(k)]
      if (p && v > 0) overrideById.set(p.id, v)
    }
  }
  const indexOverrides = (list: Place[]) => {
    const out: Record<number, number> = {}
    list.forEach((p, i) => {
      const v = overrideById.get(p.id)
      if (v) out[i] = v
    })
    return Object.keys(out).length ? out : undefined
  }
  // 初次生成就排到最順：起終點放好後跑與「套用更順順序」相同的排序，
  // 打開行程不該先跳「可套用更順順序」
  if (!keepOrder && places.length >= 4) {
    const opt = suggestOptimizedDayOrder(places, mode, {
      dayNumber: idx + 1,
      flight,
      stayOverrides: indexOverrides(places),
      startTime: customStartTime
    })
    // 只套用有實質收益的更順順序；少走 0.5km 這種微調不值得把餐別時段弄亂
    if (opt.hasImprovement) places = opt.optimizedPlaces
  }
  const timelineOf = (list: Place[]) => {
    const tl = computeDayTimeline(list, idx + 1, mode as 'transit' | 'car', flight, indexOverrides(list), customStartTime)
    if (keepOrder) return tl
    // 夜景站下午就到：等到 16:30 再上山（顯示端 generatedMealOverrides 也指定同一個開始時間）
    const wait = eveningWaitStarts(list, tl.map((t) => (t ? toMin(t.arrivalTime) : null)))
    return Object.keys(wait).length
      ? computeDayTimeline(list, idx + 1, mode as 'transit' | 'car', flight, indexOverrides(list), customStartTime, wait)
      : tl
  }
  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number)
    return (h || 0) * 60 + (m || 0)
  }
  const conflictOf = (list: Place[]) => {
    const tl = timelineOf(list)
    for (let i = 0; i < list.length; i++) {
      // 分段營業（午餐／晚餐兩段）取最早開門與最晚關門，
      // 只看第一段會把晚餐時段的店誤判打烊刪掉（人形町今半 17:00 後被刪）
      // 冬季時段（北海道神宮冬季 16:00 關）照當天月份換掉，不然 16:12 才到也不算衝突
      const hours = seasonalOpenHours(list[i].openHours || '', month)
      const ranges = openHoursRanges(hours)
      if (!ranges.length || /24\s*小時/.test(hours)) continue
      const openMin = Math.min(...ranges.map(([open]) => open))
      const closeMin = Math.max(...ranges.map(([open, close]) => (close <= open ? close + 24 * 60 : close)))
      const arr = toMin(tl[i].arrivalTime)
      const depRaw = toMin(tl[i].departTime)
      const dep = depRaw < arr ? depRaw + 24 * 60 : depRaw
      // 當天最後一站早到（例如只賣晚餐的店 15:30 到、17:00 開）是留空檔等開門，
      // 顯示層晚餐指定 17:30 開始；不要當衝突把整天站點刪光。
      // 一般景點沒有顯示層等開門錨點（回程日 09:35 到 10:00 開的店），不豁免，照衝突救站／刪站
      const hotelIds = new Set(Array.isArray(hotelId) ? hotelId : hotelId ? [hotelId] : [])
      // 後面只剩夜景站也算最後一站（晚餐後再上山看夜景）
      const isLastNonBase = list.slice(i + 1).every((p) => airportIdSet.has(p.id) || hotelIds.has(p.id) || bestTimeOf(p) === 'evening')
        && (isThemeParkPlace(list[i])
          || (openMin >= 15 * 60 && (isMealPlace(list[i]) || bestTimeOf(list[i]) === 'evening')))
      // 主題樂園開園前到場排隊是刻意的（迪士尼 08:30 到、09:00 開），不算衝突
      const parkQueueEarly = openMin - arr <= earlyArrivalGraceMin(list[i])
      if (arr < openMin && !parkQueueEarly && !(isLastNonBase && openMin - arr <= 180)) {
        return { idx: i, kind: 'early' as const, openMin, closeMin, arr, dep }
      }
      if (dep > closeMin) return { idx: i, kind: 'late' as const, openMin, closeMin, arr, dep }
    }
    return null
  }
  const endMinOf = (list: Place[]) => {
    const tl = timelineOf(list)
    if (!tl.length) return 0
    // 回程機場站以「抵達機場」算收尾，停留是等飛機，不算行程超時
    const last = list[list.length - 1]
    const end = toMin(airportIdSet.has(last.id) ? tl[tl.length - 1].arrivalTime : tl[tl.length - 1].departTime)
    return end < toMin(tl[0].arrivalTime) ? end + 24 * 60 : end
  }
  // 一天的行程（第 1 天也是最後一天）：起飛減 2.5 小時若不晚於落地，代表時間對不上
  // （例如精靈預設 14:00 落地／14:00 起飛），不拿它當收尾上限，否則整天的站會被砍光
  const returnCap = isLastDay && flight?.departureTime ? toMin(flight.departureTime) - 150 : null
  const sameDayImpossible =
    returnCap !== null && idx === 0 && Boolean(flight?.arrivalTime) && returnCap <= toMin(flight!.arrivalTime)
  const endCap = returnCap !== null && !sameDayImpossible
    ? Math.min(22 * 60, returnCap)
    : 22 * 60
  const hotelIdSet = new Set(Array.isArray(hotelId) ? hotelId : hotelId ? [hotelId] : [])
  const airportIdSet = new Set(
    (Array.isArray(airportId) ? airportId : airportId ? [airportId] : [])
  )
  const isBase = (p: Place) => airportIdSet.has(p.id) || hotelIdSet.has(p.id)
  const arrivalsOf = (list: Place[]) => timelineOf(list).map((t) => toMin(t.arrivalTime))
  // 時段偏好（朝市早上、夜景天黑後）：近郊日照車程排序，不動
  const slotStops = keepOrder ? [] : places.filter((p) => !isBase(p) && bestTimeOf(p))
  for (const stop of slotStops) {
    const from = places.indexOf(stop)
    if (from < 0) continue
    const rest = places.filter((p) => p !== stop)
    let firstFree = 0
    while (firstFree < rest.length && isBase(rest[firstFree])) firstFree++
    let lastFree = rest.length
    while (lastFree > firstFree && isBase(rest[lastFree - 1])) lastFree--
    const withAt = (at: number) => [...rest.slice(0, at), stop, ...rest.slice(at)]
    if (bestTimeOf(stop) === 'morning') {
      places = withAt(firstFree)
      continue
    }
    // 夜景：先試晚餐後（當天最後），不行再試晚餐前；都不行就留在最後，下面再判斷要不要拿掉
    const lastMealIdx = rest.slice(firstFree, lastFree).map((p) => isMealPlace(p)).lastIndexOf(true)
    const candidates = [lastFree, ...(lastMealIdx >= 0 ? [firstFree + lastMealIdx] : [])]
    const ok = candidates.map(withAt).find((list) => {
      const arr = arrivalsOf(list)[list.indexOf(stop)]
      return arr >= EVENING_FROM_MIN && endMinOf(list) <= endCap && !conflictOf(list)
    })
    places = ok ?? withAt(lastFree)
  }
  // 營業衝突先救：太早到挪到當天最後（回程機場前）、太晚離開先縮短停留／往前挪
  const triedMove = new Set<string>()
  for (let guard = 0; guard < 10; guard++) {
    const conflict = conflictOf(places)
    if (!conflict) break
    const place = places[conflict.idx]
    if (isBase(place)) break
    if (conflict.kind === 'late' && conflict.closeMin - conflict.arr >= 90) {
      overrideById.set(place.id, conflict.closeMin - conflict.arr)
      continue
    }
    // 只早到一點（<=45 分）：前一站多留一下就好，不要把景點挪到當天最後
    // （晴空塔 09:57 到、10:00 開門被挪到最後，連帶晚餐被同餐別去重刪掉）
    if (conflict.kind === 'early' && conflict.idx === 0 && !isMealPlace(place) && conflict.openMin - conflict.arr <= 120 && !shiftedStart) {
      shiftedStart = `${String(Math.floor(conflict.openMin / 60)).padStart(2, '0')}:${String(conflict.openMin % 60).padStart(2, '0')}`
      customStartTime = shiftedStart
      continue
    }
    if (conflict.kind === 'early' && conflict.openMin - conflict.arr <= 45 && conflict.idx > 0) {
      const prev = places[conflict.idx - 1]
      const prevStay = overrideById.get(prev.id) ?? prev.stayMinutes ?? 60
      overrideById.set(prev.id, prevStay + (conflict.openMin - conflict.arr))
      continue
    }
    if (triedMove.has(place.id)) break
    triedMove.add(place.id)
    const [moved] = places.splice(conflict.idx, 1)
    if (conflict.kind === 'early') {
      const insertAt = places.length && airportIdSet.has(places[places.length - 1].id)
        ? places.length - 1
        : places.length
      places.splice(insertAt, 0, moved)
    } else {
      // 往前挪也要留在機場＋住宿之後，不要把景點挪到放行李之前
      let insertAt = 0
      while (insertAt < places.length && isBase(places[insertAt])) insertAt++
      places.splice(insertAt, 0, moved)
    }
  }
  while (places.length > 1 && (endMinOf(places) > endCap || conflictOf(places))) {
    const conflict = conflictOf(places)
    const conflictIdx = conflict ? conflict.idx : -1
    let dropIdx = -1
    const searchEnd = conflictIdx > 0 ? conflictIdx - 1 : places.length - 1
    if (conflictIdx < 0) {
      // 單純超時：先刪停留最短的小站，保住大景點（會安這種不該先被刪）
      let smallest = Infinity
      for (let i = searchEnd; i >= 0; i--) {
        const p = places[i]
        if (isBase(p) || p.category === '知名餐廳') continue
        if ((p.stayMinutes || 60) <= smallest) { smallest = p.stayMinutes || 60; dropIdx = i }
      }
    } else {
      for (let i = searchEnd; i >= 0; i--) {
        const p = places[i]
        if (isBase(p) || isMealPlace(p)) continue
        dropIdx = i
        break
      }
    }
    if (dropIdx < 0 && conflictIdx >= 0 && !isBase(places[conflictIdx])) {
      dropIdx = conflictIdx
    }
    if (dropIdx < 0) {
      // 只剩住宿／機場＋餐廳還超時（例如回程日午餐排到趕不上飛機）：
      // 餐廳也要刪，寧可不排也不要生成趕不上飛機的行程
      for (let i = places.length - 1; i >= 0; i--) {
        if (!isBase(places[i])) { dropIdx = i; break }
      }
      if (dropIdx < 0) break
    }
    places.splice(dropIdx, 1)
  }
  // 同餐別只留一家：兩家都排在午餐／晚餐時段就移除第二家。
  // 午餐窗不要拉到 17:00：16:00 的晚餐（後面接夜市）跟中午的午餐不是同餐別，
  // 拉太寬會把晚餐誤刪，整天只剩一餐。
  {
    const tl = timelineOf(places)
    const mealIdx = places.map((p, i) => (p.category === '知名餐廳' ? i : -1)).filter((i) => i >= 0)
    const lunchIdx = mealIdx.filter((i) => toMin(tl[i].arrivalTime) >= 10 * 60 && toMin(tl[i].arrivalTime) < 15 * 60)
    // 當天最後一站的餐廳是晚餐位（下午到、指定 17:30 開始），不要當第二頓午餐刪掉
    const lastNonBaseIdx = places.map((p, i) => (isBase(p) || bestTimeOf(p) === 'evening' ? -1 : i)).filter((i) => i >= 0).pop()
    if (lunchIdx.length > 1 && lunchIdx[1] !== lastNonBaseIdx) places.splice(lunchIdx[1], 1)
    const tl2 = timelineOf(places)
    const dinnerIdx = places
      .map((p, i) => (p.category === '知名餐廳' ? i : -1))
      .filter((i) => i >= 0 && toMin(tl2[i].arrivalTime) >= 17 * 60 && toMin(tl2[i].arrivalTime) < 21 * 60 + 30)
    if (dinnerIdx.length > 1) places.splice(dinnerIdx[1], 1)
  }
  // 排完還是錯時段（夜景天黑前、朝市過午）：從這天拿掉，交給補站排到別天
  // （移動日下午才到函館，朝市不要硬排下午）
  if (slotStops.length) {
    const arr = arrivalsOf(places)
    places = places.filter((p, i) => {
      const slot = slotStops.includes(p) ? bestTimeOf(p) : null
      if (slot === 'evening') return arr[i] >= EVENING_FROM_MIN
      if (slot === 'morning') return arr[i] <= MORNING_UNTIL_MIN
      return true
    })
  }
  return { places, stayOverrides: indexOverrides(places), ...(shiftedStart ? { startTime: shiftedStart } : {}) }
}

// 這站後面只剩住宿／機場（或晚餐後才去的夜景站）：是當天最後一餐的位子
const onlyEveningAfter = (places: Place[], i: number) =>
  places.slice(i + 1).every((q) => q.category === '交通樞紐' || q.category === '住宿區域' || bestTimeOf(q) === 'evening')

// 生成後把餐別寫死成覆寫：標籤跟實際時段一致，不靠店名猜。
// 晚餐太早到（14:30–17:00 之間、又是當天最後一站）就留空檔到 17:30 再吃，
// 不要 15:54 就吃「晚餐」還沒標籤；空檔在時間軸上看得見，是自由時間。
export function generatedMealOverrides(
  places: Place[],
  dayIdx: number,
  flight?: FlightSchedule,
  stayOverrides?: Record<number, number>,
  customStartTime?: string
): { stopMealOverrides?: Record<number, StopMealTag>; stopStartOverrides?: Record<number, string> } {
  const tl = computeDayTimeline(places, dayIdx + 1, 'transit', flight, stayOverrides, customStartTime)
  const meal: Record<number, StopMealTag> = {}
  const start: Record<number, string> = {}
  const toMin = (hhmm: string) => Number(hhmm.split(':')[0]) * 60 + Number(hhmm.split(':')[1] || 0)
  // 晚餐錨點看店家晚市開門：分段營業 18:00 才開晚市的店（花岡鰻魚），
  // 錨 17:30 會變成還沒開就到、發布檢查跳黃字；錨點取 17:30 與晚市開門較晚者
  const dinnerStartFor = (p: Place): string => {
    const ranges = openHoursRanges(p.openHours)
      .map(([open]) => open)
      .filter((open) => open > 15 * 60 && open <= 19 * 60 + 30)
    const startMin = Math.max(17 * 60 + 30, ...ranges)
    return `${String(Math.floor(startMin / 60)).padStart(2, '0')}:${String(startMin % 60).padStart(2, '0')}`
  }
  places.forEach((p, i) => {
    // 市場小吃類站被拿來當餐食備援時也要標餐別（午／晚餐時段才標，
    // 下午逛市場後面還有晚餐餐廳就不標，免得變成兩頓晚餐）
    const isMealStop =
      p.category === '知名餐廳' ||
      (p.category === '美食商圈' &&
        (p.tags || []).some((t) => /餐|食|吃|美食/.test(t)))
    if (!isMealStop || !tl[i]) return
    const arr = toMin(tl[i].arrivalTime)
    // 「住宿附近找吃的」晚餐卡：永遠是晚餐，太早到就 17:30 再吃
    if (p.id.startsWith('meal-dinner-')) {
      meal[i] = 'dinner'
      if (arr < 17 * 60 + 30) start[i] = '17:30'
      return
    }
    if (arr < 10 * 60 + 30) meal[i] = 'breakfast'
    else if (arr < 14 * 60 + 30) meal[i] = 'lunch'
    else if (arr >= 17 * 60 && arr < 21 * 60 + 30) meal[i] = 'dinner'
    else if (
      arr >= 14 * 60 + 30 &&
      arr < 17 * 60 &&
      ((p.tags || []).includes('晚餐') || p.category === '美食商圈')
    ) {
      // 下午有兩家餐廳時，第一家算午餐、第二家晚餐，不要兩家都標晚餐還同時間開始
      const hasLaterRestaurant = places.slice(i + 1).some((q) => q.category === '知名餐廳')
      const hasLunch = Object.values(meal).includes('lunch')
      if (hasLaterRestaurant && !hasLunch && arr < 15 * 60 && p.category === '知名餐廳') {
        meal[i] = 'lunch'
      } else if (hasLaterRestaurant && arr < 16 * 60 + 30 && p.category === '知名餐廳') {
        // 15:00 後才到、後面還有一頓晚餐：是下午茶，不要標成 17 點才吃的「午餐」
        meal[i] = 'tea'
      } else if (!hasLaterRestaurant || arr >= 16 * 60 + 30) {
        // 下午就被排到的晚餐：標晚餐並留空檔到 17:00 再吃（後面接夜市也順），
        // 不要 15:43 就吃晚餐還沒標籤；是當天最後一站則 17:30 再吃
        const isLastStop = onlyEveningAfter(places, i)
        meal[i] = 'dinner'
        if (isLastStop) start[i] = dinnerStartFor(p)
        else if (arr < 16 * 60 + 30) start[i] = '17:00'
      }
    }
  })
  // 同餐別只標一家：市場逛街＋餐廳吃飯同天時，餐別給餐廳，市場不重複標
  const labelOwner = new Map<string, number>()
  places.forEach((p, i) => {
    const label = meal[i]
    if (!label) return
    const prev = labelOwner.get(label)
    if (prev == null) {
      labelOwner.set(label, i)
    } else if (places[prev].category !== '知名餐廳' && p.category === '知名餐廳') {
      meal[prev] = 'none'
      delete start[prev]
      labelOwner.set(label, i)
    } else if (p.category !== '知名餐廳') {
      meal[i] = 'none'
      delete start[i]
    } else if (
      label === 'lunch' &&
      onlyEveningAfter(places, i)
    ) {
      // 下午就到的第二家餐廳是晚餐位：標晚餐、17:30 再吃，不要跟午餐同標籤
      meal[i] = 'dinner'
      start[i] = dinnerStartFor(p)
    }
  })
  // 市場上午／下午逛街不是早餐／下午茶：當天已有餐廳正餐時不標，
  // 免得顯示成「市場早餐＋餐廳午餐」兩頓
  const hasRestaurantMeal = places.some(
    (p, i) => p.category === '知名餐廳' && meal[i] && meal[i] !== 'none'
  )
  if (hasRestaurantMeal) {
    places.forEach((p, i) => {
      if (p.category === '美食商圈' && (meal[i] === 'breakfast' || meal[i] === 'tea')) {
        meal[i] = 'none'
      }
    })
  }
  // 夜景站下午就到：16:30 再上山，跟收尾判斷時段用同一套
  {
    const tl2 = computeDayTimeline(places, dayIdx + 1, 'transit', flight, stayOverrides, customStartTime, start)
    Object.assign(start, eveningWaitStarts(places, tl2.map((t) => (t ? toMin(t.arrivalTime) : null))))
  }
  return {
    ...(Object.keys(meal).length ? { stopMealOverrides: meal } : {}),
    ...(Object.keys(start).length ? { stopStartOverrides: start } : {})
  }
}

// ============================================================
// 單一生成管線：景點來源不同（內建資料庫人工池／自訂 AI 池），
// 拿到「景點池＋餐廳池＋機場＋住宿」之後全部走同一條流程：
// 分區聚攏分天 → 餐食保證 → finalizeGeneratedDay 收尾 →
// 品質驗收回填／減站。新增城市只要備池子，不用再寫生成規則。
// 時間軸與警告判定與規劃器共用 computeDayTimeline 與
// DAY_TRAVEL_WARNING_MINUTES，生成算一套、顯示不重判另一套。
// ============================================================

export interface GeneratePoolOptions {
  /** 景點池，依優先序排列（口袋名單／喜好排名在前） */
  sights: Place[]
  restaurants: Place[]
  airportPlace: Place | null
  /** 不同點進出（首爾進、釜山出）：回程機場，未給＝與抵達同一個；null＝回程機場沒有站點資料，不放機場站 */
  departureAirportPlace?: Place | null
  hotelPlace: Place | null
  /** 多據點：每天早上出發的住宿（四國高松＋松山換住宿）；未給＝全程同一間 */
  hotelByDay?: Array<Place | null>
  /** 跨城市：每天排哪個城市的池子（換城市日＝目的地城市）；未給＝不限制 */
  cityByDay?: Array<string | undefined>
  daysCount: number
  flight?: FlightSchedule
  mode: 'transit' | 'car' | 'taxi'
  members: FamilyComposition
  travelStyleIds?: string[]
  /** 完整天景點上限（步調） */
  maxSightsPerDay?: number
  wishlistIds?: Set<string>
  /** 沒有機場站時，機場到市區的門到門分鐘（目的地資料）；未給＝30 分 */
  airportToCityMinutes?: number
  /** 只排當地（一日遊、多天當地路線）：沒有抵達日、回程日，每天都當完整天排 */
  localRoute?: boolean
  /** 出發日期 YYYY-MM-DD，生成避開當天公休的站；未給＝不避 */
  startDate?: string
  /** 沒有機場站時，抵達緩衝拆分說明（寫進住宿卡備註） */
  arrivalBufferNote?: string
  /** 換一組：非 0 時在「差不多好」的選擇之間用這個種子挑；0／未給＝固定挑最好的（舊行為） */
  variantSeed?: number
  /** 路線範本（data/routeTemplates）：先套站序分天，再走餐食／收尾微調；未給＝從零生成 */
  routeTemplate?: RouteTemplate | null
}

/** 可重現的亂數（mulberry32）：同一個種子每次都排出同一組，QA 回報第幾組能重現 */
export function createVariantRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 新的一組種子（1 ~ 2^31），0 保留給「固定挑最好的」 */
export function newVariantSeed(): number {
  return 1 + Math.floor(Math.random() * 0x7ffffffe)
}

export interface GeneratedDaysResult {
  perDay: Place[][]
  dayStartTimes: Array<string | undefined>
  dayStayOverrides: Array<Record<number, number> | undefined>
  parkDayIdx: Set<number>
  chosenParks: Place[]
  /** 近郊一日遊日（必去口袋的遠郊景點獨佔一天，例如東京去富士山／江之島） */
  dayTripDayIdx: Set<number>
  /** 必去口袋沒排進去的提醒（哪個、為什麼），不能默默消失 */
  generationNotes: string[]
  /** 餐廳池真的補不上的餐別誠實標示（依天索引，寫進當天備註） */
  mealShortfallNotes: Array<string | undefined>
  /** 生成時新造的站（餐廳用完時的「住宿附近找吃的」晚餐卡），要放進 customPlaces */
  extraPlaces: Place[]
}

const IMMIGRATION_MIN = 60
const LUGGAGE_DROP_MIN = 30
const MORNING_PREP_MIN = 15
export const DAY_TRIP_NOTE = '近郊一日遊：早上出發、傍晚回市區吃晚餐，交通時間是參考值，出發前查一下班次'

/** 兩個名字是不是同一個地方（去掉括號後互相包含，或開頭 3 字相同）：
 *  「築地場外市場」＝「築地場外市場與銀座百貨街」，「橋村炸雞（弘大店）」≠「弘大商圈」 */
export function samePlaceName(a: string, b: string): boolean {
  const clean = (x: string) => x.replace(/[（(].*?[）)]/g, '').trim()
  const ca = clean(a)
  const cb = clean(b)
  if (!ca || !cb) return false
  if (ca.includes(cb) || cb.includes(ca)) return true
  let common = 0
  while (common < Math.min(ca.length, cb.length) && ca[common] === cb[common]) common++
  return common >= 3
}

export function generateDaysFromPool(opts: GeneratePoolOptions): GeneratedDaysResult {
  const { daysCount, flight, mode, members } = opts
  // 只排當地：第一天不是「下午才落地」、最後一天也不是「要趕去機場」，每天都是完整天
  const local = Boolean(opts.localRoute)
  const edgeDays = daysCount > 1 && !local
  const isArrivalDay = (idx: number) => idx === 0 && !local
  const isReturnDay = (idx: number) => idx === daysCount - 1 && edgeDays
  const airportPlace = opts.airportPlace
  const departureAirportPlace = opts.departureAirportPlace === undefined ? airportPlace : opts.departureAirportPlace
  const hotelPlace = opts.hotelPlace
  // 多據點：hotelForDay 是當天早上出發的住宿，nightHotelForDay 是當晚住的
  // （換住宿日兩者不同，當天最後一站是新住宿，移動段就是換城市那段路）
  const hotelForDay = (idx: number) => opts.hotelByDay?.[idx] ?? hotelPlace
  const nightHotelForDay = (idx: number) =>
    idx + 1 < daysCount ? hotelForDay(idx + 1) : hotelForDay(idx)
  /** 多城市的換城市日：半天在新幹線／KTX 上，不排樂園、近郊一日遊，也不算完整天
   *  （北海道札幌→函館維持原本排法，不套用） */
  const isMoveDayIdx = (idx: number) =>
    !!opts.cityByDay && nightHotelForDay(idx)?.id !== hotelForDay(idx)?.id
  /**
   * 這天早上從舊住宿出發、晚上住新住宿。跟 isMoveDayIdx 的差別是不限跨城市：
   * 同一個城市內換據點（札幌→函館、大阪→京都）也算。
   *
   * 樂園與近郊一日遊不能排在這種天：一個 300 分鐘的樂園加上搬家塞不下，
   * 後面「排太長就減站」會把樂園刪掉，而那天已經被登記成樂園日，聚落迴圈與
   * 補救迴圈都跳過它，結果整天只剩住宿和一頓晚餐。
   * 實測 5 天京阪神、京都住 1 晚：放在第 2 晚時那天 0 站，放第 3 晚時 5 站。
   */
  const isBaseSwitchDay = (idx: number) => nightHotelForDay(idx)?.id !== hotelForDay(idx)?.id
  const allHotels = [...new Set([hotelPlace, ...(opts.hotelByDay || [])].filter(Boolean))] as Place[]
  /**
   * 多據點：整天型的大景點要排在離它最近的那個住宿的日子。
   *
   * 沒有這條會出現「住京都那天整天在大阪玩環球影城」——那一晚的飯店等於白換。
   * 實測京阪神 6 天的 8 種過夜組合，5 組把 USJ 排在早上從京都或神戶出發的那天。
   *
   * 只擋會吃掉一整天的站（樂園、近郊區）。一般景點不擋：大阪⇄京都 30 分鐘，
   * 住京都那天去大阪看個城是合理的，擋掉反而讓池子更窄。
   */
  /**
   * 住 A 的那天不要跑去 B 的地盤。
   *
   * 擋的是「這個站離當天的住宿，比離另一個據點遠很多」。不是比絕對距離——
   * 近郊一日遊（札幌去富良野 110km）離自己的據點最近，差值 0，不受影響。
   *
   * 75 公里是量出來的，不是估的。各城跨據點的差值：
   *   關西   最遠 61km（京都↔神戶）——住京都去神戶吃飯很正常，要放行
   *   四國   住高知去松山 78km、高松↔松山 130km
   *   北海道 函館↔札幌 153km
   * 61 和 78 之間是一道乾淨的縫，界線放在中間。
   *
   * 換宿日早上在 A、晚上在 B，兩邊的地盤都算數。
   */
  const BASE_TERRITORY_SLACK_KM = 75
  /**
   * 第二條：單純離睡覺的地方太遠也不排。
   *
   * 只有「有更近的據點」擋不住一種情況——那個區根本沒有據點。
   * 四國高松進高知出時松山不是據點，對松山城來說最近的據點就是高知（78km），
   * 差值 0，第一條放行，結果排出「住高知、整天在松山」。
   *
   * 70 公里：京都↔神戶 61km 要過，高知→松山 78km 要擋。
   * 近郊區裡的站不受這條限制——那本來就是整天專程去再回來的（札幌去富良野 110km）。
   */
  const BASE_FAR_KM = 70
  const inBaseTerritory = (p: Place, idx: number): boolean => {
    if (allHotels.length < 2) return true
    let nearest = Infinity
    for (const h of allHotels) {
      const km = calculateDistanceKm(h.lat, h.lng, p.lat, p.lng)
      if (km < nearest) nearest = km
    }
    const isExcursion = dayTripAreaAt(p.lat, p.lng) != null
    for (const h of [hotelForDay(idx), nightHotelForDay(idx)]) {
      if (!h) continue
      const mine = calculateDistanceKm(h.lat, h.lng, p.lat, p.lng)
      if (mine - nearest > BASE_TERRITORY_SLACK_KM) continue
      if (!isExcursion && mine > BASE_FAR_KM) continue
      return true
    }
    return false
  }

  const baseAlignedOnDay = (p: Place, idx: number): boolean => {
    if (allHotels.length < 2) return true
    let want = allHotels[0]
    let bestKm = Infinity
    for (const h of allHotels) {
      const km = calculateDistanceKm(h.lat, h.lng, p.lat, p.lng)
      if (km < bestKm) {
        bestKm = km
        want = h
      }
    }
    return hotelForDay(idx)?.id === want.id
  }
  const wishlistIds = opts.wishlistIds || new Set<string>()
  const weekdayChars = ['日', '一', '二', '三', '四', '五', '六']
  const weekdayOfDay = (idx: number): string | null => {
    if (!opts.startDate) return null
    const d = new Date(`${opts.startDate}T00:00:00`)
    if (Number.isNaN(d.getTime())) return null
    d.setDate(d.getDate() + idx)
    return weekdayChars[d.getDay()]
  }
  const monthOfDay = (idx: number): number | null => {
    if (!opts.startDate) return null
    const d = new Date(`${opts.startDate}T00:00:00`)
    if (Number.isNaN(d.getTime())) return null
    d.setDate(d.getDate() + idx)
    return d.getMonth() + 1
  }
  // 多城市：站屬於哪一城。搜尋框加的點 cityId 是組合代號（tokyo-kansai），看離哪城住宿近
  const tripCities = [...new Set((opts.cityByDay || []).filter((c): c is string => Boolean(c)))]
  const placeCityCache = new Map<string, string>()
  const cityOfPlace = (p: Place): string => {
    if (tripCities.includes(p.cityId)) return p.cityId
    const cached = placeCityCache.get(p.id)
    if (cached) return cached
    let best: string = p.cityId
    let bestKm = Infinity
    for (const city of tripCities) {
      const hotel = nightHotelForDay(opts.cityByDay!.indexOf(city))
      if (!hotel) continue
      const km = calculateDistanceKm(p.lat, p.lng, hotel.lat, hotel.lng)
      if (km < bestKm) { bestKm = km; best = city }
    }
    placeCityCache.set(p.id, best)
    return best
  }
  const allowedOnDay = (p: Place, idx: number) => {
    // 近郊區獨佔：口袋站也一樣，不然指定的市區站會被塞進奈良日
    if (!areaAllowed(p, idx)) return false
    // 多城市：口袋站也只排在它那城的日子（環球影城不會排到東京那幾天）
    if (opts.cityByDay?.[idx] && cityOfPlace(p) !== opts.cityByDay[idx]) return false
    if (wishlistIds.has(p.id)) return true
    // 多據點：住函館那天不要排到札幌的店（單程 250km，一整天都在車上）
    if (!inBaseTerritory(p, idx)) return false
    // 季節限定站（琉璃光院只開春夏秋特別拝観）：閉院月份不自動排入
    if (p.openMonths?.length) {
      const m = monthOfDay(idx)
      if (m != null && !p.openMonths.includes(m)) return false
    }
    // 當天公休的站不自動排入（韓國超市每月公休不套每週判定）
    if (!isKoreanMonthlyClosedStore(p.name) && isClosedOnWeekday(p.openHours, weekdayOfDay(idx))) return false
    return true
  }
  // 池子座標衛生：AI 偶爾給兩站同一組座標（或沒給座標），排進去就會出現
  // 0 分 0km 段＋「尚未取得真實座標」橫幅，生成自己生出警告。進管線前先過濾
  // 無效座標，並把與已保留站（或機場／住宿）座標幾乎重疊的後到站丟掉；
  // 口袋名單是使用者指定要去的，保留並讓重疊的非口袋站讓路。
  const hasValidCoord = (p: Place) =>
    Number.isFinite(p.lat) && Number.isFinite(p.lng) &&
    Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 &&
    !(p.lat === 0 && p.lng === 0)
  // 座標幾乎重疊（30 公尺內）當成同一個地方只留一個。餐廳跟已排的景點／住宿比時還要名字也像：
  // 同一棟樓、同一條街上的店（橋村炸雞離弘大商圈 20 公尺）是不同地方，不能刪
  const sanitizePool = (pool: Place[], taken: Place[], takenNeedsSameName = false): Place[] => {
    const kept: Place[] = []
    const overlaps = (p: Place, list: Place[], needSameName = false) =>
      list.some(
        (q) =>
          q.id !== p.id &&
          calculateDistanceKm(p.lat, p.lng, q.lat, q.lng) < 0.03 &&
          (!needSameName || samePlaceName(p.name, q.name))
      )
    for (const p of pool) {
      if (!hasValidCoord(p)) continue
      if (kept.some((q) => q.id === p.id)) continue
      if (overlaps(p, taken, takenNeedsSameName) && !wishlistIds.has(p.id)) continue
      if (overlaps(p, kept)) {
        if (!wishlistIds.has(p.id)) continue
        // 口袋站座標與先保留的非口袋站重疊：換掉先保留的那站
        for (let i = kept.length - 1; i >= 0; i--) {
          if (calculateDistanceKm(p.lat, p.lng, kept[i].lat, kept[i].lng) < 0.03 && !wishlistIds.has(kept[i].id)) {
            kept.splice(i, 1)
          }
        }
        if (overlaps(p, kept)) continue
      }
      kept.push(p)
    }
    return kept
  }
  const basePlaces = [airportPlace, departureAirportPlace, ...allHotels].filter((p): p is Place => Boolean(p))
  const sights = sanitizePool(opts.sights, basePlaces)
  const restaurants = sanitizePool(opts.restaurants, [...basePlaces, ...sights], true)
  const timelineMode = mode === 'transit' ? 'transit' : 'car'
  const toMin = (hhmm?: string, fallback = 14 * 60) => {
    if (!hhmm) return fallback
    const [h, m] = hhmm.split(':').map(Number)
    return (h || 0) * 60 + (m || 0)
  }
  const arrMin = toMin(flight?.arrivalTime)
  const depMin = toMin(flight?.departureTime)
  const airportDeadline = depMin - AIRPORT_ARRIVAL_BUFFER_MINUTES // 起飛前 2.5 小時到機場
  const airportTarget = airportDeadline - 30 // 生成目標再提早半小時，不壓線
  // 換一組：只在「差不多好」的選擇之間換，品質不掉；沒給種子就固定挑最好的
  const rng = opts.variantSeed ? createVariantRng(opts.variantSeed) : null
  const wishCount = (set: Place[]) => set.filter((p) => wishlistIds.has(p.id)).length
  // 抵達日、回程日照優先序挑站：換一組時在相近名次之間輕微洗牌（最多往前後挪幾名，不會跳到排很後面的站）；
  // 許願池的站不動，固定排在前面
  const variantOrder = (list: Place[]): Place[] => {
    if (!rng) return [...list]
    return list
      .map((p, i) => ({ p, key: wishlistIds.has(p.id) ? i - 1000 : i + rng() * 4 }))
      .sort((a, b) => a.key - b.key)
      .map((x) => x.p)
  }
  const pickNearBestCluster = (
    clusters: Array<{ set: Place[]; score: number }>,
    best: { set: Place[]; score: number }
  ) => {
    if (!rng) return best
    const margin = Math.max(5, Math.abs(best.score) * 0.15)
    const seen = new Set<string>()
    const near = clusters.filter((c) => {
      if (c.score < best.score - margin || wishCount(c.set) < wishCount(best.set)) return false
      const key = c.set.map((p) => p.id).sort().join(',')
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    return near.length ? near[Math.floor(rng() * near.length)] : best
  }
  // 同一次生成裡同一對地點會被問上千次（分群、排序、補站都在算），記起來
  const travelMemo = new Map<string, number>()
  const travel = (a: Place, b: Place) => {
    const key = `${a.id}|${a.lat}|${a.lng}>${b.id}|${b.lat}|${b.lng}`
    let m = travelMemo.get(key)
    if (m === undefined) {
      m = estimateTravelMinutes(a, b, mode).minutes
      travelMemo.set(key, m)
    }
    return m
  }
  const distKm = (a: Place, b: Place) => calculateDistanceKm(a.lat, a.lng, b.lat, b.lng)
  const travelFromHotel = (p: Place, idx = 0) => {
    const base = hotelForDay(idx)
    return base ? Math.min(120, travel(base, p)) : 20
  }
  // 全天移動上限（含回住宿）：計程車／自駕嚴一點，大眾運輸含等車轉乘放寬；
  // 超過就換區或減站，初次生成不跳「拉車偏久」
  const dayTravelCap = mode === 'transit' ? 210 : 175
  // 換城市日含長途移動（KTX 約 3 小時），移動上限要放寬，不然當天什麼都排不進去
  const travelCapForDay = (idx: number) =>
    nightHotelForDay(idx)?.id !== hotelForDay(idx)?.id ? dayTravelCap + 240 : dayTravelCap

  // 每日骨架：機場／住宿先放好，時間軸才有起點
  const perDay: Place[][] = Array.from({ length: daysCount }, (_, idx) => {
    const startHotel = hotelForDay(idx)
    const nightHotel = nightHotelForDay(idx)
    if (!startHotel) return airportPlace && daysCount > 1 ? [airportPlace] : []
    if (idx === 0 && airportPlace && daysCount > 1) return [airportPlace, startHotel]
    if (idx === daysCount - 1 && departureAirportPlace && daysCount > 1) return [startHotel, departureAirportPlace]
    // 換住宿日：早上舊住宿出發、晚上新住宿收尾，中間站點插在兩者之間
    if (nightHotel && nightHotel.id !== startHotel.id) return [startHotel, nightHotel]
    return [startHotel]
  })
  const templateSeededIds = new Set<string>()
  const templateStayById = new Map<string, number>()
  const templateMealsByDay = new Map<number, Set<string>>()
  const dayStartTimes: Array<string | undefined> = Array.from({ length: daysCount }, () => undefined)
  // 回程日下午起飛：09:00 出發才排得下早餐＋去機場，不要 09:30 起床直接趕飛機
  // 換住宿日移動段長（高松↔松山約 2 小時），提早出發才排得下景點與餐食
  for (let idx = 1; idx < daysCount - 1; idx++) {
    if (nightHotelForDay(idx)?.id !== hotelForDay(idx)?.id) dayStartTimes[idx] = '08:30'
  }
  if (edgeDays && depMin <= 15 * 60) dayStartTimes[daysCount - 1] = '09:00'
  else if (edgeDays && depMin <= 18 * 60) dayStartTimes[daysCount - 1] = '09:30'
  const airportToHotelMin = airportPlace && hotelPlace ? travel(airportPlace, hotelPlace) : opts.airportToCityMinutes ?? 30
  const arrivalBufferMin = IMMIGRATION_MIN + airportToHotelMin + LUGGAGE_DROP_MIN
  // 住宿停留：抵達日放行李 30 分；其他天早上只是準備出門／退房整理 15 分，
  // 不要每天早上在住宿卡吃掉 45 分鐘還沒說明
  const dayStayOverrides: Array<Record<number, number> | undefined> = perDay.map((dayPlaces, idx) => {
    const out: Record<number, number> = {}
    dayPlaces.forEach((p, i) => {
      if (p.id === airportPlace?.id && idx === 0) out[i] = IMMIGRATION_MIN
      if (allHotels.some((h) => h.id === p.id)) {
        const isNightHotel = i > 0 && nightHotelForDay(idx)?.id === p.id && hotelForDay(idx)?.id !== p.id
        out[i] = isNightHotel
          ? LUGGAGE_DROP_MIN
          : idx === 0
            ? airportPlace
              ? LUGGAGE_DROP_MIN
              : arrivalBufferMin
            : MORNING_PREP_MIN
      }
    })
    return Object.keys(out).length ? out : undefined
  })
  const stayOverridesOf = (idx: number) => dayStayOverrides[idx]
  const isBasePlace = (p: Place) => allHotels.some((h) => h.id === p.id) || p.id === airportPlace?.id || p.id === departureAirportPlace?.id
  const pushBeforeAirport = (dayPlaces: Place[], place: Place) => {
    const last = dayPlaces[dayPlaces.length - 1]
    const trailingBase =
      last &&
      (last.id === airportPlace?.id || last.id === departureAirportPlace?.id ||
        (allHotels.some((h) => h.id === last.id) &&
          dayPlaces.slice(0, -1).some((p) => allHotels.some((h) => h.id === p.id))))
    const at = trailingBase ? dayPlaces.length - 1 : dayPlaces.length
    dayPlaces.splice(at, 0, place)
  }
  const timelineOfDay = (
    places: Place[],
    idx: number,
    overrides = stayOverridesOf(idx),
    startOverrides?: Record<number, string>
  ) =>
    computeDayTimeline(
      places, idx + 1, timelineMode, flight, overrides, dayStartTimes[idx], startOverrides
    )
  // 回程機場可能是另一個機場（首爾進、釜山出）：收尾一律以「抵達機場」算，
  // 只認抵達機場 id 會把回程機場的等飛機停留算進去、守門判斷整個歪掉
  const isAirportId = (id?: string) =>
    id != null && (id === airportPlace?.id || id === departureAirportPlace?.id)
  const timelineEnd = (places: Place[], idx: number, overrides = stayOverridesOf(idx)) => {
    const tl = timelineOfDay(places, idx, overrides)
    if (!tl.length) return 0
    const last = places[places.length - 1]
    const text = isAirportId(last.id) ? tl[tl.length - 1].arrivalTime : tl[tl.length - 1].departTime
    return toMin(text, 0)
  }
  // 收尾時停留覆寫以站點 id 對應，避免插站後覆寫套到別站
  const finalizeDay = (places: Place[], idx: number, basePlaces: Place[] = perDay[idx]) => {
    const byId = new Map<string, number>()
    const cur = stayOverridesOf(idx)
    if (cur) {
      for (const [k, v] of Object.entries(cur)) {
        const p = basePlaces[Number(k)]
        if (p && v > 0) byId.set(p.id, v)
      }
    }
    for (const [id, v] of templateStayById) if (!byId.has(id)) byId.set(id, v)
    const remapped: Record<number, number> = {}
    places.forEach((p, i) => {
      const v = byId.get(p.id)
      if (v) remapped[i] = v
    })
    const result = finalizeGeneratedDay(
      places, idx, mode, flight, [airportPlace?.id, departureAirportPlace?.id].filter(Boolean) as string[], allHotels.map((h) => h.id),
      idx === perDay.length - 1,
      Object.keys(remapped).length ? remapped : undefined,
      dayStartTimes[idx],
      dayTripDayIdx.has(idx) || (templateSeededIds.size > 0 && places.some((p) => templateSeededIds.has(p.id))),
      monthOfDay(idx) ?? undefined
    )
    dayStayOverrides[idx] = result.stayOverrides
    if (result.startTime) dayStartTimes[idx] = result.startTime
    return result.places
  }

  const daySights = (idx: number) =>
    perDay[idx].filter((p) => !isBasePlace(p) && p.category !== '知名餐廳')

  // ---- 近郊區（data/dayTripAreas）：一區一天、整區同一天、不跟市區混排。
  // 住宿就在該區附近（住神戶）時那區就是市區，不套 ----
  const areaMemo = new Map<string, DayTripArea | null>()
  const areaAt = (p: Place): DayTripArea | null => {
    const key = `${p.id}|${p.lat}|${p.lng}`
    if (areaMemo.has(key)) return areaMemo.get(key)!
    const hit = dayTripAreaAt(p.lat, p.lng)
    // 口袋指定了該區的站就照近郊日排：住京都指定三千院時若把區失效，
    // 聚落移動上限會把種子拒掉、指定的站整趟默默消失
    const wishedInArea = hit != null && sights.some(
      (q) => wishlistIds.has(q.id) && calculateDistanceKm(hit.lat, hit.lng, q.lat, q.lng) <= hit.radiusKm
    )
    const area = hit && (wishedInArea || !allHotels.some((h) => calculateDistanceKm(hit.lat, hit.lng, h.lat, h.lng) < 15)) ? hit : null
    areaMemo.set(key, area)
    return area
  }
  /** 景點所在的近郊區（餐廳、車站、住宿不算，餐廳另看 restaurantAreaOk） */
  const areaOf = (p: Place): DayTripArea | null =>
    p.category === '知名餐廳' || p.category === '交通樞紐' || isBasePlace(p) ? null : areaAt(p)
  const dayAreaOf = (idx: number) => daySights(idx).map(areaOf).find(Boolean) ?? null
  // 近郊區裡的店只在那一區那天吃：神戶日不跑去有馬吃午餐；
  // 要專程去的區（河口湖）只吃午餐，晚餐回住宿附近，不拖到天黑才搭車回去
  const restaurantAreaOk = (r: Place, idx: number, tag: string) => {
    const area = areaAt(r)
    return !area || (area === dayAreaOf(idx) && (tag === '午餐' || !area.excursion))
  }
  // 近郊一日遊日；專程去的區（鎌倉、河口湖）只能經由近郊日排，不進一般市區日。
  // 排近郊日的那一段（excursionPhase）還沒標記天數，先放行
  const dayTripDayIdx = new Set<number>()
  let excursionPhase = false
  const areaAllowed = (p: Place, idx: number) => {
    if (p.category === '知名餐廳' || p.category === '交通樞紐' || isBasePlace(p)) return true
    const area = areaOf(p)
    const here = daySights(idx).filter((q) => q.id !== p.id && q.category !== '交通樞紐')
    if (here.some((q) => areaOf(q) !== area)) return false
    if (!area) return true
    if (area.excursion && !excursionPhase && !dayTripDayIdx.has(idx)) return false
    // 整區同一天：神戶不要拆成兩天
    return !perDay.some((d, i) => i !== idx && d.some((q) => q.id !== p.id && areaOf(q) === area))
  }

  // 路線範本優先：同城市同天數先套既有排法（站序／分天），後面的樂園、聚攏、
  // 餐食保證與收尾只做微調（公休站不種、航班太晚由收尾刪站），不從零重算分區。
  if (opts.routeTemplate && opts.routeTemplate.days === daysCount) {
    const poolById = new Map([...sights, ...restaurants].map((p) => [p.id, p]))
    // 抵達日住遠區（沖繩住本部）：不要先繞去住宿放行李再折返，沿路玩過去、晚上到住宿
    const night0 = hotelForDay(0)
    const farFirstNight =
      night0 && airportPlace && distKm(airportPlace, night0) > 25
    if (farFirstNight) {
      perDay[0] = perDay[0].filter((p) => p.id !== hotelForDay(0)!.id)
    }
    opts.routeTemplate.dayPlans.forEach((day, idx) => {
      for (const stop of day.stops) {
        const place = poolById.get(stop.placeId)
        if (!place || templateSeededIds.has(place.id) || !allowedOnDay(place, idx)) continue
        // 抵達日接在機場後；其他天插在晚間住宿／回程機場前，維持範本站序
        if (idx === 0 && farFirstNight) perDay[idx].push(place)
        else pushBeforeAirport(perDay[idx], place)
        templateSeededIds.add(place.id)
        if (stop.stayMinutes) templateStayById.set(place.id, stop.stayMinutes)
        if (stop.meal) {
          if (!templateMealsByDay.has(idx)) templateMealsByDay.set(idx, new Set())
          templateMealsByDay.get(idx)!.add(stop.meal)
        }
      }
      if (idx === 0 && farFirstNight && night0) perDay[0].push(night0)
    })
    // 範本回程日排了站（大阪城＋博物館＋梅田）：提早出門才排得下，
    // 09:30 出發會被收尾為了趕飛機把範本站刪光（2026-12-25 大阪範本實測）
    const lastIdx = daysCount - 1
    if (lastIdx > 0 && perDay[lastIdx].filter((p) => templateSeededIds.has(p.id)).length >= 2) {
      dayStartTimes[lastIdx] = '08:30'
    }
  }
  // 名字沒有「樂園」的（首爾、釜山樂天世界）看「主題樂園」標籤
  const isThemePark = isThemeParkPlace
  const isBigSight = (p: Place) => (p.stayMinutes || 0) >= 180 || isParkLikePlace(p)
  const partySize =
    members.adults + members.seniors + (members.teens || 0) + members.kids + members.toddlers
  // 權重看站點本身（分類／停留長度／標籤），不看資料庫順序：
  // 照順序算的話新補入的地點永遠墊底，京都新點搶不過大阪老站點。
  // 咖啡甜點是配角（串在主景點旁邊），權重低於文化自然主景點。
  const categoryWeight: Record<string, number> = {
    '文化古蹟': 16,
    '自然景觀': 14,
    '海景散步': 12,
    '文化體驗': 12,
    '景點': 10,
    '美食商圈': 8
  }
  // 選了玩法（經典打卡＝城、塔、地標）：符合的站加權，代表地標要排得進去，
  // 不要被一堆同分的市區小站擠掉
  const styleKeywords = TRAVEL_STYLES.filter((st) => opts.travelStyleIds?.includes(st.id)).flatMap((st) => st.keywords)
  const matchesStyle = (p: Place) =>
    styleKeywords.some(
      (k) => p.name.includes(k) || p.category.includes(k) || (p.tags || []).some((t) => t.includes(k))
    )
  const weightOf = (p: Place) =>
    (wishlistIds.has(p.id) ? 60 : 0) +
    (matchesStyle(p) ? 6 : 0) +
    (categoryWeight[p.category] ?? 8) +
    ((p.stayMinutes || 0) >= 180 ? 6 : (p.stayMinutes || 0) >= 120 ? 4 : (p.stayMinutes || 0) >= 90 ? 2 : 0) +
    ((p.tags || []).some((t) => t === '必訪' || t === '必去') ? 8 : 0) +
    ((p.tags || []).includes('世界遺產') ? 8 : 0) +
    // 帶長輩優先長輩好走（與階梯扣分並存）、帶幼兒優先推車友善
    (members.seniors > 0 && (p.tags || []).includes('長輩好走') ? 8 : 0) +
    (members.toddlers > 0 && (p.tags || []).includes('推車友善') ? 6 : 0) -
    ((p.tags || []).some((t) => /咖啡|甜點|抹茶|鯛魚燒|小吃/.test(t)) ? 3 : 0) -
    // 博物館／美術館／水族館是專門興趣與雨天備案：沒選文化／親子玩法時降權，
    // 不要擠掉經典打卡的代表區（2026-12-26 室內補池後東京西側整區消失實測）
    ((p.tags || []).some((t) => /博物館|美術館|水族館/.test(t)) && !matchesStyle(p) && !wishlistIds.has(p.id) ? 5 : 0) -
    // 微型小店（停留 ≤30 分的小吃/伴手禮/小社）是順路加站，不是完整天的錨點；
    // 不降權會一區塞滿小店、擠掉西側這類代表區（淺草逛吃補池後實測）
    ((p.stayMinutes || 0) <= 30 &&
    !(p.tags || []).some((t) => t === '必訪' || t === '必去' || t === '地標')
      ? 9
      : 0) -
    // 購物商圈站價值低於文化自然景點，避免完整天全排逛街、漏掉京都這類代表區；
    // 但必訪地標（澀谷 SKY、明治神宮這類順便能逛的）不要被購物標籤扣掉，
    // 否則東京西側整區輸給東側、4 天完全排不進去
    (((p.tags || []).some((t) => /購物|百貨/.test(t)) || p.name.includes('商圈')) &&
    !(p.tags || []).some((t) => t === '必訪' || t === '必去' || t === '地標' || t === '世界遺產')
      ? 6
      : 0)
  // 一組景點的移動總量：住宿出發、最近鄰串連、再回住宿（返宿段算進預算）
  // 住宿出發、每次走最近（分鐘）的下一站：回傳站序與移動總量（含返宿）
  const nearestChain = (set: Place[], idx = 0): { order: Place[]; total: number } => {
    const rest = [...set]
    const order: Place[] = []
    let cursor: Place | null = hotelForDay(idx)
    let total = 0
    while (rest.length) {
      let bestI = 0
      let bestT = Infinity
      rest.forEach((p, i) => {
        const t = cursor ? travel(cursor, p) : 0
        if (t < bestT) { bestT = t; bestI = i }
      })
      total += bestT
      cursor = rest.splice(bestI, 1)[0]
      order.push(cursor)
    }
    const nightHotel = nightHotelForDay(idx)
    if (nightHotel && cursor) total += travel(cursor, nightHotel)
    return { order, total }
  }
  const routeTravel = (set: Place[], idx = 0): number => (set.length ? nearestChain(set, idx).total : 0)
  const minDistToSet = (p: Place, set: Place[]) =>
    set.length ? Math.min(...set.map((q) => distKm(p, q))) : 0

  // ---- 樂園日：真正全日樂園獨占完整天，先看玩不玩得完 ----
  const parkScore = (p: Place) => {
    let score = wishlistIds.has(p.id) ? 10 : 0
    const kids = members.kids + members.toddlers + (members.teens || 0)
    if (kids > 0 && /動物|樂園|環球|迪士尼|水族/.test(p.name)) score += 3
    if (members.seniors > 0 && /環球|迪士尼|雲霄|刺激/.test(p.name)) score -= 2
    if (opts.travelStyleIds?.includes('classic') && /環球|迪士尼|USJ/.test(p.name)) score += 2
    if (opts.travelStyleIds?.includes('family') && /動物|水族|樂園/.test(p.name)) score += 2
    if (opts.travelStyleIds?.includes('nature') && /動物|植物|花園/.test(p.name)) score += 2
    return score
  }
  const parkHoursMin = (p: Place) => {
    const [first] = openHoursRanges(p.openHours)
    return first ? { open: first[0], close: first[1] } : null
  }
  const parkCloseMin = (p: Place) => parkHoursMin(p)?.close ?? null
  const parkFeasible = (p: Place) => {
    const close = parkCloseMin(p)
    if (close == null) return true
    const t = travelFromHotel(p)
    const start = t > 45 ? 8 * 60 + 30 : 9 * 60 + 30
    return start + MORNING_PREP_MIN + t + 180 <= close
  }
  const fullDayIdxs = Array.from({ length: daysCount }, (_, i) => i).filter(
    (i) => daysCount === 1 || local || (i > 0 && i < daysCount - 1)
  )
  const FAR_DAY_TRIP_KM = 40
  const DAY_TRIP_LUNCH_KM = 5
  // 近郊日午餐範圍：至少 5km；站點本來就散（美瑛丘陵、白金青池相距 10km 以上）就放寬到最遠那站再多 2km，
  // 不然鎮上那家永遠不算「當地」
  const dayTripLunchKm = (pts: Place[]) => {
    const located = pts.filter((p) => p.lat && p.lng && !isBasePlace(p) && p.category !== '知名餐廳')
    const c = meanLatLng(located)
    if (!c) return DAY_TRIP_LUNCH_KM
    return Math.max(DAY_TRIP_LUNCH_KM, Math.max(...located.map((p) => calculateDistanceKm(c.lat, c.lng, p.lat, p.lng))) + 2)
  }
  const isFarFromHotel = (p: Place, idx = 0) => {
    const base = hotelForDay(idx) || hotelPlace
    return base != null && distKm(base, p) >= FAR_DAY_TRIP_KM
  }
  // 多據點（札幌＋函館）：離某一間住宿近就不是一日遊（函館山排在住函館那幾天，不是從札幌當天來回）
  const isFarFromAllHotels = (p: Place) =>
    allHotels.length > 0 && allHotels.every((h) => distKm(h, p) >= FAR_DAY_TRIP_KM)
  const isExcursionSeed = (p: Place) =>
    !isThemePark(p) && p.category !== '交通樞紐' && (areaOf(p)?.excursion || isFarFromAllHotels(p))
  const parkCap = fullDayIdxs.length >= 2 ? 2 : 1
  // 使用者勾的近郊一日遊（同區算一天）與樂園先保留完整天，自動挑的樂園只用剩下的：
  // 東京 3 天勾富士山，不要被自動排的迪士尼把唯一的完整天佔走
  const wishExcursionDays = new Set(
    sights.filter((p) => wishlistIds.has(p.id) && isExcursionSeed(p)).map((p) => areaOf(p)?.id ?? p.id)
  ).size
  const rankedParks = sights
    .filter(isThemePark)
    .sort(
      (a, b) =>
        Number(parkFeasible(b)) - Number(parkFeasible(a)) ||
        parkScore(b) - parkScore(a) ||
        travelFromHotel(a) - travelFromHotel(b)
    )
    .slice(0, daysCount >= 3 ? parkCap : 0)
    .filter((p) => parkFeasible(p) || wishlistIds.has(p.id))
  // 勾了近郊區的站（奈良、神戶、橫濱這種市區電車就到的代表區）整區要一個完整天，
  // 跟專程去的一樣先留位子：東京 3 天勾橫濱，不要被自動排的迪士尼佔走唯一完整天
  const wishAreaDays = new Set(
    sights
      .filter((p) => wishlistIds.has(p.id) && areaOf(p) && !areaOf(p)!.excursion)
      .map((p) => areaOf(p)!.id)
  ).size
  // 勾了停留 3 小時以上的大景點也要留位子：每兩個算一天（近郊區的已算整天，不重複扣）
  const wishBigDays = Math.ceil(
    sights.filter((p) => wishlistIds.has(p.id) && !isThemePark(p) && !isExcursionSeed(p) && !areaOf(p) && isBigSight(p)).length / 2
  )
  let autoParkRoom = Math.max(
    0,
    fullDayIdxs.filter((d) => !isMoveDayIdx(d)).length - wishExcursionDays - wishAreaDays - wishBigDays - rankedParks.filter((p) => wishlistIds.has(p.id)).length
  )
  // 沒帶小孩、也沒選親子同樂，完整天又只有 3 天以內：自動最多挑 1 個樂園
  // （首爾 5 天不要愛寶、樂天世界都排，3 個完整天被吃掉 2 天）。自己勾的照排
  const familyTrip = members.kids + members.toddlers + (members.teens || 0) > 0 || opts.travelStyleIds?.includes('family')
  if (!familyTrip && fullDayIdxs.filter((d) => !isMoveDayIdx(d)).length <= 3) autoParkRoom = Math.min(autoParkRoom, 1)
  // 兩個城市：自動最多挑 1 個樂園（東京＋京阪神 6 天不要迪士尼、環球都排，城市本身反而沒玩到）；自己勾的照排
  if (opts.cityByDay) autoParkRoom = Math.min(autoParkRoom, 1)
  // 範本種的樂園（大阪範本第 2 天環球）也是樂園日：照早到排隊、待到閉園、
  // 午晚餐算園內，不要被餐食保證當普通天塞市區早餐晚餐（2026-12-25 大阪範本實測）
  // 第二個自動樂園只排必訪級的（愛寶＋樂天）：枚方公園這種在地親子樂園
  // 沒帶小孩、沒自己勾時不要擠掉京都／奈良近郊日（2026-12-26 補池實測）
  let parksChosen = 0
  const chosenParks = rankedParks.filter((p) => {
    if (wishlistIds.has(p.id) || templateSeededIds.has(p.id)) {
      parksChosen++
      return true
    }
    if (templateSeededIds.size || autoParkRoom <= 0) return false
    const isMainPark = (p.tags || []).includes('必訪') || /環球|迪士尼|USJ/.test(p.name)
    if (parksChosen >= 1 && !familyTrip && getPlaceById(p.id) && !isMainPark) return false
    autoParkRoom--
    parksChosen++
    return true
  })
  const parkDayIdx = new Set<number>()
  chosenParks.forEach((p, i) => {
    const seededIdx = perDay.findIndex((d) => d.some((q) => q.id === p.id))
    const idx = seededIdx >= 0
      ? seededIdx
      : fullDayIdxs.find(
          (d, di) =>
            di >= Math.min(i, fullDayIdxs.length - 1) &&
            allowedOnDay(p, d) &&
            baseAlignedOnDay(p, d) &&
            !parkDayIdx.has(d) &&
            !isMoveDayIdx(d) &&
            !isBaseSwitchDay(d)
        ) ?? fullDayIdxs.find((d) => allowedOnDay(p, d) && baseAlignedOnDay(p, d) && !parkDayIdx.has(d) && !isMoveDayIdx(d) && !isBaseSwitchDay(d))
        // 排不進自己那一區就不排。住京都 3 晚的 6 天行程裡沒有任何一天是
        // 「大阪＋非換宿日」，硬塞等於那天睡京都卻整天在大阪，
        // 不如把這一格讓給京都的景點（實測讓出後站數反而變多）。
    if (idx == null || parkDayIdx.has(idx)) return
    if (seededIdx < 0) pushBeforeAirport(perDay[idx], p)
    // 樂園本來就要早一點去：開園前 30 分到入口排隊，待到閉園看完夜間秀／煙火再走。
    // 出發時間用開園倒推（車程＋住宿準備），停留拉到閉園；09:30 才出門、
    // 17:50 就離園去市區吃晚餐是錯的排法（2026-12-25 使用者糾正）。
    const hours = parkHoursMin(p)
    if (hours && hours.close > hours.open) {
      const arriveAt = hours.open - arriveEarlyMinOf(p)
      const departHotel = Math.max(5 * 60 + 30, arriveAt - travelFromHotel(p) - MORNING_PREP_MIN)
      dayStartTimes[idx] =
        `${String(Math.floor(departHotel / 60)).padStart(2, '0')}:${String(departHotel % 60).padStart(2, '0')}`
      const pos = perDay[idx].indexOf(p)
      const stay = Math.max(p.stayMinutes || 0, hours.close - arriveAt)
      dayStayOverrides[idx] = { ...(dayStayOverrides[idx] || {}), [pos]: stay }
    } else if (travelFromHotel(p) > 45) {
      dayStartTimes[idx] = '08:30'
    }
    parkDayIdx.add(idx)
  })
  // 樂園裡面的站（AI 給的巴拿山池子會把黃金橋另列一站）不要在別天重複排。
  // 內建資料庫的站都是查證過的獨立景點，不套這條：海東龍宮寺離釜山樂天世界 1.3 公里、
  // 樂天世界塔離蠶室樂天世界 400 公尺，都是要另外排的
  let remaining = sights.filter(
    (p) =>
      !templateSeededIds.has(p.id) &&
      !chosenParks.includes(p) &&
      // 沒排到樂園日的主題樂園不要當普通景點偷排進別天（枚方公園擠掉京都日實測）；
      // 自己勾的必去照排，排不進樂園日也要明說或找位子
      !(isThemePark(p) && !wishlistIds.has(p.id)) &&
      !(!getPlaceById(p.id) && chosenParks.some((park) => distKm(park, p) < 1.5))
  )
  const takeFromRemaining = (p: Place) => {
    remaining = remaining.filter((q) => q.id !== p.id)
  }
  // ---- 近郊一日遊日：姬路、有馬、河口湖、江之島這種要專程去的近郊區，
  // 或口袋指定了離住宿 40km 以上的景點（聚落移動上限會直接把種子拒掉、
  // 整趟默默消失）。比照樂園日獨佔一個完整天：早上出發、同區站、當地午餐、
  // 傍晚回市區晚餐 ----
  const excursionMinutes = (set: Place[], idx: number) =>
    MORNING_PREP_MIN +
    routeTravel(set, idx) +
    set.reduce((sum, p) => sum + (p.stayMinutes || 90), 0) +
    75 + // 午餐
    75 // 晚餐
  // 同區站（河口湖一帶／姬路），總量塞得下才加：08:00 出門＋長途來回＋停留＋午晚餐，21:30 前收尾
  const excursionSet = (seed: Place, idx: number) => {
    const area = areaOf(seed)
    const set = [seed]
    const mates = remaining
      .filter(
        (p) =>
          p.id !== seed.id &&
          p.category !== '交通樞紐' &&
          areaOf(p) === area &&
          distKm(seed, p) <= 15 &&
          allowedOnDay(p, idx)
      )
      .sort((a, b) => weightOf(b) - weightOf(a))
    // 必吃小點心（30 分內的甜點站：江之島章魚仙貝、有馬炭酸煎餅）順路買，不佔 4 站名額
    const isSnack = (p: Place) => (p.stayMinutes || 90) <= 30 && (p.tags || []).includes('甜點')
    for (const mate of mates) {
      if (!isSnack(mate) && set.filter((p) => !isSnack(p)).length >= 4) continue
      const trial = [...set, mate]
      if (8 * 60 + excursionMinutes(trial, idx) > 21 * 60 + 30) continue
      set.push(mate)
    }
    return set
  }
  // 近郊日挑哪天：當地（跟挑午餐同一個範圍）有開的午餐店優先
  // （美瑛洋食 Junpei 週一公休，週一去美瑛就沒午餐）
  const freeFullDay = (p: Place, set: Place[] = [p]) => {
    // 近郊區同樣只排在它自己那一區的日子，排不進就不排
    const days = fullDayIdxs.filter((d) => !parkDayIdx.has(d) && !dayTripDayIdx.has(d) && !isMoveDayIdx(d) && !isBaseSwitchDay(d) && allowedOnDay(p, d) && baseAlignedOnDay(p, d))
    if (!areaOf(p) || days.length < 2) return days[0]
    const center = meanLatLng(set)
    if (!center) return days[0]
    const lunchOpen = (d: number) =>
      restaurants.some(
        (r) =>
          calculateDistanceKm(center.lat, center.lng, r.lat, r.lng) <= dayTripLunchKm(set) &&
          !isClosedOnWeekday(r.openHours, weekdayOfDay(d))
      )
    return days.find(lunchOpen) ?? days[0]
  }
  /** 先用第一個可用天排出同區站，再依那組站挑當地午餐有開的那天 */
  const excursionDayAndSet = (seed: Place) => {
    const first = freeFullDay(seed)
    if (first == null) return null
    const idx = freeFullDay(seed, excursionSet(seed, first)) ?? first
    return { idx, set: excursionSet(seed, idx) }
  }
  const placeExcursion = (set: Place[], idx: number) => {
    // 照搭車分鐘排站序（上野先到鎌倉、再長谷、最後江之島回程）：
    // 收尾排序看公里數，近郊兩端路程差不多時分不出哪個先去
    for (const p of nearestChain(set, idx).order) {
      pushBeforeAirport(perDay[idx], p)
      takeFromRemaining(p)
    }
    // 08:30 出門；行程排得滿（河口湖四站）才提早到 08:00
    dayStartTimes[idx] = 8 * 60 + 30 + excursionMinutes(set, idx) > 21 * 60 + 30 ? '08:00' : '08:30'
    dayTripDayIdx.add(idx)
  }
  excursionPhase = true
  for (const seed of [...remaining]) {
    if (!wishlistIds.has(seed.id) || !isExcursionSeed(seed)) continue
    if (!remaining.some((p) => p.id === seed.id)) continue // 已被前一個一日遊聚落帶走
    const pick = excursionDayAndSet(seed)
    if (!pick) continue
    placeExcursion(pick.set, pick.idx)
  }
  // 沒指定也排：扣掉樂園後還有 3 個以上完整天才排，通常最多 1 天，
  // 短行程（京阪神 4、5 天）留給京都這類市區代表區。
  // 住處附近能玩的不多（札幌住 7 天，市區＋小樽大約 3 天就逛完）：
  // 剩下排不滿的完整天也換成一日遊（最多 3 天），不要留整天只有餐廳
  // 多城市的換城市日半天在路上，不算完整天（東京＋京阪神不要因此多排姬路、把京都擠掉）
  const regularFullDays = fullDayIdxs.filter((d) => !parkDayIdx.has(d) && !dayTripDayIdx.has(d) && !isMoveDayIdx(d))
  if (!templateSeededIds.size && !dayTripDayIdx.size && regularFullDays.length >= 3 && daysCount > 1) {
    // 一個完整天實際排得下約 7 小時的停留（札幌市區一天排 6 站）；夜景是晚上加排的，不算白天的量
    const DAY_MINUTES = 7 * 60
    const nearStayMinutes = remaining
      .filter(
        (p) =>
          !isThemePark(p) && p.category !== '交通樞紐' && !isExcursionSeed(p) && bestTimeOf(p) !== 'evening' &&
          fullDayIdxs.some((d) => allowedOnDay(p, d))
      )
      .reduce((sum, p) => sum + (p.stayMinutes || 60), 0)
    // 抵達日傍晚也會用掉約 2 小時的市區站
    const cityDaysNeeded = Math.round(Math.max(0, nearStayMinutes - 120) / DAY_MINUTES)
    const autoExcursions = Math.min(3, Math.max(1, regularFullDays.length - cityDaysNeeded))
    for (let k = 0; k < autoExcursions; k++) {
      let best: { set: Place[]; idx: number; score: number } | null = null
      for (const seed of remaining) {
        if (!areaOf(seed)?.excursion) continue
        const pick = excursionDayAndSet(seed)
        if (!pick) continue
        const { idx, set } = pick
        const score = set.reduce((s, p) => s + weightOf(p), 0)
        if (!best || score > best.score) best = { set, idx, score }
      }
      if (!best) break
      placeExcursion(best.set, best.idx)
    }
  }
  excursionPhase = false

  // ---- 抵達日輕量：留在機場／住宿同區，不衝大景點、不跑遠郊 ----
  if (edgeDays) {
    const budget = Math.max(0, 21 * 60 - (arrMin + arrivalBufferMin) - 105)
    const cap = arrMin >= 17 * 60 ? 1 : 3
    let load = 0
    // 先嚴格挑（不衝大景點、離住宿 30 分內）；挑不到又有整個下午時放寬一次
    // （45 分內、3 小時內的景點），不要中午落地卻只排一頓晚餐
    const relaxedPass = (relaxed: boolean) => {
      for (const sight of variantOrder(remaining)) {
        if (!allowedOnDay(sight, 0)) continue
        // 近郊區（奈良、神戶、橫濱）整區要完整天，抵達日半天不衝過去
        if (areaOf(sight)) continue
        const chosen = daySights(0)
        if (chosen.length >= cap) break
        if (isBigSight(sight) && !wishlistIds.has(sight.id) && !(relaxed && (sight.stayMinutes || 90) <= 180 && !isThemePark(sight))) continue
        // 口袋名單的遠郊景點也不要塞抵達日（會被收尾刪掉、完整天反而沒排到），留給完整天聚攏
        if (arrMin >= 12 * 60 && travelFromHotel(sight) > (relaxed ? 45 : 30)) continue
        // 抵達日第二站留在同一帶：道頓堀再衝天保山是換區，不是輕量
        if (chosen.length && minDistToSet(sight, chosen) > 6) continue
        // 兩個市場連排（下午茶市場＋晚餐市場）避免
        if (sight.category === '美食商圈' && chosen.some((p) => p.category === '美食商圈')) continue
        const cost = (sight.stayMinutes || 90) + Math.min(90, travelFromHotel(sight))
        if (load + cost > budget && !wishlistIds.has(sight.id)) continue
        // 抵達日下午才到、關門前玩不完的站（名古屋城 16:30 關）留給完整天，
        // 不要排進來又被收尾刪掉、整趟消失
        const close = parkCloseMin(sight)
        const arriveAt = arrMin + arrivalBufferMin + load + travelFromHotel(sight)
        if (close != null && close > arriveAt - 60 && arriveAt + Math.min(sight.stayMinutes || 90, 120) > close) continue
        pushBeforeAirport(perDay[0], sight)
        takeFromRemaining(sight)
        load += cost
      }
    }
    relaxedPass(false)
    if (!daySights(0).length && budget >= 150) relaxedPass(true)
  }

  // ---- 回程日：近機場／住宿的短站，依 deadline 預算 ----
  if (edgeDays) {
    const idx = daysCount - 1
    const startMin = dayStartTimes[idx] ? toMin(dayStartTimes[idx]) : 9 * 60 + 30
    const returnHotel = hotelForDay(idx)
    const toAirport = returnHotel && departureAirportPlace ? travel(returnHotel, departureAirportPlace) : 30
    const budget = Math.max(0, airportTarget - startMin - MORNING_PREP_MIN - toAirport - 75)
    // 傍晚後起飛：上午到去機場前有大半天，多排一站，不要 11 點就整段空白
    const cap = depMin >= 18 * 60 ? 3 : depMin >= 16 * 60 ? 2 : 1
    let load = 0
    for (const sight of variantOrder(remaining)) {
      if (!allowedOnDay(sight, idx)) continue
      // 近郊區整區要完整天，回程日不衝過去再趕飛機
      if (areaOf(sight)) continue
      const chosen = daySights(idx)
      if (chosen.length >= cap) break
      if (isBigSight(sight)) continue
      if ((sight.stayMinutes || 90) > 90) continue
      if (travelFromHotel(sight, idx) > 35 && !wishlistIds.has(sight.id)) continue
      const cost = (sight.stayMinutes || 90) + Math.min(90, travelFromHotel(sight, idx))
      if (load + cost > budget) continue
      pushBeforeAirport(perDay[idx], sight)
      takeFromRemaining(sight)
      load += cost
    }
  }

  // ---- 完整天分區聚攏：以每個景點為種子組同區聚落，挑價值最高、
  // 移動總量（含返宿）不超上限的聚落；不是全景點串一條線依天數切段 ----
  const maxFullSights = Math.max(2, Math.min(5, opts.maxSightsPerDay || 4))
  // 已覆蓋的區域：抵達日與樂園日去過的區算數（環球影城日就是大阪日），
  // 完整天優先輪到還沒去的代表區，不要每天都排住宿附近同一區。
  const centroidOf = meanLatLng
  const coveredCentroids: Array<{ lat: number; lng: number }> = []
  for (let i = 0; i < daysCount; i++) {
    if (i !== 0 && !parkDayIdx.has(i) && !dayTripDayIdx.has(i)) continue
    const c = centroidOf(daySights(i))
    if (c) coveredCentroids.push(c)
  }
  // 密集城市（住宿 15km 內就一堆景點，東京／首爾這種）：區與區只差 5–15km，
  // 用跨城市的 22km 聚落半徑會把淺草、銀座、豐洲串成同一天還折返吃晚餐。
  // 密集時聚落收緊到種子 6km 內（一區一天），分區輪替門檻也跟著縮放；
  // 京阪神那種城市間 40km 的維持原門檻。
  const denseCity = (() => {
    const base = hotelForDay(0) || allHotels[0]
    if (!base || sights.length < 8) return false
    // 用中位距離分：沖繩那霸附近站多、但一半景點在郊區，中位距離大，
    // 不算密集城市，聚落半徑不能收緊到 6km（完整天會整天空掉）
    // 專程去的近郊區（鎌倉、河口湖）不進市區日，不算進城市密度
    const citySights = sights.filter((p) => !areaOf(p)?.excursion)
    if (citySights.length < 8) return false
    const dists = citySights.map((p) => distKm(base, p)).sort((a, b) => a - b)
    const median = dists[Math.floor(dists.length / 2)]
    return median <= 12
  })()
  // 兩個城市的換城市日：拖著行李到新城市，只排當晚住宿 20km 內的站（到京阪神先玩大阪、
  // 京都留給整天；從京都折回難波住宿公式會估成 2 小時）。北海道札幌→函館沿路站不受影響
  const MOVE_DAY_NEAR_KM = 20
  const moveDayTooFar = (p: Place, idx: number) => {
    if (!isMoveDayIdx(idx)) return false
    const night = nightHotelForDay(idx)
    return Boolean(night) && distKm(night!, p) > MOVE_DAY_NEAR_KM
  }
  const buildCluster = (seed: Place, pool: Place[], idx: number): { set: Place[]; score: number } | null => {
    const cap = travelCapForDay(idx) + (wishlistIds.has(seed.id) ? 60 : 0)
    if (moveDayTooFar(seed, idx)) return null
    if (routeTravel([seed], idx) > cap) return null
    const set = [seed]
    let staySum = seed.stayMinutes || 90
    const isMoveDay = nightHotelForDay(idx)?.id !== hotelForDay(idx)?.id
    for (;;) {
      if (set.length >= maxFullSights) break
      const bigCount = set.filter(isBigSight).length
      const candidates = pool
        .filter((p) => !set.includes(p) && !moveDayTooFar(p, idx))
        // 近郊區一區一天：奈良日不混大阪城、市區日不帶神戶站
        .filter((p) => areaOf(p) === areaOf(seed))
        // 換住宿日放寬到 28km：金刀比羅宮到栗林公園約 24km，移動日順路串得起來
        .filter((p) => minDistToSet(p, set) <= (isMoveDay ? 28 : 22))
        // 密集城市：還要離種子夠近，不然鏈式串接會跨半個城市
        .filter((p) => isMoveDay || !denseCity || distKm(seed, p) <= 3.5)
        .filter((p) => !(isBigSight(p) && bigCount >= 1))
        .sort(
          (a, b) =>
            weightOf(b) / (1 + minDistToSet(b, set) / (denseCity ? 4 : 12)) -
            weightOf(a) / (1 + minDistToSet(a, set) / (denseCity ? 4 : 12))
        )
      let added = false
      for (const cand of candidates) {
        const trial = [...set, cand]
        const trialStay = staySum + (cand.stayMinutes || 90)
        const trialTravel = routeTravel(trial, idx)
        // 停留＋移動留餐食空間：完整天約 09:45–20:00，餐食約 2.5 小時。
        // 換住宿日 08:30 出發、22:00 前收尾，扣餐食與準備約剩 630 分；
        // 北海道札幌⇄函館移動本身 4 小時，用 700 會組出走不完的聚落、收尾整天削光
        if (trialStay + trialTravel > (nightHotelForDay(idx)?.id !== hotelForDay(idx)?.id ? 630 : 500)) continue
        if (trialTravel > cap + (trial.some((p) => wishlistIds.has(p.id)) ? 60 : 0)) continue
        set.push(cand)
        staySum = trialStay
        added = true
        break
      }
      if (!added) break
    }
    // 區域多樣性：完整天去住宿以外的代表區（京都／西歸浦）加分，
    // 不要每天都排住宿附近的商圈、代表景點反而漏掉。
    //
    // 距離要對「整趟的主據點」算，不是對當天的住宿算。對當天住宿算的話，
    // 使用者換到神戶住，神戶自己的團離 0 公里拿 0 分、京都的團離 70 公里拿 12 分，
    // 加分項反過來跟使用者的選擇對打——實測住神戶那兩天一個神戶的站都沒有，
    // 住奈良那兩天連奈良公園都沒排到。
    // 對主據點算的話，住大阪時京都團加分、大阪團不加（原本的用意保留）；
    // 住神戶時神戶團與京都團都離大阪夠遠、一樣加分，決定權回到權重與距離。
    const centroid = meanLatLng(set)!
    const mainBase = hotelPlace
    const centroidDist = mainBase
      ? calculateDistanceKm(mainBase.lat, mainBase.lng, centroid.lat, centroid.lng)
      : 0
    const diversityBonus = denseCity ? 0 : centroidDist > 25 ? 12 : centroidDist > 15 ? 6 : 0
    // 新區域加分、重複區域扣分：與已覆蓋區中心相距 25km 以上算新區
    const nearestCovered = coveredCentroids.length
      ? Math.min(
          ...coveredCentroids.map((c) =>
            calculateDistanceKm(c.lat, c.lng, centroid.lat, centroid.lng)
          )
        )
      : null
    // 門檻跟城市尺度走：東京西側離晴空塔約 13km 就是另一區，
    // 用跨城市的 25km 門檻永遠拿不到新區加分、整區缺席
    const regionBonus =
      nearestCovered == null
        ? 0
        : denseCity
          ? nearestCovered > 10
            ? 8
            : nearestCovered > 6
              ? 4
              : nearestCovered < 5
                ? -6
                : 0
          : nearestCovered > 25
            ? 20
            : nearestCovered > 15
              ? 8
              : nearestCovered < 10
                ? -12
                : 0
    // 聚落越攤越扣分：密集城市一區一天，中央區那種站到站 5km 的串連
    // 不該贏過新宿澀谷原宿這種 2km 內的緊湊聚落
    let diameterKm = 0
    for (let i = 0; i < set.length; i++) {
      for (let j = i + 1; j < set.length; j++) {
        diameterKm = Math.max(diameterKm, distKm(set[i], set[j]))
      }
    }
    const score =
      set.reduce((s, p) => s + weightOf(p), 0) -
      routeTravel(set, idx) * 0.05 -
      Math.max(0, diameterKm - 2) * (denseCity ? 10 : 0) -
      // 完整天只有一站（又不是全日樂園）密度不足，輸給同區兩三站的一天
      (denseCity && set.length === 1 && (set[0].stayMinutes || 0) < 360 ? 8 : 0) +
      diversityBonus +
      regionBonus +
      // 站數獎勵：同區小站串起來的一天比單一大站更充實，
      // 不要清水周邊咖啡甜點全輸給一個和服體驗把預算吃完
      set.length * 3
    return { set, score }
  }
  for (const idx of fullDayIdxs) {
    // 同一天飛進飛出的 1 天行程時間太短不聚攏；只排當地的一日遊是整整一天，照完整天排
    if (parkDayIdx.has(idx) || dayTripDayIdx.has(idx) || (daysCount === 1 && !local)) continue
    // 範本已排好的完整天不另組聚落塞站，交給餐食保證與收尾微調
    if (templateSeededIds.size && daySights(idx).length) continue
    let best: { set: Place[]; score: number } | null = null
    const clusters: Array<{ set: Place[]; score: number }> = []
    for (const seed of remaining.filter((p) => allowedOnDay(p, idx))) {
      const cluster = buildCluster(seed, remaining.filter((p) => allowedOnDay(p, idx)), idx)
      if (!cluster) continue
      clusters.push(cluster)
      if (!best || cluster.score > best.score) best = cluster
    }
    if (!best) continue
    if (rng) best = pickNearBestCluster(clusters, best)
    for (const p of best.set) {
      pushBeforeAirport(perDay[idx], p)
      takeFromRemaining(p)
    }
    const chosenCentroid = centroidOf(best.set)
    if (chosenCentroid) coveredCentroids.push(chosenCentroid)
  }
  // 完整天全空是底線：從站最多的天挪同區一站過去；單大景點天補小站填上午
  for (const idx of fullDayIdxs) {
    // 同一天飛進飛出的 1 天行程時間太短不聚攏；只排當地的一日遊是整整一天，照完整天排
    if (parkDayIdx.has(idx) || dayTripDayIdx.has(idx) || (daysCount === 1 && !local)) continue
    if (daySights(idx).length > 0) continue
    let donor = -1
    let donorCount = 2
    for (let i = 0; i < daysCount; i++) {
      if (i !== idx && !parkDayIdx.has(i) && daySights(i).length > donorCount) {
        donor = i
        donorCount = daySights(i).length
      }
    }
    if (donor < 0) continue
    const donorPlaces = perDay[donor]
    for (let i = donorPlaces.length - 1; i >= 0; i--) {
      const p = donorPlaces[i]
      if (isBasePlace(p) || p.category === '知名餐廳' || !allowedOnDay(p, idx)) continue
      if (routeTravel([p], idx) > travelCapForDay(idx) && !wishlistIds.has(p.id)) continue
      donorPlaces.splice(i, 1)
      pushBeforeAirport(perDay[idx], p)
      break
    }
  }

  // 生成時新做的站（住宿附近晚餐卡這類），跟著行程存成自訂站
  const extraPlaces: Place[] = []
  const dinnerPlaceholder = (idx: number): Place | null => {
    const near = nightHotelForDay(idx) || hotelForDay(idx) || [...perDay[idx]].reverse().find((p) => !isBasePlace(p))
    if (!near) return null
    const place: Place = {
      ...near,
      id: `meal-dinner-free-d${idx + 1}`,
      name: '晚餐：住宿附近找吃的',
      localName: undefined,
      localAddress: undefined,
      category: '知名餐廳',
      stayMinutes: 75,
      openHours: '',
      summary: '這附近有名的餐廳前幾天都排過了：回住宿附近找喜歡的店，或點這站換成想吃的餐廳。',
      tips: undefined,
      bookingUrl: undefined,
      tags: ['晚餐'],
      estimatedCostTwd: 0,
    }
    return place
  }
  // ---- 餐食保證：完整天午＋晚、抵達日至少晚餐、回程日視時間早／午餐。
  // 挑店先找餐別標籤對、營業時間對、離當天聚落近的；池子補不上時
  // 用同區市場小吃類站當餐食，再不行誠實標示，不硬塞遠店、不編造店家 ----
  const usedR = new Set<string>(perDay.flat().filter((p) => p.category === '知名餐廳').map((p) => p.id))
  const mealShortfallNotes: Array<string | undefined> = Array.from({ length: daysCount }, () => undefined)
  const openClose = (r: Place) => {
    if (/24\s*小時/.test(r.openHours || '')) return { open: 0, close: 24 * 60 }
    const ranges = openHoursRanges(r.openHours)
    if (!ranges.length) return { open: null as number | null, close: null as number | null }
    return {
      open: Math.min(...ranges.map(([open]) => open)),
      close: Math.max(...ranges.map(([, close]) => close))
    }
  }
  const mealHoursOk = (r: Place, tag: string) => {
    const { open, close } = openClose(r)
    if (tag === '晚餐' && close != null && close < 19 * 60) return false
    if (tag === '午餐' && ((close != null && close < 11 * 60 + 30) || (open != null && open > 12 * 60))) return false
    if (tag === '晚餐' && open != null && open > 18 * 60) return false
    if (tag === '早餐' && open != null && open > 10 * 60 + 30) return false
    return true
  }
  const dayCentroid = (dayPlaces: Place[]) => {
    // 住宿不算進聚落中心：住難波玩京都時中心被住宿拉偏，
    // 午餐會挑到離景點遠、離住宿近的店（嵐山湯豆腐配祇園景點）
    const located = dayPlaces.filter(
      (p) => p.lat && p.lng && !isBasePlace(p)
    )
    return meanLatLng(located)
  }
  const pickRestaurant = (dayPlaces: Place[], tag: string, exclude?: Set<string>, idx = 0) => {
    const center = dayCentroid(dayPlaces)
    const distToCenter = (r: Place) =>
      center ? calculateDistanceKm(center.lat, center.lng, r.lat, r.lng) : 0
    // 咖啡甜點是配角不當正餐（舒芙蕾午餐）：午晚餐都降權，有正餐店就不挑它
    const cafePenalty = (r: Place) =>
      (/cafe|caphe|coffee|咖啡|甜點|鬆餅|蛋糕|冰淇淋|布丁/i.test(`${r.name} ${(r.tags || []).join(' ')}`) ||
        /舒芙蕾/.test(r.summary || '')) &&
      !/拉麵|燒肉|壽司|食堂|定食|丼|鍋|串燒|居酒屋/.test(r.name)
        ? 1
        : 0
    // 一個人旅行優先一人友善（吧台／一人份），帶長輩優先長輩好走的店
    const sceneBonus = (r: Place) =>
      (partySize === 1 && (r.tags || []).includes('一人友善') ? 1 : 0) +
      (members.seniors > 0 && (r.tags || []).includes('長輩好走') ? 1 : 0)
    // 晚餐接在當天最後一站後面吃：挑店要看離最後一站多遠，
    // 只看聚落中心會把晚餐挑回出發區（豐洲玩完回淺草吃晚餐）
    const lastSight = [...dayPlaces].reverse().find((p) => !isBasePlace(p))
    const distScore = (r: Place) =>
      tag === '晚餐' && lastSight
        ? distToCenter(r) + distKm(lastSight, r)
        : distToCenter(r)
    // 餐點種類多元不重複：整趟已排過的料理種類降權（壽喜燒吃兩次、拉麵連三天都不好），
    // 種類從店名/標籤/簡介判斷；同種類只降權不排除，池子小或就近只有那家時照排
    const CUISINES: Array<[string, RegExp]> = [
      ['壽喜燒', /壽喜燒|すき焼き/], ['拉麵', /拉麵|ラーメン|ramen/i], ['燒肉', /燒肉|焼肉|烤肉/],
      ['壽司', /壽司|寿司|sushi/i], ['豬排', /豬排|とんかつ|カツ丼/], ['烏龍麵', /烏龍|うどん/],
      ['蕎麥麵', /蕎麥|そば/], ['天婦羅', /天婦羅|天ぷら|てんぷら/], ['鰻魚', /鰻|うなぎ/],
      ['咖哩', /咖哩|カレー|curry/i], ['丼飯', /丼/], ['鍋物', /鍋|しゃぶ|涮/],
      ['串燒', /串燒|焼き鳥|串かつ|串炸/], ['居酒屋', /居酒屋/], ['海鮮', /海鮮|刺身|生魚片/],
      ['湯飯', /湯飯|국밥/], ['烤腸', /烤腸|곱창|막창/], ['炸雞', /炸雞|치킨/],
      ['冷麵', /冷麵|냉면|밀면/], ['披薩', /披薩|pizza/i], ['漢堡', /漢堡|burger/i],
      ['咖啡甜點', /cafe|coffee|咖啡|甜點|蛋糕/i], ['早餐吐司', /吐司|三明治|法式吐司/],
      ['中式', /中式|中華料理|中華粥|餃子|小籠包|廣東料理/],
    ]
    const cuisineOf = (r: Place) => {
      const text = `${r.name} ${(r.tags || []).join(' ')} ${r.summary || ''}`
      return CUISINES.find(([, re]) => re.test(text))?.[0] || ''
    }
    const usedCuisines = new Set(
      perDay.flat().filter((p) => p.category === '知名餐廳').map(cuisineOf).filter(Boolean)
    )
    const cuisinePenalty = (r: Place) => {
      const c = cuisineOf(r)
      return c && usedCuisines.has(c) && !wishlistIds.has(r.id) ? 1 : 0
    }
    // 同品牌分店整趟只吃一次（謝甜記本店＋貮号店同一天午晚餐都排是重複）
    const usedRestaurantNames = perDay.flat().filter((p) => p.category === '知名餐廳').map((p) => p.name)
    const brandPenalty = (r: Place) =>
      !wishlistIds.has(r.id) && usedRestaurantNames.some((name) => samePlaceName(name, r.name)) ? 1 : 0
    const byRank = (a: Place, b: Place) =>
      cafePenalty(a) - cafePenalty(b) ||
      brandPenalty(a) - brandPenalty(b) ||
      cuisinePenalty(a) - cuisinePenalty(b) ||
      Number(wishlistIds.has(b.id)) - Number(wishlistIds.has(a.id)) ||
      sceneBonus(b) - sceneBonus(a) ||
      distScore(a) - distScore(b)
    const unused = restaurants.filter(
      (r) =>
        allowedOnDay(r, idx) &&
        !usedR.has(r.id) &&
        !exclude?.has(r.id) &&
        mealHoursOk(r, tag) &&
        restaurantAreaOk(r, idx, tag) &&
        // 整趟已有同地點的景點站（廣藏市場景點版＋餐廳版），不要跨天重複排
        !perDay.flat().some(
          (p) =>
            !isBasePlace(p) &&
            p.category !== '知名餐廳' &&
            distKm(p, r) < 0.3 &&
            samePlaceName(p.name, r.name)
        )
    )
    // 離當天聚落太遠的店不硬塞（為一餐跑 30 公里比沒排更糟），交給市場備援／誠實標示；
    // 先用距離篩掉再挑，不要標籤對的那家太遠就整餐放棄、近的備選也不看
    const near = unused.filter((r) => {
      if (wishlistIds.has(r.id)) return true
      // 近郊日午餐在當地吃，不拉回市區（姬路玩完回難波吃午餐）
      if (tag === '午餐' && dayTripDayIdx.has(idx) && center && distToCenter(r) > dayTripLunchKm(dayPlaces)) return false
      // 密集城市一餐跨半個城市（淺草玩完去新宿吃晚餐）比就近找吃的更糟：
      // 距離上限跟城市尺度走，跨城市行程維持 25km
      const dayHotel = hotelForDay(idx)
      // 遠郊日（犬山城這種離住宿 25km 的單點日）：餐廳池都在市區，
      // 回市區吃午/晚餐是順路，不套密集城市距離上限
      const farDayTrip =
        center != null && dayHotel != null &&
        calculateDistanceKm(center.lat, center.lng, dayHotel.lat, dayHotel.lng) > 15
      const capKm = denseCity && !parkDayIdx.has(idx) && !farDayTrip ? 9 : 25
      if (center && distToCenter(r) > capKm) {
        // 晚餐可以回住宿附近吃（奈良一日遊回難波吃晚餐是順路，不是硬塞遠店）
        const nearHotel =
          tag === '晚餐' &&
          [hotelForDay(idx), nightHotelForDay(idx)].some(
            (h) => h != null && distKm(r, h) <= (denseCity ? 3 : 6)
          )
        if (!nearHotel) return false
      }
      // 晚餐接在最後一站後面：離最後一站太遠就是折返/大跳區
      if (denseCity && !parkDayIdx.has(idx) && !farDayTrip && tag === '晚餐' && lastSight && distKm(lastSight, r) > 6) return false
      return true
    })
    const tagged = near.filter((r) => (r.tags || []).includes(tag)).sort(byRank)
    const any = near.sort(byRank)
    // 標了午餐的只有咖啡甜點店時，寧可挑沒標籤的正餐店
    const ranked =
      tagged.length && !(tagged.every((r) => cafePenalty(r) > 0) && any.some((r) => cafePenalty(r) === 0))
        ? tagged
        : any
    if (rng && ranked.length > 1) {
      // 換一組：同級（咖啡、許願池、一人／長輩加分都一樣）又只遠 3 公里內的前四家輪流
      const top = ranked[0]
      const peers = ranked.slice(0, 4).filter(
        (r) =>
          cafePenalty(r) === cafePenalty(top) &&
          wishlistIds.has(r.id) === wishlistIds.has(top.id) &&
          sceneBonus(r) === sceneBonus(top) &&
          distToCenter(r) - distToCenter(top) <= 3
      )
      return peers[Math.floor(rng() * peers.length)] || top
    }
    return ranked[0] || null
  }
  // 午餐插在同一區的兩站中間（大須觀音 → 名古屋站吃飯 → 大須商店街）會回頭，
  // 除非這家店本身就在那一區
  // 為了吃這餐多繞的路（分鐘）
  const detourMinutes = (before: Place | undefined, after: Place | undefined, meal: Place) =>
    before && after ? Math.max(0, travel(before, meal) + travel(meal, after) - travel(before, after)) : 0
  const splitsCluster = (before: Place | undefined, after: Place | undefined, lunch: Place) =>
    Boolean(
      before && after && !isBasePlace(before) && !isBasePlace(after) &&
      distKm(before, after) <= 1 &&
      Math.min(distKm(lunch, before), distKm(lunch, after)) > 1
    )
  const insertLunch = (dayPlaces: Place[], idx: number, lunch: Place) => {
    let startPos = 0
    while (startPos < dayPlaces.length && isBasePlace(dayPlaces[startPos])) startPos++
    const endPos = dayPlaces.length && (dayPlaces[dayPlaces.length - 1].id === airportPlace?.id || dayPlaces[dayPlaces.length - 1].id === departureAirportPlace?.id)
      ? dayPlaces.length - 1
      : dayPlaces.length
    let bestPos = endPos
    let bestScore = Infinity
    for (let pos = startPos; pos <= endPos; pos++) {
      const trial = [...dayPlaces.slice(0, pos), lunch, ...dayPlaces.slice(pos)]
      const tl = timelineOfDay(trial, idx)
      const arr = toMin(tl[pos].arrivalTime, 0)
      const gap = tl[pos].gapMinutesBefore || 0
      const score =
        (arr >= 11 * 60 && arr <= 14 * 60 + 30
          ? Math.abs(arr - 12 * 60)
          : 1000 + Math.abs(arr - 12 * 60)) +
        // 太早到會被標成早餐、不算午餐，額外重罰，不要為了少等空檔排早上
        (arr < 11 * 60 ? (11 * 60 - arr) * 2 : 0) +
        gap * 1.5 +
        (splitsCluster(trial[pos - 1], trial[pos + 1], lunch)
          ? 60 + 1.5 * detourMinutes(trial[pos - 1], trial[pos + 1], lunch)
          : 0) +
        // 近郊日一站一站往前走（鎌倉 → 長谷 → 江之島）：午餐不要先跑到江之島吃再折回長谷
        (dayTripDayIdx.has(idx) ? 1.5 * detourMinutes(trial[pos - 1], trial[pos + 1], lunch) : 0)
      if (score < bestScore) { bestScore = score; bestPos = pos }
    }
    dayPlaces.splice(bestPos, 0, lunch)
  }
  // 餐廳池補不上：同區市場／小吃類景點當這一餐（真實存在的站，不是編店）
  const mealFallbackSight = (dayPlaces: Place[], exclude?: Set<string>, idx = 0) => {
    const center = dayCentroid(dayPlaces)
    return (
      remaining
        .filter((p) => isMealPlace(p) && !isBigSight(p) && !exclude?.has(p.id) && allowedOnDay(p, idx))
        .filter(
          (p) =>
            !perDay.flat().some(
              (q) => q.category === '知名餐廳' && distKm(p, q) < 0.3 && samePlaceName(p.name, q.name)
            )
        )
        .filter((p) => !center || calculateDistanceKm(center.lat, center.lng, p.lat, p.lng) <= (dayTripDayIdx.has(idx) ? dayTripLunchKm(dayPlaces) : denseCity ? 9 : 25))
        .sort(
          (a, b) =>
            (center
              ? calculateDistanceKm(center.lat, center.lng, a.lat, a.lng) -
                calculateDistanceKm(center.lat, center.lng, b.lat, b.lng)
              : 0) || weightOf(b) - weightOf(a)
        )[0] || null
    )
  }
  const addMeal = (dayPlaces: Place[], idx: number, tag: '午餐' | '晚餐') => {
    const meal = pickRestaurant(dayPlaces, tag, undefined, idx)
    if (meal) {
      usedR.add(meal.id)
      if (tag === '午餐') insertLunch(dayPlaces, idx, meal)
      else pushBeforeAirport(dayPlaces, meal)
      return true
    }
    const fallback = mealFallbackSight(dayPlaces, undefined, idx)
    if (fallback) {
      takeFromRemaining(fallback)
      if (tag === '午餐') insertLunch(dayPlaces, idx, fallback)
      else pushBeforeAirport(dayPlaces, fallback)
      return true
    }
    mealShortfallNotes[idx] =
      (mealShortfallNotes[idx] ? `${mealShortfallNotes[idx]}；` : '') +
      `附近餐廳資料不足，${tag}就近找吃的（可點新增站點補上）`
    return false
  }
  perDay.forEach((dayPlaces, idx) => {
    const isFirst = isArrivalDay(idx)
    if (dayTripDayIdx.has(idx)) {
      // 近郊一日遊：午餐在當地吃（池子沒有當地餐廳就誠實標示就近找吃的），
      // 傍晚回市區補晚餐
      if (!addMeal(dayPlaces, idx, '午餐')) {
        mealShortfallNotes[idx] = '午餐在當地找吃的（附近餐廳資料不足，可點新增站點補上）'
      }
      const before = new Set(dayPlaces.map((p) => p.id))
      addMeal(dayPlaces, idx, '晚餐')
      // 近郊區玩得短（有馬泡完湯中午就回市區）：市區那家晚餐會變成下午兩點的「午餐」，
      // 改放住宿附近晚餐卡、17:30 再吃
      const di = dayPlaces.findIndex((p) => !before.has(p.id))
      const placeholder = di >= 0 ? dinnerPlaceholder(idx) : null
      if (placeholder && toMin(timelineOfDay(dayPlaces, idx)[di]?.arrivalTime, 0) < 14 * 60 + 30) {
        const early = dayPlaces[di]
        usedR.delete(early.id)
        if (early.category !== '知名餐廳') remaining = [early, ...remaining]
        dayPlaces[di] = placeholder
        extraPlaces.push(placeholder)
      }
      return
    }
    if (parkDayIdx.has(idx)) {
      // 樂園獨占整天、午餐算園內；傍晚結束回市區補一頓晚餐，不讓晚上全空
      if (timelineEnd(dayPlaces, idx) < 19 * 60) addMeal(dayPlaces, idx, '晚餐')
      return
    }
    if (isReturnDay(idx)) {
      if (templateMealsByDay.has(idx)) return
      // 回程日餐食優先於小景點；到機場目標提早半小時，不壓最晚界線
      const mealTag = depMin >= 17 * 60 ? '午餐' : '早餐'
      const tried = new Set<string>()
      const fitsAirport = (trial: Place[]) => timelineEnd(trial, idx) <= airportTarget
      let placed = false
      for (let tries = 0; tries < restaurants.length && !placed; tries++) {
        const meal = pickRestaurant(dayPlaces, mealTag, tried, idx)
        if (!meal) break
        tried.add(meal.id)
        const afterHotel = dayPlaces.findIndex((p) => !isBasePlace(p))
        const insertAt = afterHotel >= 0 ? afterHotel : dayPlaces.length - (airportPlace ? 1 : 0)
        // 午餐照時段插（中午前後），不要排在退房後第一站、09:50 就被標成早餐
        const lunchTrial = [...dayPlaces]
        if (mealTag === '午餐') insertLunch(lunchTrial, idx, meal)
        const trials = [
          ...(mealTag === '午餐' ? [lunchTrial] : []),
          [...dayPlaces.slice(0, insertAt), meal, ...dayPlaces.slice(insertAt)],
          // 只剩一餐的 trial 會把整天景點換掉：範本回程日（大阪城＋博物館＋梅田）
          // 排法已定，午餐塞不下就機場吃，不要為一餐刪光範本站
          ...(dayPlaces.some((p) => templateSeededIds.has(p.id))
            ? []
            : [[
                ...dayPlaces.filter((p) => isBasePlace(p) && p.id !== airportPlace?.id),
                meal,
                ...(airportPlace ? [airportPlace] : [])
              ]])
        ]
        for (const trial of trials) {
          if (fitsAirport(trial)) {
            usedR.add(meal.id)
            dayPlaces.splice(0, dayPlaces.length, ...trial)
            placed = true
            break
          }
        }
      }
      if (!placed) {
        mealShortfallNotes[idx] = '回程時間比較緊，建議在機場吃，或提早出發在住宿附近吃'
      }
      return
    }
    // 抵達日：入境＋進城＋放行李後 13:30 前就能出門，先吃午餐再玩
    const wantLunch = !isFirst || arrMin + arrivalBufferMin <= 13 * 60 + 30
    // 抵達日晚餐要吃得完：放完行李已過 20:00 就不硬排（收尾刪掉還浪費餐廳池）
    const wantDinner = !isFirst || arrMin + arrivalBufferMin <= 20 * 60
    // 屋台街／夜市這類美食景點本身就是一餐：傍晚排了就不要 20 分後再接一頓晚餐
    const hasFoodSightMeal = dayPlaces.some(
      (p) =>
        p.category !== '知名餐廳' &&
        /屋台|夜市/.test(p.name)
    )
    const tplMeals = templateMealsByDay.get(idx)
    if (wantLunch && !tplMeals?.has('lunch')) addMeal(dayPlaces, idx, '午餐')
    if (wantDinner && !hasFoodSightMeal && !tplMeals?.has('dinner')) addMeal(dayPlaces, idx, '晚餐')
  })

  // 早餐具名：完整天早上要有店家，不要只有「住宿附近找吃的」或整段空白。
  // 只挑標了「早餐」的真店（24 小時拉麵不是早餐），離住宿或第一站近的優先；
  // 提早出門吃，塞不下（午餐被擠晚、結束超時）就不硬排，也不編造店家。
  perDay.forEach((dayPlaces, idx) => {
    if (idx === 0 || isReturnDay(idx) || parkDayIdx.has(idx) || dayTripDayIdx.has(idx)) return
    if (templateMealsByDay.has(idx)) return
    // 只在密集城市大眾運輸、且當天本來就有餘裕時排：北海道這種長距離天
    // 硬塞早餐會把午餐與夜景擠掉，得不償失
    if (!denseCity || mode !== 'transit') return
    if (timelineEnd(dayPlaces, idx) > 20 * 60 + 30) return
    const firstSight = dayPlaces.find((p) => !isBasePlace(p))
    if (!firstSight) return
    const hotel = hotelForDay(idx)
    const candidates = restaurants
      .filter(
        (r) =>
          (r.tags || []).includes('早餐') &&
          !usedR.has(r.id) &&
          allowedOnDay(r, idx) &&
          mealHoursOk(r, '早餐') &&
          !dayPlaces.some((p) => p.id === r.id) &&
          // 同品牌分店整趟只吃一次（晚餐排了謝甜記本店，早餐不要再排貮号店）
          !perDay.flat().some((p) => p.category === '知名餐廳' && samePlaceName(p.name, r.name))
      )
      .map((r) => ({
        r,
        d: Math.min(hotel ? distKm(hotel, r) : 99, distKm(firstSight, r))
      }))
      .filter(({ d }) => d <= (denseCity ? 6 : 12))
      .sort((a, b) => a.d - b.d)
    for (const { r } of candidates.slice(0, 4)) {
      const insertAt = dayPlaces.findIndex((p) => !isBasePlace(p))
      const trial = [...dayPlaces.slice(0, insertAt), r, ...dayPlaces.slice(insertAt)]
      const prevStart = dayStartTimes[idx]
      // 提早出門：早餐約 08:00–09:00 吃，不擠掉原本景點時間
      const startMin = Math.max(7 * 60, (prevStart ? toMin(prevStart) : 9 * 60 + 30) - 90)
      dayStartTimes[idx] =
        `${String(Math.floor(startMin / 60)).padStart(2, '0')}:${String(startMin % 60).padStart(2, '0')}`
      const tl = timelineOfDay(trial, idx)
      const arr = toMin(tl[insertAt]?.arrivalTime, 0)
      const end = timelineEnd(trial, idx)
      const lunchIdx = trial.findIndex(
        (p, i) => i > insertAt && p.category === '知名餐廳' && toMin(tl[i]?.arrivalTime, 0) >= 10 * 60 + 30
      )
      const lunchArr = lunchIdx >= 0 ? toMin(tl[lunchIdx]?.arrivalTime, 0) : null
      const { open } = openClose(r)
      if (
        arr >= 6 * 60 + 30 &&
        arr <= 10 * 60 &&
        (open == null || arr >= open - 5) &&
        end <= 21 * 60 &&
        (lunchArr == null || lunchArr <= 13 * 60 + 30)
      ) {
        dayPlaces.splice(insertAt, 0, r)
        // 早餐吃 45 分就走，不要用餐廳預設停留把上午吃掉
        const shifted: Record<number, number> = {}
        for (const [k, v] of Object.entries(dayStayOverrides[idx] || {})) {
          shifted[Number(k) >= insertAt ? Number(k) + 1 : Number(k)] = v
        }
        shifted[insertAt] = 45
        dayStayOverrides[idx] = shifted
        usedR.add(r.id)
        return
      }
      dayStartTimes[idx] = prevStart
    }
  })

  const assignedBeforeFinalize = new Set(perDay.flat().map((p) => p.id))
  for (let i = 0; i < perDay.length; i++) {
    perDay[i] = finalizeDay(perDay[i], i)
  }
  // 收尾刪掉的景點還回池子（排前面，維持原本優先序），補站時還有機會排到別天
  {
    const kept = new Set(perDay.flat().map((p) => p.id))
    const dropped = sights.filter((p) => assignedBeforeFinalize.has(p.id) && !kept.has(p.id) && !chosenParks.includes(p))
    remaining = [...dropped, ...remaining.filter((p) => !dropped.includes(p))]
  }
  // 收尾可能把排進去的餐廳刪掉（超時／衝突），被刪的店要還回池子，
  // 不然品質驗收補餐時會以為在庫店都用完了（沖繩本部牧場被刪後整趟消失）
  usedR.clear()
  for (const dayPlaces of perDay) {
    for (const p of dayPlaces) if (p.category === '知名餐廳') usedR.add(p.id)
  }

  // ---- 品質驗收：完整天景點＋午晚餐＋不過空、移動不超警告線、
  // 結束＋返宿不超過 22:00；不達標同區補站／換站／減站 ----
  const statsFor = (places: Place[], idx: number) => {
    const overrides = generatedMealOverrides(places, idx, flight, stayOverridesOf(idx), dayStartTimes[idx])
    // 驗收時間軸含晚餐指定開始（17:00/17:30 留空檔），與規劃器顯示同一套，
    // 不要生成算沒超時、顯示被空檔推到 22:00 後
    const tl = timelineOfDay(places, idx, stayOverridesOf(idx), overrides.stopStartOverrides)
    const labels = places.map((p, i) => {
      if (!tl[i] || (p.category !== '知名餐廳' && p.category !== '美食商圈')) return null
      const startText = overrides.stopStartOverrides?.[i] || tl[i].arrivalTime
      return inferStopMealLabel(p, toMin(startText, 0), overrides.stopMealOverrides?.[i])
    })
    let segmentTravel = 0
    for (let i = 0; i < places.length - 1; i++) segmentTravel += travel(places[i], places[i + 1])
    const last = places[places.length - 1]
    const returnTravel =
      nightHotelForDay(idx) && last && !isBasePlace(last) ? travel(last, nightHotelForDay(idx)!) : 0
    const endText = isAirportId(last?.id) ? tl[tl.length - 1]?.arrivalTime : tl[tl.length - 1]?.departTime
    const end = endText ? toMin(endText, 0) : 0
    // 晚餐前的空檔（含晚餐指定 17:30 開始造成的等待）：下午太早排完會整段空著
    const dinnerIdx = labels.lastIndexOf('晚餐')
    const dinnerGap =
      dinnerIdx > 0 && tl[dinnerIdx] && tl[dinnerIdx - 1]
        ? toMin(overrides.stopStartOverrides?.[dinnerIdx] || tl[dinnerIdx].arrivalTime, 0) -
          toMin(tl[dinnerIdx - 1].departTime, 0) -
          travel(places[dinnerIdx - 1], places[dinnerIdx])
        : 0
    return {
      dinnerIdx,
      dinnerGap,
      sights: places.filter((p) => !isBasePlace(p) && p.category !== '知名餐廳').length,
      meals: places.filter((p) => p.category === '知名餐廳').length,
      labels,
      hasLunch: labels.includes('午餐'),
      hasDinner: labels.includes('晚餐'),
      end,
      segmentTravel,
      endWithReturn: end + returnTravel
    }
  }
  const dayStats = (idx: number) => statsFor(perDay[idx], idx)
  // ---- 必去救回：收尾把必去站刪掉（例如抵達日太滿），後面補站只補「有空位」的天，
  // 其他完整天都排滿就永遠回不來（東京 5 天勾 teamLab 沒排進去）。
  // 挑離它最近的天放回去；放不下就從權重最低的非必去景點開始換掉（換下的還回池子）。
  // 午晚餐不能被擠掉、不能過 22:00；都放不下才交給最後「沒排進去」的說明 ----
  for (const wish of remaining.filter((q) => wishlistIds.has(q.id) && !chosenParks.includes(q))) {
    if (perDay.some((d) => d.some((q) => q.id === wish.id))) continue
    const candidateDays = Array.from({ length: daysCount }, (_, i) => i)
      .filter((i) => !isReturnDay(i) && !parkDayIdx.has(i) && !dayTripDayIdx.has(i) && allowedOnDay(wish, i))
      .sort((a, b) => minDistToSet(wish, daySights(a)) - minDistToSet(wish, daySights(b)))
    let placed = false
    for (const idx of candidateDays) {
      const before = dayStats(idx)
      const prevOverrides = dayStayOverrides[idx]
      const dinnerStop = before.dinnerIdx >= 0 ? perDay[idx][before.dinnerIdx] : null
      // 依序多換掉一個（0 個、最低 1 個、最低 2 個…），長停留的遠站（橫濱 4 小時）要騰出夠多時間
      const swappable = perDay[idx]
        .filter((q) => !isBasePlace(q) && q.category !== '知名餐廳' && !wishlistIds.has(q.id) && !chosenParks.includes(q))
        .sort((a, b) => weightOf(a) - weightOf(b))
      for (let k = 0; k <= swappable.length && !placed; k++) {
        const drops = swappable.slice(0, k)
        const base = perDay[idx].filter((q) => !drops.includes(q))
        // 插入位置：先試晚餐前，再試其他位置（遠站放午餐前後才不會拖過 22:00、午餐也不會被推到早上）
        const dinnerAt = dinnerStop ? base.indexOf(dinnerStop) : -1
        const firstFree = base.findIndex((q) => !isBasePlace(q))
        const positions = [...new Set([dinnerAt, ...base.map((_, i) => i), base.length])]
          .filter((i) => i >= 0 && (firstFree < 0 || i >= firstFree))
        for (const pos of positions) {
          const trial = [...base]
          trial.splice(pos, 0, wish)
          const fin = finalizeDay(trial, idx, perDay[idx])
          const after = statsFor(fin, idx)
          if (
            fin.some((q) => q.id === wish.id) &&
            (!before.hasLunch || after.hasLunch) &&
            (!before.hasDinner || after.hasDinner) &&
            after.endWithReturn <= 22 * 60
          ) {
            perDay[idx] = fin
            takeFromRemaining(wish)
            if (drops.length) remaining = [...drops, ...remaining.filter((q) => !drops.includes(q))]
            placed = true
            break
          }
          dayStayOverrides[idx] = prevOverrides
        }
      }
      if (placed) break
    }
  }
  for (let idx = 0; idx < daysCount; idx++) {
    const isFirst = isArrivalDay(idx)
    if (isReturnDay(idx)) continue
    if (parkDayIdx.has(idx) && perDay[idx].some((p) => chosenParks.includes(p))) continue
    if (dayTripDayIdx.has(idx)) continue
    // 範本日排法已定，不回填補站擠掉範本站（餐食在範本內）
    if (perDay[idx].some((p) => templateSeededIds.has(p.id))) continue
    const tried = new Set<string>()
    const slotRetry = new Set<string>()
    for (let guard = 0; guard < 8; guard++) {
      const stats = dayStats(idx)
      const needMeal = isFirst ? !stats.hasDinner : !stats.hasLunch || !stats.hasDinner
      const needSight = isFirst
        ? stats.sights < 2 && stats.end < 18 * 60
        : stats.sights < 2 || stats.end < 17 * 60 ||
          // 完整天晚餐前空 1.5 小時以上：補一站，不要下午整段空白
          (stats.dinnerGap >= 90 && stats.sights < maxFullSights)
      if (!needMeal && !needSight) break
      const anchor = [...perDay[idx]].reverse().find((p) => !isBasePlace(p)) || hotelForDay(idx)
      const distToAnchor = (p: Place) => (anchor ? distKm(anchor, p) : 0)
      let candidate: Place | null = null
      if (needMeal) {
        const tag = !isFirst && !stats.hasLunch ? '午餐' : '晚餐'
        candidate = pickRestaurant(perDay[idx], tag, tried, idx) || mealFallbackSight(perDay[idx], tried, idx)
        // 餐廳補不到（之後會放「住宿附近找吃的」）但景點不夠：照樣補景點，
        // 不要整天停在一個景點（夜景／朝市被移出這天後下午整段空著）
        if (!candidate && !needSight) break
      }
      const forMeal = candidate != null
      if (!candidate) {
        const hasBig = perDay[idx].some((p) => !isBasePlace(p) && isBigSight(p))
        candidate =
          remaining
            .filter((p) => !tried.has(p.id) && allowedOnDay(p, idx))
            // 整趟已有同地點餐廳站時，景點版不要再補進來（廣藏市場雙筆）
            .filter(
              (p) =>
                !perDay.flat().some(
                  (q) =>
                    q.category === '知名餐廳' && distKm(p, q) < 0.3 && samePlaceName(p.name, q.name)
                )
            )
            .filter((p) => !(hasBig && isBigSight(p)))
            // 只是補晚餐前的空檔：停留不要比空檔長太多（1.5 小時空檔不塞 3 小時商店街）
            .filter((p) => !(stats.sights > 0 && stats.end >= 17 * 60 && (p.stayMinutes || 90) > stats.dinnerGap + 30))
            .filter((p) => !(isFirst && arrMin >= 12 * 60 && travelFromHotel(p) > 30))
            .filter(
              (p) =>
                stats.sights === 0 ||
                minDistToSet(p, daySights(idx)) <= 22 ||
                // 晚餐前補站：離晚餐那家近也算順路（郊區景點玩完回市區吃晚餐）
                (stats.dinnerGap >= 90 && anchor != null && distKm(anchor, p) <= 5)
            )
            .filter((p) => routeTravel([...daySights(idx), p], idx) <= travelCapForDay(idx) + 15)
            .sort((a, b) => minDistToSet(a, daySights(idx)) - minDistToSet(b, daySights(idx)) || distToAnchor(a) - distToAnchor(b) || weightOf(b) - weightOf(a))[0] || null
        if (!candidate) break
      }
      tried.add(candidate.id)
      if (bestTimeOf(candidate) === 'evening') slotRetry.add(candidate.id)
      const trial = [...perDay[idx]]
      if (candidate.category === '知名餐廳' && !stats.hasLunch && !isFirst) {
        insertLunch(trial, idx, candidate)
      } else if (candidate.category !== '知名餐廳' && stats.hasDinner) {
        // 補在晚餐前（不是第一家餐廳前，那是午餐）
        const dinnerIdx = stats.dinnerIdx
        if (dinnerIdx >= 0) trial.splice(dinnerIdx, 0, candidate)
        else pushBeforeAirport(trial, candidate)
      } else {
        pushBeforeAirport(trial, candidate)
      }
      const prevOverrides = dayStayOverrides[idx]
      const finalized = finalizeDay(trial, idx, perDay[idx])
      const afterSights = finalized.filter(
        (p) => !isBasePlace(p) && p.category !== '知名餐廳'
      ).length
      const afterMeals = finalized.filter((p) => p.category === '知名餐廳').length
      const afterStats = statsFor(finalized, idx)
      const mealGained =
        (afterStats.hasLunch && !stats.hasLunch) || (afterStats.hasDinner && !stats.hasDinner)
      const improved =
        finalized.some((p) => p.id === candidate!.id) &&
        (forMeal
          ? mealGained
          : (afterSights > stats.sights || afterMeals > stats.meals) &&
            // 補站不能擠掉原本的午晚餐，也不能補到移動超警告線或過 22:00（之後減站會刪別站）
            (!stats.hasLunch || afterStats.hasLunch) &&
            (!stats.hasDinner || afterStats.hasDinner) &&
            (afterStats.segmentTravel < DAY_TRAVEL_WARNING_MINUTES || afterStats.segmentTravel <= stats.segmentTravel) &&
            afterStats.endWithReturn <= 22 * 60)
      if (improved) {
        perDay[idx] = finalized
        if (candidate.category === '知名餐廳') usedR.add(candidate.id)
        else takeFromRemaining(candidate)
        // 夜景站早先試過、因為當天太早排完（下午兩點就結束）被拿掉：補了別站後再給一次機會
        for (const id of slotRetry) tried.delete(id)
        slotRetry.clear()
        if (forMeal) mealShortfallNotes[idx] = undefined
      } else if (forMeal) {
        // 餐廳在庫卻塞不進去，通常是當天景點排太滿把晚餐擠掉：
        // 拿掉權重最低的一個景點換這一餐（完整天至少留一個景點），
        // 不要只試下一家店、最後整餐放棄
        const tag = !isFirst && !stats.hasLunch ? '午餐' : '晚餐'
        const removableSights = perDay[idx]
          .filter(
            (p) =>
              !isBasePlace(p) &&
              p.category !== '知名餐廳' &&
              !chosenParks.includes(p) &&
              !wishlistIds.has(p.id) &&
              !templateSeededIds.has(p.id)
          )
          .sort((a, b) => weightOf(a) - weightOf(b))
        let swapped = false
        for (const drop of removableSights) {
          if (stats.sights <= 1) break
          const trial = perDay[idx].filter((p) => p.id !== drop.id)
          if (tag === '午餐') insertLunch(trial, idx, candidate)
          else pushBeforeAirport(trial, candidate)
          const fin = finalizeDay(trial, idx, perDay[idx])
          const after = statsFor(fin, idx)
          const gotMeal = tag === '午餐' ? after.hasLunch : after.hasDinner
          if (gotMeal && fin.some((p) => p.id === candidate!.id) && after.sights >= 1) {
            perDay[idx] = fin
            if (candidate.category === '知名餐廳') usedR.add(candidate.id)
            else takeFromRemaining(candidate)
            mealShortfallNotes[idx] = undefined
            swapped = true
            break
          }
          dayStayOverrides[idx] = prevOverrides
        }
        if (!swapped) dayStayOverrides[idx] = prevOverrides
      } else {
        dayStayOverrides[idx] = prevOverrides
      }
    }
  }
  // ---- 回程日補站：傍晚起飛、上午就排完時，到機場前還空一大段，
  // 就近補小站填到去機場前；補了會趕不上飛機或擠掉午餐就不補 ----
  if (edgeDays && !perDay[daysCount - 1].some((p) => templateSeededIds.has(p.id))) {
    const idx = daysCount - 1
    const mealCountOf = (list: Place[]) => list.filter((p) => p.category === '知名餐廳' || p.id.startsWith('meal-')).length
    // 沒有機場站（自訂城市機場座標未查證）時，結束時間要再扣去機場的路
    const endLimit = departureAirportPlace ? airportTarget : airportTarget - 30
    const tried = new Set<string>()
    for (let guard = 0; guard < 4; guard++) {
      const stats = dayStats(idx)
      if (stats.end <= 0 || endLimit - stats.end < 90) break
      const anchor = [...perDay[idx]].reverse().find((p) => !isBasePlace(p)) || hotelForDay(idx)
      const candidate =
        remaining
          .filter((p) => !tried.has(p.id) && allowedOnDay(p, idx))
          .filter((p) => !isBigSight(p) && (p.stayMinutes || 90) <= 120)
          .filter(
            (p) =>
              !perDay.flat().some(
                (q) => q.category === '知名餐廳' && distKm(p, q) < 0.3 && samePlaceName(p.name, q.name)
              )
          )
          .filter(
            (p) =>
              wishlistIds.has(p.id) ||
              travelFromHotel(p, idx) <= 40 ||
              (anchor != null && distKm(anchor, p) <= 3)
          )
          .sort(
            (a, b) =>
              (anchor ? distKm(anchor, a) - distKm(anchor, b) : 0) || weightOf(b) - weightOf(a)
          )[0] || null
      if (!candidate) break
      tried.add(candidate.id)
      const prevOverrides = dayStayOverrides[idx]
      const trial = [...perDay[idx]]
      pushBeforeAirport(trial, candidate)
      const fin = finalizeDay(trial, idx, perDay[idx])
      const after = statsFor(fin, idx)
      if (
        fin.some((p) => p.id === candidate.id) &&
        after.sights > stats.sights &&
        after.end <= endLimit &&
        (!stats.hasLunch || after.hasLunch) &&
        // 補小站不能擠掉已排的餐，也不能讓移動超過警告線（不然下一步減站會把餐刪掉：
        // 濟州 21:00 起飛補了城山日出峰，減站刪掉的是午餐）
        mealCountOf(fin) >= mealCountOf(perDay[idx]) &&
        (after.segmentTravel < DAY_TRAVEL_WARNING_MINUTES || after.segmentTravel <= stats.segmentTravel)
      ) {
        perDay[idx] = fin
        takeFromRemaining(candidate)
      } else {
        dayStayOverrides[idx] = prevOverrides
      }
    }
  }
  // 回填後仍缺餐：誠實標示缺哪一餐（池子真的不夠時不硬塞遠店、不編造）
  for (let idx = 0; idx < daysCount; idx++) {
    if (isReturnDay(idx)) continue
    if (parkDayIdx.has(idx) || dayTripDayIdx.has(idx)) continue
    const stats = dayStats(idx)
    // 範本明標的餐（outlet 美食街午餐、河口湖餺飥午餐）時段被長移動擠偏也算有餐，
    // 不要再誤報「就近找吃的」
    const tplMeals = templateMealsByDay.get(idx)
    const missing = [
      ...(idx > 0 && !stats.hasLunch && !tplMeals?.has('lunch') ? ['午餐'] : []),
      ...(!stats.hasDinner && !tplMeals?.has('dinner') ? ['晚餐'] : [])
    ]
    if (missing.length) {
      mealShortfallNotes[idx] = `附近餐廳資料不足，${missing.join('、')}就近找吃的（可點新增站點補上）`
    } else if (mealShortfallNotes[idx]?.includes('附近餐廳資料不足')) {
      mealShortfallNotes[idx] = undefined
    }
  }
  // 減站：移動超警告線或結束＋返宿超過 22:00，先拿掉離聚落最遠的非口袋景點
  for (let idx = 0; idx < daysCount; idx++) {
    if (dayTripDayIdx.has(idx)) continue
    const isLast = isReturnDay(idx)
    for (let guard = 0; guard < 6; guard++) {
      const stats = dayStats(idx)
      const isMoveDay = nightHotelForDay(idx)?.id !== hotelForDay(idx)?.id
      const overTravel = !isMoveDay && stats.segmentTravel >= DAY_TRAVEL_WARNING_MINUTES
      const overEnd = !isLast && stats.endWithReturn > 22 * 60
      const overAirport = isLast && stats.end > airportDeadline - 15
      if (!overTravel && !overEnd && !overAirport) break
      // 減站優先刪離聚落最遠的站（餐廳也算：為一餐跑太遠就換掉那餐），
      // 但完整天至少留一個景點，不要刪到只剩餐廳
      const sightCount = daySights(idx).length
      const removable = perDay[idx]
        .map((p, i) => ({ p, i }))
        .filter(
          ({ p, i }) =>
            !isBasePlace(p) &&
            !chosenParks.includes(p) &&
            !wishlistIds.has(p.id) &&
            !templateSeededIds.has(p.id) &&
            (p.category === '知名餐廳' || sightCount > 1 || isLast) &&
            // 完整天唯一一頓午餐／晚餐不要在減站時被刪掉，寧可刪景點
            !(
              !isLast &&
              idx > 0 &&
              ((stats.labels[i] === '午餐' &&
                stats.labels.filter((l) => l === '午餐').length === 1) ||
                (stats.labels[i] === '晚餐' &&
                  stats.labels.filter((l) => l === '晚餐').length === 1))
            )
        )
      if (!removable.length) break
      // 回程日只剩一餐時先減景點，不要把唯一一餐減掉
      if (isLast) {
        const meals = removable.filter(({ p }) => p.category === '知名餐廳' || p.id.startsWith('meal-'))
        const others = removable.filter((r) => !meals.includes(r))
        const mealsOnDay = perDay[idx].filter((p) => p.category === '知名餐廳' || p.id.startsWith('meal-')).length
        if (mealsOnDay <= 1 && others.length) removable.splice(0, removable.length, ...others)
      }
      const center = dayCentroid(perDay[idx])
      removable.sort((a, b) => {
        const da = center ? calculateDistanceKm(center.lat, center.lng, a.p.lat, a.p.lng) : 0
        const db = center ? calculateDistanceKm(center.lat, center.lng, b.p.lat, b.p.lng) : 0
        return db - da
      })
      const trial = perDay[idx].filter((_, i) => i !== removable[0].i)
      perDay[idx] = finalizeDay(trial, idx, perDay[idx])
    }
  }
  // 回程日到機場時間校準：生成目標是提早 15–30 分緩衝（不壓線），
  // 提早超過半小時就會被規劃器提示「太早了、可以多玩」——自己生成的
  // 行程不要自己跳提示。太早到就把回程日開跑往後挪到約提早 20 分，
  // 上午多睡一點／慢慢吃早餐，不要在機場空等；但早餐不挪到太晚、
  // 開跑不挪過 10:30，挪完再驗一次不壓線才採用。
  if (daysCount > 1 && airportPlace && flight?.departureTime) {
    const idx = daysCount - 1
    const stats = dayStats(idx)
    const targetEnd = airportDeadline - 20
    if (stats.end > 0 && stats.end < airportDeadline - 30) {
      const tl = timelineOfDay(perDay[idx], idx)
      const firstStopIdx = perDay[idx].findIndex((p) => !isBasePlace(p))
      const firstStop = firstStopIdx >= 0 ? perDay[idx][firstStopIdx] : null
      const firstArrival = firstStopIdx >= 0 && tl[firstStopIdx] ? toMin(tl[firstStopIdx].arrivalTime, 0) : 0
      // 早餐最晚 10:30 開始、午餐最晚 12:30、一般景點最晚 11:30
      const firstStopCap = !firstStop
        ? Infinity
        : firstStop.category === '知名餐廳'
          ? depMin >= 17 * 60 ? 12 * 60 + 30 : 10 * 60 + 30
          : 11 * 60 + 30
      const currentStart = dayStartTimes[idx] ? toMin(dayStartTimes[idx]) : 9 * 60 + 30
      const shift = Math.min(
        targetEnd - stats.end,
        firstStopCap - firstArrival,
        10 * 60 + 30 - currentStart
      )
      if (shift >= 10) {
        const prevStart = dayStartTimes[idx]
        const newStart = currentStart + shift
        dayStartTimes[idx] =
          `${String(Math.floor(newStart / 60)).padStart(2, '0')}:${String(newStart % 60).padStart(2, '0')}`
        // 挪完驗證：到機場仍提早至少 15 分才採用，否則還原（不壓線優先）
        if (dayStats(idx).end > airportDeadline - 15) dayStartTimes[idx] = prevStart
      }
    }
  }

  // Base 站序與停留最後校準（防回歸）：不管前面哪一步排序／回填／減站，
  // 抵達日一定是機場（入境 60 分）→ 住宿放行李（30 分）→ 其他站，
  // 其他天住宿在最前、回程機場在最後；住宿早上準備 15 分。
  // 曾出現住宿被排到抵達日最後、入境只剩 45 分的生成結果，這裡強制拉回。
  perDay.forEach((dayPlaces, idx) => {
    const airport = dayPlaces.find((p) => p.id === airportPlace?.id || p.id === departureAirportPlace?.id)
    const startHotel = hotelForDay(idx)
      ? dayPlaces.find((p) => p.id === hotelForDay(idx)!.id)
      : undefined
    const nightHotel =
      nightHotelForDay(idx) && nightHotelForDay(idx)!.id !== hotelForDay(idx)?.id
        ? dayPlaces.find((p) => p.id === nightHotelForDay(idx)!.id)
        : undefined
    const rest = dayPlaces.filter(
      (p) => p !== airport && p !== startHotel && p !== nightHotel
    )
    const farFirstNight =
      idx === 0 && templateSeededIds.size > 0 && airport && startHotel &&
      calculateDistanceKm(airport.lat, airport.lng, startHotel.lat, startHotel.lng) > 25
    const ordered =
      idx === 0 && daysCount > 1
        ? farFirstNight
          ? [...(airport ? [airport] : []), ...rest, ...(startHotel ? [startHotel] : [])]
          : [...(airport ? [airport] : []), ...(startHotel ? [startHotel] : []), ...rest]
        : [
            ...(startHotel ? [startHotel] : []),
            ...rest,
            ...(nightHotel ? [nightHotel] : []),
            ...(airport && idx === daysCount - 1 ? [airport] : [])
          ]
    // 停留覆寫以 id 對應重排，base 停留強制校準、其他站保留原覆寫
    const prevById = new Map<string, number>()
    const prev = dayStayOverrides[idx]
    if (prev) {
      for (const [k, v] of Object.entries(prev)) {
        const p = dayPlaces[Number(k)]
        if (p && v > 0) prevById.set(p.id, v)
      }
    }
    const next: Record<number, number> = {}
    ordered.forEach((p, i) => {
      if (airport && p.id === airport.id && idx === 0) next[i] = IMMIGRATION_MIN
      else if (nightHotel && p.id === nightHotel.id) next[i] = LUGGAGE_DROP_MIN
      else if (startHotel && p.id === startHotel.id) {
        next[i] =
          idx === 0 && daysCount > 1
            ? airport
              ? LUGGAGE_DROP_MIN
              : arrivalBufferMin
            : MORNING_PREP_MIN
      } else if (prevById.has(p.id)) next[i] = prevById.get(p.id)!
    })
    perDay[idx] = ordered
    dayStayOverrides[idx] = Object.keys(next).length ? next : undefined
  })

  // 早到等開門自己解：最後校準把住宿停留拉回 15 分後，樂園 09:31 到、10:00 開
  // 會變成營業衝突警告。差 60 分內就順延（第一站延後出門、其他站前一站多留），
  // 順延後超過 22:00 或趕不上去機場就還原，留給使用者看。
  const openMinOf = (p: Place): number | null => {
    if (/24\s*小時/.test(p.openHours || '')) return null
    const ranges = openHoursRanges(p.openHours)
    if (!ranges.length) return null
    const open = Math.min(...ranges.map(([o]) => o))
    return open > 0 ? open : null
  }
  const minutesToHhmm = (min: number) =>
    `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
  for (let idx = 0; idx < daysCount; idx++) {
    if (dayTripDayIdx.has(idx)) continue
    const isLast = isReturnDay(idx)
    for (let guard = 0; guard < 6; guard++) {
      const places = perDay[idx]
      const tl = timelineOfDay(places, idx)
      const early = places.findIndex((p, i) => {
        if (i === 0 || isBasePlace(p) || !tl[i]) return false
        // 樂園開園前排隊是刻意的，不要順延出門把早到排隊「修」掉
        if (isThemeParkPlace(p)) return false
        const open = openMinOf(p)
        if (open == null) return false
        const diff = open - toMin(tl[i].arrivalTime, 0)
        return diff > 0 && diff <= 60
      })
      if (early < 0) break
      const diff = openMinOf(places[early])! - toMin(tl[early].arrivalTime, 0)
      const prevStart = dayStartTimes[idx]
      const prevOverrides = dayStayOverrides[idx] ? { ...dayStayOverrides[idx] } : undefined
      const prev = places[early - 1]
      if (early === 1 && isBasePlace(prev) && idx > 0) {
        // 第一站就早到：晚點出門，不要在住宿卡多塞等待時間
        const start = dayStartTimes[idx] ? toMin(dayStartTimes[idx]) : 9 * 60 + 30
        dayStartTimes[idx] = minutesToHhmm(start + diff)
      } else {
        const stay = dayStayOverrides[idx]?.[early - 1] ?? prev.stayMinutes ?? 60
        dayStayOverrides[idx] = { ...(dayStayOverrides[idx] || {}), [early - 1]: stay + diff }
      }
      const stats = dayStats(idx)
      const tooLate = isLast
        ? stats.end > airportDeadline - 15
        : stats.endWithReturn > 22 * 60
      if (tooLate) {
        dayStartTimes[idx] = prevStart
        dayStayOverrides[idx] = prevOverrides
        break
      }
    }
  }

  // ---- 餐點時段修正（最後一道）：前面的最順排序、補站、減站、開門順延會把午餐
  // 擠到長景點後面（犬山城後 15:56 吃午餐、17:01 又吃晚餐），或同一天排兩頓晚餐；
  // 餐廳池用完時完整天整晚沒晚餐。這裡依最終時間軸把餐點挪回對的時段，
  // 真的沒店了就放一張「住宿附近找吃的」晚餐卡，不讓晚上空白、也不編造店家 ----
  const remapStay = (from: Place[], to: Place[], ov?: Record<number, number>) => {
    if (!ov) return undefined
    const byId = new Map<string, number>()
    for (const [k, v] of Object.entries(ov)) {
      const p = from[Number(k)]
      if (p) byId.set(p.id, v)
    }
    const next: Record<number, number> = {}
    to.forEach((p, i) => {
      if (byId.has(p.id)) next[i] = byId.get(p.id)!
    })
    return Object.keys(next).length ? next : undefined
  }
  const startsOf = (places: Place[], idx: number) => {
    const ov = generatedMealOverrides(places, idx, flight, stayOverridesOf(idx), dayStartTimes[idx])
    const tl = timelineOfDay(places, idx, stayOverridesOf(idx), ov.stopStartOverrides)
    return places.map((_, i) => (tl[i] ? toMin(ov.stopStartOverrides?.[i] || tl[i].arrivalTime, 0) : 0))
  }
  const endFits = (stats: ReturnType<typeof statsFor>, idx: number) =>
    isReturnDay(idx)
      ? !flight?.departureTime || stats.end <= (departureAirportPlace ? airportDeadline - 15 : airportTarget)
      : stats.endWithReturn <= 22 * 60
  const opensBy = (p: Place, arr: number) => {
    const open = openMinOf(p)
    return open == null || arr >= open
  }
  /** 把 r 挪到午餐時段（11:00–14:30 開始）最順的位置；挪不動回 false，原樣不變 */
  const moveToLunchSlot = (idx: number, r: Place) => {
    const cur = perDay[idx]
    const curOv = dayStayOverrides[idx]
    const before = statsFor(cur, idx)
    const without = cur.filter((p) => p !== r)
    let first = 0
    while (first < without.length && isBasePlace(without[first])) first++
    let last = without.length
    while (last > first && isBasePlace(without[last - 1])) last--
    let best: { trial: Place[]; ov?: Record<number, number>; score: number } | null = null
    for (let pos = Math.max(1, first); pos <= last; pos++) {
      const trial = [...without.slice(0, pos), r, ...without.slice(pos)]
      const ov = remapStay(cur, trial, curOv)
      dayStayOverrides[idx] = ov
      const stats = statsFor(trial, idx)
      const arr = startsOf(trial, idx)[pos]
      dayStayOverrides[idx] = curOv
      if (stats.labels[pos] !== '午餐' || arr < 11 * 60 || arr > 14 * 60 + 30) continue
      if (!endFits(stats, idx) || (before.hasDinner && !stats.hasDinner) || !opensBy(r, arr)) continue
      if (stats.labels.filter((l) => l === '晚餐').length > 1) continue
      const score = Math.abs(arr - 12 * 60) + 0.5 * stats.segmentTravel
      if (!best || score < best.score) best = { trial, ov, score }
    }
    if (!best) return false
    perDay[idx] = best.trial
    dayStayOverrides[idx] = best.ov
    return true
  }
  for (let idx = 0; idx < daysCount; idx++) {
    if (isReturnDay(idx)) {
      // 回程日只修「午餐被擠太晚」
      const stats = dayStats(idx)
      const li = stats.labels.indexOf('午餐')
      if (li > 0 && startsOf(perDay[idx], idx)[li] > 14 * 60 + 30) moveToLunchSlot(idx, perDay[idx][li])
      // 下午起飛、上午整段空白又塞不下真餐廳（成田這種遠機場）：
      // 放一張住宿附近早餐卡，不要退房後直接去機場、整天只有兩站
      const after = dayStats(idx)
      if (
        depMin >= 12 * 60 &&
        !after.labels.includes('早餐') &&
        !after.labels.includes('午餐') &&
        after.sights === 0
      ) {
        const near = hotelForDay(idx)
        // 傍晚後才起飛，出門時間會往後挪到近中午：這一餐是午餐，不是早餐
        const lateFlight = depMin >= 17 * 60
        if (near) {
          const card: Place = {
            ...near,
            id: `meal-${lateFlight ? 'lunch' : 'breakfast'}-free-d${idx + 1}`,
            name: lateFlight ? '午餐：住宿附近找吃的' : '早餐：住宿附近找吃的',
            localName: undefined,
            localAddress: undefined,
            category: '知名餐廳',
            stayMinutes: 45,
            openHours: '',
            summary: lateFlight
              ? '附近排得進的景點和餐廳都用完了，退房後在住宿附近吃午餐再去機場，或點這站換成想吃的店。'
              : '回程時間不夠跑遠吃，退房後在住宿附近吃個早餐再去機場，或點這站換成想吃的店。',
            tips: undefined,
            bookingUrl: undefined,
            tags: [lateFlight ? '午餐' : '早餐'],
            estimatedCostTwd: 0
          }
          const cur = perDay[idx]
          const trial = [...cur]
          pushBeforeAirport(trial, card)
          const prevOv = dayStayOverrides[idx]
          const prevStart = dayStartTimes[idx]
          // 到機場校準可能把開跑挪晚（多睡一點）；要吃早餐就拉回 9:00 出門
          if (!prevStart || toMin(prevStart) > 9 * 60) dayStartTimes[idx] = '09:00'
          dayStayOverrides[idx] = remapStay(cur, trial, prevOv)
          const trialStats = statsFor(trial, idx)
          if (trialStats.labels.includes('早餐') && endFits(trialStats, idx)) {
            perDay[idx] = trial
            extraPlaces.push(card)
            if (mealShortfallNotes[idx]?.includes('回程時間比較緊')) {
              mealShortfallNotes[idx] = undefined
            }
          } else {
            dayStayOverrides[idx] = prevOv
            dayStartTimes[idx] = prevStart
          }
        }
      }
      continue
    }
    const isPark = parkDayIdx.has(idx)
    // 1) 午餐太晚：挪回中午。餐廳被排到下午（15:50 才吃ほうとう）沒有午餐標籤，
    // 也要挪，不然完整天被判沒午餐、讀者照著走餓到下午。
    if (!isPark && idx > 0) {
      const stats = dayStats(idx)
      const li = stats.labels.indexOf('午餐')
      if (li > 0 && startsOf(perDay[idx], idx)[li] > 14 * 60 + 30) moveToLunchSlot(idx, perDay[idx][li])
      else if (li < 0) {
        const starts = startsOf(perDay[idx], idx)
        const afternoonMeal = perDay[idx].find(
          (p, i) => p.category === '知名餐廳' && starts[i] >= 14 * 60 + 30 && starts[i] < 17 * 60
        )
        if (afternoonMeal && !moveToLunchSlot(idx, afternoonMeal)) {
          // 午餐挪到第一站前會太早到（變早餐）：晚點出門再挪，挪不動還原
          const prevStart = dayStartTimes[idx]
          const baseStart = prevStart ? toMin(prevStart) : 9 * 60 + 30
          let moved = false
          for (const shift of [30, 60, 90]) {
            dayStartTimes[idx] = minutesToHhmm(baseStart + shift)
            if (moveToLunchSlot(idx, afternoonMeal)) {
              moved = true
              break
            }
          }
          if (!moved) dayStartTimes[idx] = prevStart
        }
      }
    }
    // 2) 兩頓晚餐：第一家挪去當午餐（這天沒午餐時），不然拿掉，還回餐廳池
    for (let guard = 0; guard < 2; guard++) {
      const stats = dayStats(idx)
      const dinners = stats.labels.map((l, i) => (l === '晚餐' ? i : -1)).filter((i) => i >= 0)
      if (dinners.length < 2) break
      const firstDinner = perDay[idx][dinners[0]]
      if (!isPark && !stats.hasLunch && (idx > 0 || arrMin + arrivalBufferMin <= 13 * 60 + 30) && moveToLunchSlot(idx, firstDinner)) continue
      const cur = perDay[idx]
      const trial = cur.filter((p) => p !== firstDinner)
      dayStayOverrides[idx] = remapStay(cur, trial, dayStayOverrides[idx])
      perDay[idx] = trial
      usedR.delete(firstDinner.id)
    }
    // 2.5) 晚餐後面還接景點（晚餐吃完再去神社）：把晚餐挪到當天最後，
    // 挪完超時就不挪，維持原樣
    if (!isPark) {
      const stats = dayStats(idx)
      const di = stats.labels.indexOf('晚餐')
      // 晚餐後接夜景是刻意的（天黑後上山），不算
      if (di >= 0 && perDay[idx].slice(di + 1).some((p) => !isBasePlace(p) && bestTimeOf(p) !== 'evening')) {
        const cur = perDay[idx]
        const dinner = cur[di]
        const trial = cur.filter((_, i) => i !== di)
        pushBeforeAirport(trial, dinner)
        const prevOv = dayStayOverrides[idx]
        dayStayOverrides[idx] = remapStay(cur, trial, prevOv)
        const after = statsFor(trial, idx)
        if (after.hasDinner && endFits(after, idx)) {
          perDay[idx] = trial
        } else {
          dayStayOverrides[idx] = prevOv
        }
      }
    }
    // 2.7) 沒午餐：放一張自由午餐卡。
    // 晚餐一直有「住宿附近找吃的」的退路，午餐沒有，所以附近排得進的店
    // 一家都搭不上時間時，那天就真的只剩早餐和晚餐。
    // 實測 7 天冬季換宿行程：札幌→函館特急 4 小時那天整段卡在車上，
    // 札幌市區那天五站全被景點和早晚餐佔滿，兩天都沒有午餐。
    if (!isPark && idx > 0 && idx < daysCount - 1 && !dayStats(idx).hasLunch) {
      const moveDay = isBaseSwitchDay(idx)
      const near = hotelForDay(idx) || nightHotelForDay(idx)
      if (near) {
        const card: Place = {
          ...near,
          id: `meal-lunch-free-d${idx + 1}`,
          name: moveDay ? '午餐：路上吃' : '午餐：這附近找吃的',
          localName: undefined,
          localAddress: undefined,
          category: '知名餐廳',
          stayMinutes: 45,
          openHours: '',
          summary: moveDay
            ? '這天大半時間在移動：車站的便當、月台的立食，或到了再找。點這站可以換成想吃的店。'
            : '附近排得進的店這幾天都排過了：在這一帶找家喜歡的，或點這站換成想吃的餐廳。',
          tips: undefined,
          bookingUrl: undefined,
          tags: ['午餐'],
          estimatedCostTwd: 0
        }
        if (moveToLunchSlot(idx, card)) extraPlaces.push(card)
      }
    }
    // 3) 該有晚餐卻沒有：先找沒用過的店，再不行放「住宿附近找吃的」。
    // 樂園待到閉園（19:00 後）晚餐在園內，不再補市區晚餐。
    const wantDinner =
      (idx > 0 || !flight?.arrivalTime || arrMin + arrivalBufferMin <= 20 * 60) &&
      !(isPark && timelineEnd(perDay[idx], idx) >= 19 * 60)
    if (!wantDinner || dayStats(idx).hasDinner) continue
    const cur = perDay[idx]
    const curOv = dayStayOverrides[idx]
    const tryAdd = (meal: Place) => {
      const trial = [...cur]
      pushBeforeAirport(trial, meal)
      dayStayOverrides[idx] = remapStay(cur, trial, curOv)
      const stats = statsFor(trial, idx)
      if (stats.hasDinner && endFits(stats, idx)) {
        perDay[idx] = trial
        return true
      }
      dayStayOverrides[idx] = curOv
      return false
    }
    const tried = new Set<string>()
    let placed = false
    for (let k = 0; k < 4 && !placed; k++) {
      const r = pickRestaurant(cur, '晚餐', tried, idx)
      if (!r) break
      tried.add(r.id)
      if (tryAdd(r)) {
        usedR.add(r.id)
        placed = true
      }
    }
    if (!placed) {
      const ph = dinnerPlaceholder(idx)
      if (ph && tryAdd(ph)) {
        extraPlaces.push(ph)
        placed = true
      }
    }
    if (placed && mealShortfallNotes[idx]?.includes('晚餐')) {
      const rest = mealShortfallNotes[idx]!
        .replace(/附近餐廳資料不足，([^，]*)就近找吃的（可點新增站點補上）/, (_m, meals: string) => {
          const left = meals.split('、').filter((m) => m !== '晚餐')
          return left.length ? `附近餐廳資料不足，${left.join('、')}就近找吃的（可點新增站點補上）` : ''
        })
        .replace(/^；|；$/g, '')
      mealShortfallNotes[idx] = rest || undefined
    }
  }

  // 回程日到機場最終校準：餐點修正可能最後才加早餐卡並把開跑拉回 9:00，
  // 前面的校準被蓋掉、10:36 就到機場等 14:00 起飛。全部排完再校準一次：
  // 太早到就晚點出門（早餐不晚於 10:30 開始），挪完驗證不壓線才採用。
  if (daysCount > 1 && airportPlace && flight?.departureTime) {
    const idx = daysCount - 1
    const stats = dayStats(idx)
    if (stats.end > 0 && stats.end < airportDeadline - 30) {
      const tl = timelineOfDay(perDay[idx], idx)
      const firstStopIdx = perDay[idx].findIndex((p) => !isBasePlace(p))
      const firstStop = firstStopIdx >= 0 ? perDay[idx][firstStopIdx] : null
      const firstArrival = firstStopIdx >= 0 && tl[firstStopIdx] ? toMin(tl[firstStopIdx].arrivalTime, 0) : 0
      const firstStopCap = !firstStop
        ? Infinity
        : firstStop.category === '知名餐廳'
          ? depMin >= 17 * 60 ? 12 * 60 + 30 : 10 * 60 + 30
          : 11 * 60 + 30
      const currentStart = dayStartTimes[idx] ? toMin(dayStartTimes[idx]) : 9 * 60 + 30
      const shift = Math.min(
        airportDeadline - 20 - stats.end,
        firstStopCap - firstArrival,
        (depMin >= 17 * 60 ? 11 * 60 + 30 : 10 * 60 + 30) - currentStart
      )
      if (shift >= 10) {
        const prevStart = dayStartTimes[idx]
        const newStart = currentStart + shift
        dayStartTimes[idx] =
          `${String(Math.floor(newStart / 60)).padStart(2, '0')}:${String(newStart % 60).padStart(2, '0')}`
        if (dayStats(idx).end > airportDeadline - 15) dayStartTimes[idx] = prevStart
      }
    }
  }

  // 回程日硬守門（最後一道）：不管前面哪一步把站塞進回程日
  // （遠郊一日遊佔掉完整天、天數分配擠壓、京都這種離機場遠的站被擠到
  // 回程日），回程日永遠以航班為界——站點結束＋到機場交通＋起飛前
  // 2.5 小時緩衝不能超過。超界就減站（先減非口袋、權重低的），減掉的
  // 站明說，不默默排到起飛後。只剩住宿／機場還超界（早班機、住宿離
  // 機場遠）就把出發時間提早，提早到 07:00 還不夠也要明說。
  // 時段守門會挪站，所以守門跑兩次：時段守門前後各一次，最後一次才算數。
  const returnTrimmedNames: string[] = []
  let returnGateNote: string | undefined
  const applyReturnGate = () => {
    if (!edgeDays || !flight?.departureTime) return
    const idx = daysCount - 1
    const limit = departureAirportPlace ? airportDeadline - 15 : airportTarget
    for (let guard = 0; guard <= perDay[idx].length; guard++) {
      if (dayStats(idx).end <= limit) break
      const removable = perDay[idx]
        .filter((p) => !isBasePlace(p))
        .sort(
          (a, b) =>
            Number(wishlistIds.has(a.id)) - Number(wishlistIds.has(b.id)) ||
            weightOf(a) - weightOf(b)
        )
      if (!removable.length) break
      const drop = removable[0]
      const cur = perDay[idx]
      const trial = cur.filter((p) => p !== drop)
      dayStayOverrides[idx] = remapStay(cur, trial, dayStayOverrides[idx])
      perDay[idx] = trial
      if (!drop.id.startsWith('meal-') && !returnTrimmedNames.includes(drop.name)) {
        returnTrimmedNames.push(drop.name)
      }
    }
    const over = dayStats(idx).end - limit
    if (over > 0) {
      const currentStart = dayStartTimes[idx] ? toMin(dayStartTimes[idx]) : 9 * 60 + 30
      const newStart = Math.max(7 * 60, currentStart - over)
      if (newStart < currentStart) {
        dayStartTimes[idx] =
          `${String(Math.floor(newStart / 60)).padStart(2, '0')}:${String(newStart % 60).padStart(2, '0')}`
      }
      if (dayStats(idx).end > limit) {
        returnGateNote =
          '回程日到機場的時間很緊：已經把出發時間提早，照這個排法還是趕不上起飛前 2.5 小時到機場，要再提早出門或換晚一點的班機'
      } else {
        returnGateNote = undefined
      }
    }
  }
  applyReturnGate()

  // 時段守門：收尾之後的補餐／減站沒有再跑時段判斷，最後再檢查一次。
  // 夜景天黑前到：先試挪到當天最後（晚餐後），不行就拿掉；朝市過午才到：拿掉
  // 近郊日也要守：照車程排的順序不動，但夜景早上到、朝市下午到一樣拿掉
  const slotDroppedIds = new Set<string>()
  for (let idx = 0; idx < daysCount; idx++) {
    for (let guard = 0; guard < 3; guard++) {
      const cur = perDay[idx]
      const starts = startsOf(cur, idx)
      const badIdx = cur.findIndex((p, i) => {
        const slot = isBasePlace(p) ? null : bestTimeOf(p)
        return (slot === 'evening' && starts[i] < EVENING_FROM_MIN) || (slot === 'morning' && starts[i] > MORNING_UNTIL_MIN)
      })
      if (badIdx < 0) break
      const bad = cur[badIdx]
      const prevOv = dayStayOverrides[idx]
      const before = statsFor(cur, idx)
      const without = cur.filter((p) => p !== bad)
      if (bestTimeOf(bad) === 'evening') {
        const moved = [...without]
        pushBeforeAirport(moved, bad)
        dayStayOverrides[idx] = remapStay(cur, moved, prevOv)
        const after = statsFor(moved, idx)
        if (
          startsOf(moved, idx)[moved.indexOf(bad)] >= EVENING_FROM_MIN &&
          endFits(after, idx) &&
          (!before.hasLunch || after.hasLunch) &&
          (!before.hasDinner || after.hasDinner)
        ) {
          perDay[idx] = moved
          continue
        }
      }
      dayStayOverrides[idx] = remapStay(cur, without, prevOv)
      perDay[idx] = without
      slotDroppedIds.add(bad.id)
      remaining = [bad, ...remaining.filter((q) => q !== bad)]
    }
  }
  // 時段守門挪過站之後再守一次回程界線，生成結果以這次為準
  applyReturnGate()
  // 回程日最後沒有任何一餐（被減站、公休、守門拿掉）：一定要明說，不能默默整天沒吃
  if (edgeDays && daysCount > 1) {
    const idx = daysCount - 1
    const hasMeal = perDay[idx].some((p) => p.category === '知名餐廳' || p.id.startsWith('meal-'))
    if (!hasMeal && !mealShortfallNotes[idx]) {
      mealShortfallNotes[idx] = '回程日沒排到餐，建議出發前在住宿附近吃，或到機場再吃'
    }
  }

  // 必去口袋沒排進去一定要明說：哪個、為什麼，不能默默消失
  const placedIds = new Set(perDay.flat().map((p) => p.id))
  const poolById = new Map([...opts.sights, ...opts.restaurants].map((p) => [p.id, p]))
  const generationNotes = [...wishlistIds]
    .filter((id) => !placedIds.has(id))
    .map((id) => {
      const p = poolById.get(id)
      const name = p?.name || id
      const slot = p && slotDroppedIds.has(id) ? bestTimeOf(p) : null
      // 同一個近郊區只排一天。登別・洞爺湖是同一區但兩邊相距 28 公里，
      // 兩個都勾時後到的那個排不進去——說「天數排不下」會誤導（8 天也一樣排不進），
      // 真正的原因是那一區的那一天已經被另一邊佔滿了。
      const area = p ? areaOf(p) : null
      const areaMate = area
        ? perDay.flat().find((q) => q.id !== id && areaOf(q)?.label === area.label)
        : null
      const reason = !p
        ? '不在景點資料裡，這次沒排進去'
        : areaMate
          ? `和「${areaMate.name}」同屬「${area!.label}」一帶，那一帶只排一天，`
            + `兩邊相距 ${Math.round(calculateDistanceKm(p.lat, p.lng, areaMate.lat, areaMate.lng))} 公里塞不進同一天`
          : slot === 'evening'
          ? '要天黑後去，這趟排得到它的那天晚上趕不回住宿'
          : slot === 'morning'
            ? '要早上去，這趟排得到它的那天早上到不了'
            : isFarFromHotel(p)
          ? '離住宿太遠，要獨佔一整天，這趟天數排不下'
          : '這趟天數排不進去'
      // 同區衝突加天數沒用（實測 6／8／10 天都一樣），別給錯的建議
      const advice = areaMate
        ? '想兩邊都去的話，手動把它加到另一天'
        : '可以加天數或從景點庫手動加入'
      return `你指定的「${name}」沒排進去：${reason}，${advice}`
    })
  // 回程守門減掉的非口袋站也要明說（口袋站上面已經講了，不重複）
  const trimmedNonWishlist = returnTrimmedNames.filter(
    (name) => ![...wishlistIds].some((id) => poolById.get(id)?.name === name)
  )
  if (trimmedNonWishlist.length) {
    generationNotes.push(
      `回程日要趕飛機，「${trimmedNonWishlist.join('、')}」排不下就沒排進去，想去可以手動加到其他天`
    )
  }
  if (returnGateNote) generationNotes.push(returnGateNote)

  return { perDay, dayStartTimes, dayStayOverrides, parkDayIdx, chosenParks, dayTripDayIdx, generationNotes, mealShortfallNotes, extraPlaces }
}

// 管線結果 → PlannerState 天數（備註文案同一套，不分內建／自訂）
function generatedDaysOutput(
  result: GeneratedDaysResult,
  opts: {
    daysCount: number
    flight?: FlightSchedule
    airportPlace: Place | null
    hotelPlace: Place | null
    arrivalBufferNote?: string
    titleOf: (idx: number, dayPlaces: Place[]) => string
  }
) {
  const { perDay, dayStartTimes, dayStayOverrides, parkDayIdx, chosenParks, dayTripDayIdx, mealShortfallNotes } = result
  return perDay.map((dayPlaces, idx) => {
    const stopNotes: Record<number, string> = {}
    const airportIdx = dayPlaces.findIndex((p) => p.id === opts.airportPlace?.id)
    const hotelIdx = dayPlaces.findIndex(
      (p) => p.category === '住宿區域' && p.id.startsWith('hotel-')
    )
    const nightHotelIdx = dayPlaces.findIndex(
      (p, i) => i > hotelIdx && p.category === '住宿區域' && p.id.startsWith('hotel-')
    )
    if (idx === 0) {
      if (airportIdx >= 0) {
        stopNotes[airportIdx] = '入境／通關＋領行李約 60 分鐘（估算，依現場排隊為準）'
      }
      if (hotelIdx >= 0) {
        stopNotes[hotelIdx] = opts.airportPlace
          ? '先到住宿寄放行李（多數飯店 15:00 後才能入住），再出門'
          : opts.arrivalBufferNote || '先到住宿寄放行李（多數飯店 15:00 後才能入住），再出門'
      }
    } else if (hotelIdx >= 0) {
      stopNotes[hotelIdx] =
        idx === opts.daysCount - 1
          ? '退房整理，準備出發'
          : nightHotelIdx >= 0
            ? '退房整理，準備出發（今天換住宿）'
            : '準備出門'
    }
    if (nightHotelIdx >= 0) {
      stopNotes[nightHotelIdx] = '今晚住這裡，先放行李'
    }
    if (idx === opts.daysCount - 1 && opts.daysCount > 1 && airportIdx >= 0) {
      stopNotes[airportIdx] = '提早到機場報到、托運行李，過安檢後候機'
    }
    if (parkDayIdx.has(idx)) {
      const parkIdx = dayPlaces.findIndex((p) => chosenParks.includes(p))
      if (parkIdx >= 0) {
        const park = dayPlaces[parkIdx]
        // 迪士尼重要資訊直接寫進生成備註（2026-12-25 使用者要求）：
        // 早到排隊、入園先買 DPA、餐廳預約、待到煙火，缺一項都是白去
        // 早閉園的園區（吉卜力公園 17:00 閉園、沒有夜間秀）不要寫煙火與園內晚餐，
        // 傍晚回市區吃晚餐才是真的排法
        const parkTimes = [...(park.openHours || '').matchAll(/(\d{1,2}):(\d{2})/g)].map(
          (m) => Number(m[1]) * 60 + Number(m[2])
        )
        const earlyClose = parkTimes.length > 0 && Math.max(...parkTimes) <= 18 * 60
        stopNotes[parkIdx] = /迪士尼/.test(park.name)
          ? '開園前 30 分到入口排隊；入園先用官方 App 買 DPA（陸地先搶美女與野獸，數量有限賣完就沒了，App 與 MyDisney 帳號先弄好）；午餐晚餐都在園內，想坐下來好好吃先預約優先入席餐廳（用餐日前 1 個月日本時間 10:00 開放，沒訂到就用 App 行動點餐避開尖峰）；待到閉園，夜間遊行與煙火提早卡位，煙火看當日公告與天候'
          : earlyClose
            ? '開園前到入口排隊，午餐在園內吃，待到閉園再回市區吃晚餐'
            : '開園前到入口排隊，午餐晚餐都在園內，待到閉園看完夜間秀／煙火再回住宿'
      }
    }
    if (dayTripDayIdx.has(idx)) {
      const firstSightIdx = dayPlaces.findIndex(
        (p) => p.category !== '住宿區域' && p.category !== '交通樞紐' && p.category !== '知名餐廳'
      )
      if (firstSightIdx >= 0) {
        stopNotes[firstSightIdx] = stopNotes[firstSightIdx]
          ? `${stopNotes[firstSightIdx]}；${DAY_TRIP_NOTE}`
          : DAY_TRIP_NOTE
      }
    }
    if (mealShortfallNotes[idx]) {
      const at = hotelIdx >= 0 ? hotelIdx : 0
      stopNotes[at] = stopNotes[at]
        ? `${stopNotes[at]}；${mealShortfallNotes[idx]}`
        : mealShortfallNotes[idx]!
    }
    return {
      dayNumber: idx + 1,
      title: opts.titleOf(idx, dayPlaces),
      ...(dayStartTimes[idx] ? { startTime: dayStartTimes[idx] } : {}),
      placeIds: dayPlaces.map((p) => p.id),
      ...(dayStayOverrides[idx] ? { stayOverrides: dayStayOverrides[idx] } : {}),
      ...(Object.keys(stopNotes).length ? { stopNotes } : {}),
      ...generatedMealOverrides(dayPlaces, idx, opts.flight, dayStayOverrides[idx], dayStartTimes[idx])
    }
  })
}

/** 這個城市的主要國際機場站（第一個機場站點） */
function firstAirportOf(cityId: CityId): Place | null {
  return getPlacesByCity(cityId).find((p) => p.category === '交通樞紐' || p.tags.includes('機場')) || null
}

/** 城市能玩的量：景點停留時間加總（樂園、專程一日遊也算，餐廳和交通樞紐不算），單站最多算 4 小時 */
function cityPlayMinutes(cityId: CityId): number {
  return getPlacesByCity(cityId)
    .filter((p) => p.category !== '知名餐廳' && p.category !== '交通樞紐')
    .reduce((sum, p) => sum + Math.min(240, p.stayMinutes || 60), 0)
}

/** 多城市：第一城建議住幾晚（建立行程畫面與生成共用） */
export function suggestFirstCityNights(cityId: CityId, days: number): number {
  const parts = comboParts(cityId)
  if (!parts) return 0
  return defaultFirstNights(days, cityPlayMinutes(parts[0]), cityPlayMinutes(parts[1]))
}

function buildAutoGeneratedTripOnce(rawInput: AutoGenerateTripInput): PlannerState {
  const isLocal = rawInput.tripKind === 'local'
  const state = buildAutoGeneratedTripInner(
    isLocal ? { ...rawInput, flight: undefined, hotel: null } : rawInput,
    isLocal
  )
  return isLocal ? { ...state, tripKind: 'local' } : state
}

/** 生成結果的品質（換一組的守門用）：景點數、餐數、整趟移動分鐘 */
export function generatedTripQuality(state: PlannerState): { sights: number; meals: number; travel: number; emptyDays: number } {
  const byId = new Map((state.customPlaces || []).map((p) => [p.id, p] as [string, Place]))
  const mode = state.transportMode || 'transit'
  let sights = 0
  let meals = 0
  let travel = 0
  let emptyDays = 0
  for (const day of state.days) {
    const places = day.placeIds.map((id) => byId.get(id) || getPlaceById(id)).filter((p): p is Place => Boolean(p))
    const before = sights
    for (const p of places) {
      if (isMealPlace(p) || /找吃的/.test(p.name)) meals++
      else if (p.category !== '住宿區域' && !/機場|空港/.test(p.name)) sights++
    }
    if (sights === before) emptyDays++
    for (let i = 1; i < places.length; i++) travel += estimateTravelMinutes(places[i - 1], places[i], mode).minutes
  }
  return { sights, meals, travel, emptyDays }
}

const VARIANT_TRIES = 12

/**
 * 「換一組」要用的生成條件。
 *
 * state.autoGenerate.input 是「建立當下」的快照，不會跟著 STEP 1、2 的修改更新，
 * 直接拿來重排會把天數、日期、成員、風格都打回建立時的值。
 * 這裡把使用者改得到的條件從現在的 state 覆寫回去。
 *
 * 飯店跟航班不重骰：帶現在的值進生成器，排出來才是同一間、同一班。
 * tripKind 跟 flight 故意不用 ?? 備援：undefined 代表使用者把它關掉了，落回舊值會讓它復活。
 */
export function regenerateInputFrom(
  saved: AutoGenerateTripInput,
  state: Pick<
    PlannerState,
    | 'startDate'
    | 'days'
    | 'members'
    | 'travelStyles'
    | 'interestIds'
    | 'tripKind'
    | 'flight'
    | 'hotel'
    | 'hotels'
  >
): AutoGenerateTripInput {
  return {
    ...saved,
    startDate: state.startDate || saved.startDate,
    days: state.days.length || saved.days,
    members: state.members ?? saved.members,
    travelStyleIds: state.travelStyles ?? saved.travelStyleIds,
    interestIds: state.interestIds ?? saved.interestIds,
    tripKind: state.tripKind,
    flight: state.flight,
    hotel: state.hotels?.[0]?.place ?? state.hotel ?? saved.hotel ?? null
  }
}

/** 生成條件（存進行程給換一組用、也當「同條件」的比對鍵）：不含 AI 景點池、種子、避開清單 */
export function autoGenerateConditions(input: AutoGenerateTripInput | Record<string, unknown>): Record<string, unknown> {
  // 傳生成輸入或已存的條件都可以：拿掉一樣的欄位，結果一樣
  const { aiPlaces: _ai, variantSeed: _seed, avoidSignatures: _avoid, ...rest } = input as Record<string, unknown>
  return JSON.parse(JSON.stringify(rest))
}

/**
 * 整份行程的站序（比對兩組排法一不一樣、排完之後有沒有被改過）。
 * 規劃器載入時會把住宿、機場複製成每站自己的一份（id 每次不同），所以一律用名稱＋座標比，
 * 內建景點也查出名稱來比，不然剛排好什麼都沒動也會被當成「改過」
 */
export function plannerDaysSignature(state: Pick<PlannerState, 'days' | 'customPlaces'>): string {
  const custom = new Map((state.customPlaces || []).map((p) => [p.id, p] as [string, Place]))
  const key = (id: string) => {
    const p = custom.get(id) || getPlaceById(id)
    return p ? `${p.name}@${p.lat.toFixed(4)},${p.lng.toFixed(4)}` : id
  }
  return state.days.map((d) => d.placeIds.map(key).join('>')).join('|')
}

/**
 * 依喜好自動排。帶 variantSeed（換一組）時：在差不多好的選擇之間換，
 * 但排出來的景點、餐數不能比固定版少、整趟移動不能多超過 15%；
 * 換幾個種子都不合格就用固定版（state.autoGenerate.seed 會是 0，畫面據此說「能換的不多」）。
 */
export function buildAutoGeneratedTrip(rawInput: AutoGenerateTripInput): PlannerState {
  const meta = autoGenerateConditions(rawInput)
  const withMeta = (state: PlannerState, seed: number): PlannerState => ({
    ...state,
    autoGenerate: { seed, input: meta, sig: plannerDaysSignature(state) }
  })
  const base = buildAutoGeneratedTripOnce({ ...rawInput, variantSeed: 0 })
  if (!rawInput.variantSeed) return withMeta(base, 0)
  const q0 = generatedTripQuality(base)
  const avoid = new Set(rawInput.avoidSignatures || [])
  const baseSig = plannerDaysSignature(base)
  const rng = createVariantRng(rawInput.variantSeed)
  let seed = rawInput.variantSeed
  // 合格但最近排過的先留著：真的換不出新的，至少給一組合格的
  let fallback: { state: PlannerState; seed: number } | null = null
  for (let i = 0; i < VARIANT_TRIES; i++) {
    const trial = buildAutoGeneratedTripOnce({ ...rawInput, variantSeed: seed })
    const sig = plannerDaysSignature(trial)
    const q = generatedTripQuality(trial)
    const good = q.sights >= q0.sights && q.meals >= q0.meals && q.emptyDays <= q0.emptyDays && q.travel <= q0.travel * 1.15 + 20
    if (good && sig !== baseSig) {
      if (!avoid.has(sig)) return withMeta(trial, seed)
      fallback ||= { state: trial, seed }
    }
    seed = 1 + Math.floor(rng() * 0x7ffffffe)
  }
  // 固定版沒排過就給固定版；都排過了才回最近排過的合格版
  if (!avoid.has(baseSig) || !fallback) return withMeta(base, 0)
  return withMeta(fallback.state, fallback.seed)
}

/** 自訂城市的機場站（機場座標查證過的目的地才有）；生成與改班機補排共用 */
export function customDestinationAirportPlace(customName: string, cityId: CityId): Place | null {
  const profile = resolveDestinationProfile(customName)
  if (!profile?.airportCode || profile.airportLat == null || profile.airportLng == null) return null
  return {
    id: `airport-${profile.airportCode.toLowerCase()}`,
    name: `${profile.airportName}（${profile.airportCode}）`,
    cityId,
    cityName: customName,
    country: profile.country,
    category: '交通樞紐',
    lat: profile.airportLat,
    lng: profile.airportLng,
    stayMinutes: IMMIGRATION_MIN,
    openHours: '',
    summary: '入境／通關＋領行李約 60 分鐘（估算，依現場排隊為準）',
    estimatedCostTwd: 0,
    tags: ['機場'],
    ...(profile.airportToCityMinutes
      ? { cityTransferMinutes: profile.airportToCityMinutes, cityTransferLabel: profile.airportToCityLabel }
      : {})
  }
}

function buildAutoGeneratedTripInner(input: AutoGenerateTripInput, isLocal: boolean): PlannerState {
  const travelMonth = Number(input.startDate.split('-')[1]) || 4
  const daysCount = Math.max(1, Math.min(14, input.days))
  // 自訂文字打的是內建城市（例如在「其他國家」打「濟州島」）：改走內建
  // 查證池，不要用 AI 未查證池重排同一個城市——AI 座標偶爾錯位會讓
  // 順路分數與站序整天歪掉，內建池本來就有同一城市的查證資料。
  // 自訂打「京都」轉內建京阪神時，記住原目的地名：京都 4 天範本只套
  // 明確打京都的人，京阪神按鈕照舊大阪京都混排、不劫持
  let destinationTemplateName: string | undefined
  if (input.customDestination?.trim()) {
    const profile = resolveDestinationProfile(input.customDestination.trim())
    if (profile && profile.cityId !== 'custom') {
      if (findRouteTemplateForDestination(input.customDestination.trim(), daysCount)) {
        destinationTemplateName = input.customDestination.trim()
      }
      input = {
        ...input,
        cityId: profile.cityId,
        cityShortName: profile.label,
        customDestination: undefined,
        aiPlaces: undefined
      }
    }
  }
  const customName = input.customDestination?.trim()

  // 內建與自訂城市共用同一套成員節奏上限與風格／長輩排序加權
  const familyRec = recommendByFamily(input.members, input.interestIds)
  const styleDefs = TRAVEL_STYLES.filter((st) => input.travelStyleIds?.includes(st.id))
  const stopsDelta = styleDefs.reduce((sum, st) => sum + st.stopsDelta, 0)
  const maxStopsPerDay = Math.max(2, Math.min(6, familyRec.maxStopsPerDay + stopsDelta))
  const rankByMembersAndStyles = (pool: Place[]): Place[] => {
    const bonus = (p: Place) => {
      let s = 0
      if (input.members.seniors > 0 && p.tags.includes('長輩好走')) s += 4
      // 有阿公阿嬤：階梯／爬坡重的站（金刀比羅宮 785 階這類）強力扣分
      if (input.members.seniors > 0 && isStairsHeavyPlace(p)) s -= 20
      if (input.members.kids + input.members.toddlers + (input.members.teens || 0) > 0 && p.tags.includes('親子')) s += 4
      for (const st of styleDefs) {
        if (st.keywords.some((k) => p.category.includes(k) || p.tags.some((t) => t.includes(k)) || p.name.includes(k))) s += 5
      }
      return s
    }
    return [...pool].sort((a, b) => bonus(b) - bonus(a))
  }

  // 自訂城市：備 AI 池子（景點＋餐廳）、市中心住宿佔位、查證過的機場，
  // 之後與內建城市走同一條生成管線
  // AI 池第一次沒回來（0 站）不要建空白骨架：有查證推薦池的目的地（福岡等）先用它排，
  // 換一組抓到 AI 池再變豐富；兩邊都沒有才走下面的骨架
  const fallbackPlaces =
    customName && !input.aiPlaces?.length
      ? getRecommendedPlacesForDestination(input.cityId, customName)
      : []
  if (customName && fallbackPlaces.length) input = { ...input, aiPlaces: fallbackPlaces }
  // 自訂目的地範本（名古屋 5 天、福岡 4 天）的站點在查證推薦池，不在 AI 池：
  // 建立流程先抓 AI 池，範本站 id 查不到就會默默不套。套範本時把推薦池併進來
  const customTemplate =
    customName && !input.variantSeed
      ? findRouteTemplateForDestination(customName, daysCount)
      : null
  if (customName && customTemplate && input.aiPlaces?.length) {
    const have = new Set(input.aiPlaces.map((p) => p.id))
    const verified = getRecommendedPlacesForDestination(input.cityId, customName).filter(
      (p) => !have.has(p.id)
    )
    if (verified.length) input = { ...input, aiPlaces: [...verified, ...input.aiPlaces] }
  }
  if (customName && input.aiPlaces?.length) {
    const rawSights = input.aiPlaces.filter((p) => p.category !== '知名餐廳' && !isTransitHubSight(p))
    const filteredSights = input.members.seniors > 0
      ? rawSights.filter((p) => !isStairsHeavyPlace(p))
      : rawSights
    // 若過濾後太少（例如整個目的地都是山城），退回未過濾但仍靠扣分排後面
    const sights = rankByMembersAndStyles(filteredSights.length >= daysCount ? filteredSights : rawSights)
    const restaurants = input.aiPlaces.filter((p) => p.category === '知名餐廳')
    const median = (xs: number[]) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)] || 0
    // 池子含遠方專程區（岡山池含廣島宮島尾道）時，中位數會被拉去專程區，
    // 住宿佔位座標要落在市區站群，專程日回市區晚餐才挑得到具名店
    const citySightsForCenter = sights.filter((p) => !dayTripAreaAt(p.lat, p.lng)?.excursion)
    const centerSights = citySightsForCenter.length >= 3 ? citySightsForCenter : sights
    const centerPlace = centerSights[0]
      ? { ...centerSights[0], lat: median(centerSights.map((p) => p.lat)), lng: median(centerSights.map((p) => p.lng)) }
      : undefined
    const hotelPlace = daysCount > 1 && !isLocal ? buildPlaceholderHotel(input.cityId, centerPlace) : null
    // 範本住宿區（名古屋住榮、福岡住博多）比池子中位數準：照範本放佔位住宿
    const templateHotelByDay: Array<Place | null> | undefined =
      customTemplate && hotelPlace
        ? [customTemplate.dayPlans[0], ...customTemplate.dayPlans.slice(0, -1)].map((day) => ({
            ...hotelPlace,
            id: `hotel-placeholder-custom-${day.lodgingArea}`,
            name: `住宿（暫以${day.lodgingArea}一帶出發）`,
            nearestStation: day.lodgingStation,
            lat: day.lodgingLat,
            lng: day.lodgingLng
          }))
        : undefined
    if (hotelPlace && templateHotelByDay?.[0]) {
      hotelPlace.id = templateHotelByDay[0].id
      hotelPlace.name = templateHotelByDay[0].name
      hotelPlace.nearestStation = templateHotelByDay[0].nearestStation
      hotelPlace.lat = templateHotelByDay[0].lat
      hotelPlace.lng = templateHotelByDay[0].lng
    } else if (hotelPlace) {
      // 查證過樞紐的自訂城市用該城市樞紐站（福岡博多站），
      // 其餘清掉內建城市樞紐站，不要寫錯城市的車站（西面是釜山）
      const customHub = /福岡|博多|fukuoka|hakata/i.test(customName)
        ? { name: '博多站', lat: 33.5902, lng: 130.4207 }
        : null
      if (customHub) {
        hotelPlace.name = `住宿（暫以${customHub.name}出發）`
        hotelPlace.nearestStation = customHub.name
        hotelPlace.lat = customHub.lat
        hotelPlace.lng = customHub.lng
      } else {
        hotelPlace.name = `住宿（暫以${customName}市中心出發）`
        hotelPlace.nearestStation = undefined
        if (centerPlace) { hotelPlace.lat = centerPlace.lat; hotelPlace.lng = centerPlace.lng }
      }
    }
    // 機場座標查證過的目的地才放機場站；不確定就不放假機場，
    // 住宿卡備註寫明入境緩衝拆分估算
    const profile = resolveDestinationProfile(customName)
    const airportPlace: Place | null =
      daysCount > 1 && !isLocal ? customDestinationAirportPlace(customName, input.cityId) : null
    // 機場進城：有查證的機場站就照座標估；沒有就用目的地資料的常見交通時間，最後才用預設 30 分
    const airportToHotelMin = airportPlace && hotelPlace
      ? estimateTravelMinutes(airportPlace, hotelPlace, 'transit').minutes
      : profile?.airportToCityMinutes ?? 30
    const arrivalBufferNote = `抵達緩衝估算：入境／通關＋領行李約 ${IMMIGRATION_MIN} 分鐘、機場到市區約 ${airportToHotelMin} 分鐘、寄放行李 ${LUGGAGE_DROP_MIN} 分鐘（多數飯店 15:00 後才能入住，先寄放再出門）`
    // 自訂城市也要尊重勾選必去（名古屋勾白川鄉被自動近郊伊勢鳥羽擠掉、還不提醒實測）：
    // 勾選站不在 AI／推薦池裡就併進來，wishlistIds 一併傳進生成管線
    const wishlistIds = new Set((input.wishlist || []).map((item) => item.place.id))
    const poolIds = new Set(input.aiPlaces.map((p) => p.id))
    const wishlistMissing = (input.wishlist || [])
      .map((item) => item.place)
      .filter((p) => !poolIds.has(p.id))
    const mergedSights = [
      ...wishlistMissing.filter((p) => p.category !== '知名餐廳'),
      ...sights
    ]
    const mergedRestaurants = [
      ...wishlistMissing.filter((p) => p.category === '知名餐廳'),
      ...restaurants
    ]
    const result = generateDaysFromPool({
      startDate: input.startDate,
      localRoute: isLocal,
      sights: mergedSights,
      restaurants: mergedRestaurants,
      wishlistIds,
      airportPlace,
      hotelPlace,
      hotelByDay: templateHotelByDay,
      daysCount,
      flight: input.flight,
      mode: 'transit',
      airportToCityMinutes: airportToHotelMin,
      members: input.members,
      travelStyleIds: input.travelStyleIds,
      maxSightsPerDay: maxStopsPerDay,
      variantSeed: input.variantSeed,
      routeTemplate: customTemplate
    })
    return {
      id: `trip-${Date.now().toString(36)}`,
      title: `${travelMonth} 月${customName} ${daysCount} 日行程`,
      cityId: input.cityId,
      customDestination: customName,
      startDate: input.startDate,
      travelStyles: input.travelStyleIds?.length ? [...input.travelStyleIds] : undefined,
      interestIds: input.interestIds?.length ? [...input.interestIds] : undefined,
      transportMode: 'transit',
      members: { ...input.members },
      flight: input.flight,
      customPlaces: [
        ...input.aiPlaces,
        ...wishlistMissing,
        ...(hotelPlace ? [hotelPlace] : []),
        ...[...new Set(templateHotelByDay ?? [])].filter(
          (h): h is Place => Boolean(h) && h!.id !== hotelPlace?.id
        ),
        ...(airportPlace ? [airportPlace] : []),
        ...result.extraPlaces
      ],
      // 初次生成已排最順：這天的順序先視為已確認，使用者手動改站序後才再提示
      dismissedRouteDays: result.perDay.map((d, idx) => `d${idx + 1}:${d.map((p) => p.id).join('>')}`),
      ...(result.generationNotes.length ? { generationNotes: result.generationNotes } : {}),
      days: generatedDaysOutput(result, {
        daysCount,
        flight: input.flight,
        airportPlace,
        hotelPlace,
        arrivalBufferNote,
        titleOf: (idx) => `第 ${idx + 1} 天`
      })
    }
  }
  if (customName) {
    // 自訂目的地但 AI 池子還沒回來：只建天數骨架，站點自己加
    return {
      id: `trip-${Date.now().toString(36)}`,
      title: `${travelMonth} 月${customName} ${daysCount} 日行程`,
      cityId: input.cityId,
      customDestination: customName,
      startDate: input.startDate,
      travelStyles: input.travelStyleIds?.length ? [...input.travelStyleIds] : undefined,
      interestIds: input.interestIds?.length ? [...input.interestIds] : undefined,
      transportMode: 'transit',
      members: { ...input.members },
      flight: input.flight,
      customPlaces: [],
      days: Array.from({ length: daysCount }, (_, idx) => ({
        dayNumber: idx + 1,
        title: `第 ${idx + 1} 天`,
        placeIds: []
      }))
    }
  }

  // 內建城市：喜好／成員／風格排名與口袋名單決定池子優先序，
  // 之後與自訂城市走同一條生成管線
  // 多城市（data/cityCombos.ts）：兩城池子合併，第一城進、第二城出，中間陸路換城市
  const combo = comboParts(input.cityId)
  const rawCityPlaces = getPlacesByCity(input.cityId)
  // 多據點城市（北海道、四國）：進出機場與住宿安排決定每天住哪一區（data/multiBaseCities）。
  // 自己填了飯店就尊重單據點，不擅自換住宿
  const multiBase = multiBaseCityFor(input.cityId)
  const basePlan = multiBase && !isLocal && daysCount > 1
    ? planBases(multiBase, daysCount, input.hotel ? undefined : input.flight, input.hotel ? 'single' : input.hotelSwitch, input.hotel ? undefined : input.secondBaseNights, input.hotel ? undefined : input.secondBaseRegion, input.hotel ? undefined : input.baseStays)
    : null
  // 機場站：多據點城市照進出機場代碼找（站名寫「（TAK）」）；那區沒有機場站點資料就不放機場站
  const airportByCode = (code: string | undefined) =>
    code ? rawCityPlaces.find((p) => p.category === '交通樞紐' && p.name.includes(`（${code}）`)) || null : null
  const regionAirportPlace = (region: number, code: string | undefined) => {
    const codes = multiBase!.regions[region].airports.map((a) => a.code)
    return airportByCode(code && codes.includes(code) ? code : codes[0])
  }
  const firstAirport =
    rawCityPlaces.find((p) => p.category === '交通樞紐' || p.tags.includes('機場')) || null
  const airport = combo
    ? firstAirportOf(combo[0])
    : basePlan
      ? regionAirportPlace(basePlan.regionByDay[0], input.flight?.outboundToCode)
      : firstAirport
  const departureAirport: Place | null | undefined = combo
    ? firstAirportOf(combo[1])
    : basePlan
      ? regionAirportPlace(basePlan.regionByDay[daysCount - 1], input.flight?.returnFromCode)
      : undefined
  // 多據點城市沒排到的機場站也不當景點（四國從松山進出時，高松機場不該被當景點排進去）
  const nonAirportPool = rawCityPlaces.filter((p) => p.id !== airport?.id && p.id !== departureAirport?.id && !((multiBase || combo) && p.category === '交通樞紐' && /機場/.test(p.name)) && p.category !== '知名餐廳')
  const rankedByTags = rankPlacesByInterestTags(nonAirportPool, input.interestIds)
  const recommendedPool = rankByMembersAndStyles(rankedByTags)

  const wishlist = input.wishlist || []
  const resolvedCustomPlaces = wishlist
    .filter((item) => item.isCustom)
    .map((item) => item.place)
  const wishlistAll = wishlist.map((item) => item.place)
  const wishlistIds = new Set(wishlistAll.map((p) => p.id))
  // 衛星區錨點觸發（data/recommendedPlaces 的 satelliteOf）：勾了「橫濱港未來」，
  // 橫濱 23 站整組併入東京池，錨點那個 240 分概括站移除（同一塊地方不要排兩次）。
  // 必去身分轉給該組的代表站（第一個標「必去」的景點）：生成器照口袋權重排那一區，
  // 沒排進去的提醒再把名字換回使用者勾的錨點（見下方 generationNotes 處理）。
  const satelliteHits = satelliteGroupsForWishlist(input.cityId, wishlistIds)
  const satellitePlaces = satelliteHits.flatMap((hit) => hit.places)
  const satelliteAnchorIds = new Set(satelliteHits.flatMap((hit) => hit.anchorIds))
  const satelliteRepByAnchor = new Map<string, { repId: string; repName: string; anchorName: string }>()
  for (const hit of satelliteHits) {
    const rep =
      hit.places.find((p) => p.category !== '知名餐廳' && p.tags.includes('必去')) ||
      hit.places.find((p) => p.category !== '知名餐廳')
    if (!rep) continue
    for (const anchorId of hit.anchorIds) {
      satelliteRepByAnchor.set(anchorId, {
        repId: rep.id,
        repName: rep.name,
        anchorName: wishlistAll.find((p) => p.id === anchorId)?.name || anchorId
      })
    }
  }
  const effectiveWishlistIds = new Set([...wishlistIds].filter((id) => !satelliteAnchorIds.has(id)))
  for (const { repId } of satelliteRepByAnchor.values()) effectiveWishlistIds.add(repId)
  const wishlistSights = wishlistAll.filter((p) => p.category !== '知名餐廳' && p.id !== airport?.id && p.id !== departureAirport?.id && !satelliteAnchorIds.has(p.id))
  const wishlistRestaurants = wishlistAll.filter((p) => p.category === '知名餐廳')
  const fillerSights = recommendedPool
    .filter((p) => !wishlistIds.has(p.id))
    .filter((p) => !(input.members.seniors > 0 && isStairsHeavyPlace(p)))
  const sights = [
    ...wishlistSights,
    ...satellitePlaces.filter((p) => p.category !== '知名餐廳'),
    ...fillerSights
  ]
  const restaurants = [
    ...wishlistRestaurants,
    ...satellitePlaces.filter((p) => p.category === '知名餐廳'),
    ...rawCityPlaces.filter((p) => p.category === '知名餐廳' && !wishlistIds.has(p.id))
  ]

  // 沒選飯店用虛線佔位卡：座標在交通樞紐（順路計算正常），不顯示真實飯店名
  // 自訂城市沒有樣本飯店座標時，fallback 要落在市區站群中心（岡山的池含廣島宮島尾道，
  // 拿排名第一站當住宿座標會把住宿放到尾道，專程日回市區晚餐就挑不到具名店）
  const citySights = sights.filter((p) => p.lat && p.lng && !dayTripAreaAt(p.lat, p.lng)?.excursion)
  const cityCenter = citySights.length ? meanLatLng(citySights) : null
  const placeholderFallback = cityCenter
    ? [...citySights].sort((a, b) => calculateDistanceKm(a.lat, a.lng, cityCenter.lat, cityCenter.lng) - calculateDistanceKm(b.lat, b.lng, cityCenter.lat, cityCenter.lng))[0]
    : sights.find((p) => p.lat && p.lng)
  const mainPlaceholder =
    daysCount > 1 && !isLocal
      ? buildPlaceholderHotel(combo ? combo[0] : input.cityId, placeholderFallback)
      : null
  // 多據點：第二區的佔位住宿（函館、松山、京都）跟主據點同一張卡、換座標與名稱。
  // 用索引查而不是寫死第 1 個，因為一個城市可以有好幾個能住的據點。
  const regionHotel = (region: number): Place | null => {
    const hotel = region > 0 ? multiBase?.regions[region]?.hotel : undefined
    return hotel && mainPlaceholder ? { ...mainPlaceholder, ...hotel } : mainPlaceholder
  }
  const hotelPlace = input.hotel || (basePlan ? regionHotel(basePlan.regionByDay[0]) : mainPlaceholder)
  // 第二城的佔位住宿；自己填了飯店就尊重單據點，不擅自換
  const secondCityHotel: Place | null =
    combo && !input.hotel && !isLocal && daysCount >= MULTI_CITY_MIN_DAYS
      ? buildPlaceholderHotel(combo[1])
      : null
  // 多城市換城市靠鐵路，整趟預設大眾運輸（四國→京阪神不要整趟計程車）
  const transportMode = combo ? 'transit' : defaultTransportModeForCity(input.cityId, input.members)
  // 第一城住幾晚：使用者調過就照調的，沒調照兩邊能玩的量分
  const firstNights = secondCityHotel
    ? clampFirstNights(input.firstCityNights ?? suggestFirstCityNights(input.cityId, daysCount), daysCount)
    : 0
  const hotelByDay: Array<Place | null> | undefined = secondCityHotel
    ? Array.from({ length: daysCount }, (_, idx) =>
        // 換城市日早上從第一城出發（上午搭車、下午玩第二城），晚上住第二城
        idx <= firstNights ? hotelPlace : secondCityHotel
      )
    : basePlan?.switches
      ? basePlan.regionByDay.map((r) => regionHotel(r))
      : undefined
  const cityByDay: Array<string | undefined> | undefined = secondCityHotel && combo
    ? Array.from({ length: daysCount }, (_, idx) => (idx < firstNights ? combo[0] : combo[1]))
    : undefined
  // 路線範本：同城市同天數先套排法與住宿區；勾必去／自己填飯店時不硬套。
  //
  // 換一組也要套。原本把 variantSeed 排除在外，用意是「想換的人不要被硬塞回範本」，
  // 但下游的驗收關卡（景點數不能比固定版少）會把沒套範本的版本全部擋掉——
  // 固定版有範本的 10 個景點，變化版自己選只有 6 個，差 4 個，每個種子都不合格。
  // 實測東京 5 天：120 個種子全被擋，20 次「換一組」退回固定版 20/20、只有 1 種組合。
  // 沖繩 3 天一樣。這兩個是僅有的兩個有範本的格子，也就是僅有的兩個完全換不動的格子。
  // 所以排除 variantSeed 的實際效果不是「給你範本以外的選擇」，而是「連範本內的
  // 變化都不給」。改成一起套，變化發生在範本沒定死的地方（餐廳、抵達日、補站）。
  const routeTemplate =
    !isLocal && !combo && !wishlist.length && !input.hotel
      ? (destinationTemplateName
          ? findRouteTemplateForDestination(destinationTemplateName, daysCount)
          : null) ?? findRouteTemplate(input.cityId, daysCount, input.flight?.outboundToCode)
      : null
  const templateHotelByDay: Array<Place | null> | undefined =
    routeTemplate && hotelPlace
      ? [routeTemplate.dayPlans[0], ...routeTemplate.dayPlans.slice(0, -1)].map((day) => ({
          ...hotelPlace,
          id: `hotel-placeholder-${input.cityId}-${day.lodgingArea}`,
          name: `住宿（暫以${day.lodgingArea}一帶出發）`,
          nearestStation: day.lodgingStation,
          lat: day.lodgingLat,
          lng: day.lodgingLng
        }))
      : undefined
  const result = generateDaysFromPool({
    startDate: input.startDate,
    localRoute: isLocal,
    sights,
    restaurants,
    airportPlace: daysCount > 1 && !isLocal ? airport : null,
    // undefined＝回程跟抵達同一個機場；null＝回程那區沒有機場站點
    departureAirportPlace: daysCount > 1 && !isLocal ? departureAirport : null,
    hotelPlace: templateHotelByDay?.[0] ?? hotelPlace,
    hotelByDay: templateHotelByDay ?? hotelByDay,
    cityByDay,
    daysCount,
    flight: input.flight,
    mode: transportMode,
    members: input.members,
    travelStyleIds: input.travelStyleIds,
    maxSightsPerDay: maxStopsPerDay,
    wishlistIds: effectiveWishlistIds,
    variantSeed: input.variantSeed,
    routeTemplate
  })
  // 衛星組必去提醒：該組任一站排進去就算滿足使用者勾的錨點，不出提醒；
  // 整組都沒排進去時，提醒寫使用者勾的名字（橫濱港未來），不是代表站（橫濱紅磚倉庫）
  const placedPlaceIds = new Set(result.perDay.flat().map((p) => p.id))
  const satelliteScheduled = satellitePlaces.filter((p) => placedPlaceIds.has(p.id))
  const generationNotes = result.generationNotes.flatMap((note) => {
    for (const { repName, anchorName } of satelliteRepByAnchor.values()) {
      if (!note.includes(`「${repName}」`)) continue
      return satelliteScheduled.length ? [] : [note.replace(`「${repName}」`, `「${anchorName}」`)]
    }
    return [note]
  })
  // 勾了遠方的必去站時，提示換個現有據點會順很多（住京都去天橋立比住大阪省一半車程）。
  // 只提，不改排法——換不換由使用者決定。已經住在那一區的不提。
  const stayAdvices: string[] = []
  if (!input.hotel) {
    const staying = new Set(
      (basePlan?.regionByDay ?? []).map((r) => multiBase?.regions[r]?.key).filter(Boolean) as string[]
    )
    // 不同機場進出：路上順路的據點值得住一晚，比從主據點當天來回少跑一趟
    if (multiBase && daysCount >= MULTI_BASE_MIN_DAYS) {
      const inIdx = regionIndexOfAirport(multiBase, input.flight?.outboundToCode)
      const outIdx = regionIndexOfAirport(multiBase, input.flight?.returnFromCode)
      // 最多兩個，再多就變雜訊（已依繞路成本排序）
      for (const advice of midBaseAdviceFor(input.cityId, inIdx, outIdx, staying).slice(0, 2)) {
        stayAdvices.push(advice.message)
      }
    }
    const advised = new Set<string>()
    for (const wish of input.wishlist ?? []) {
      const place = wish.place
      if (!place || advised.has(place.name)) continue
      const advice = stayAdviceFor(input.cityId, place, hotelPlace, staying)
      if (!advice) continue
      advised.add(place.name)
      stayAdvices.push(advice.message)
    }
  }

  return {
    id: `trip-${Date.now().toString(36)}`,
    title: `${travelMonth} 月${input.cityShortName} ${daysCount} 日客製路線`,
    cityId: input.cityId,
    startDate: input.startDate,
    travelStyles: input.travelStyleIds?.length ? [...input.travelStyleIds] : undefined,
    interestIds: input.interestIds?.length ? [...input.interestIds] : undefined,
    // 城市型目的地預設大眾運輸；濟州／沖繩／四國預設計程車（每段仍可自己改）
    transportMode,
    members: { ...input.members },
    flight: input.flight,
    dismissedRouteDays: result.perDay.map((d, idx) => `d${idx + 1}:${d.map((p) => p.id).join('>')}`),
    ...(generationNotes.length ? { generationNotes } : {}),
    ...(stayAdvices.length ? { stayAdvices } : {}),
    hotel: hotelPlace || undefined,
    customPlaces: [
      ...(hotelPlace
        ? [...resolvedCustomPlaces, hotelPlace, ...[...new Set(templateHotelByDay ?? hotelByDay ?? [])].filter((h): h is Place => Boolean(h) && h!.id !== hotelPlace.id)]
        : resolvedCustomPlaces),
      // 排進去的衛星站不在 places.ts，規劃器靠 customPlaces 才解得出 id
      ...satelliteScheduled,
      ...result.extraPlaces
    ],
    days: generatedDaysOutput(result, {
      daysCount,
      flight: input.flight,
      airportPlace: daysCount > 1 && !isLocal ? airport : null,
      hotelPlace,
      titleOf: (idx, dayPlaces) =>
        autoDayTitle({ dayNumber: idx + 1, totalDays: daysCount, places: dayPlaces, flight: input.flight, fallback: familyRec.paceLabel })
    })
  }
}

// 自訂城市：向伺服器要 AI 挑選＋座標驗證過的景點清單；失敗回空陣列（維持空白行程）
export async function fetchAiCityPlaces(destination: string): Promise<Place[]> {
  // 第一次失敗／空池就重試一次：首次生成 0 站、按換一組才有站就是這裡偶發空回
  const once = await fetchAiCityPlacesOnce(destination)
  return once.length ? once : fetchAiCityPlacesOnce(destination)
}

async function fetchAiCityPlacesOnce(destination: string): Promise<Place[]> {
  try {
    const res = await $fetch<{ places: any[] }>('/api/city-places', {
      method: 'POST',
      body: { destination }
    })
    return (res.places || []).map((p) => ({
      ...p,
      cityId: 'busan' as CityId,
      cityName: destination,
      country: '',
      estimatedCostTwd: 0
    })) as Place[]
  } catch {
    return []
  }
}
