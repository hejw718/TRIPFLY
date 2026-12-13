import { getPlacesByCity } from '~/data/places'
import {
  defaultTransportModeForCity,
  rankPlacesByInterestTags,
  recommendByFamily,
  type FamilyComposition
} from '~/utils/familyRecommender'
import { buildFlightAwareDays, calculateDistanceKm, computeDayTimeline, estimateTravelMinutes, inferStopMealLabel, isFullDayAttraction, isMealPlace, isParkLikePlace, isStairsHeavyPlace, suggestOptimizedDayOrder } from '~/utils/routeMath'
import { buildPlaceholderHotel } from '~/data/sampleHotels'
import { resolveDestinationProfile } from '~/utils/destination'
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
  { id: 'jeju', code: 'CJU', label: '韓國・濟州島', shortName: '濟州島', hint: '城山日出峰、牛島與自駕環島' }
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
  { id: 'seniors', label: '孝親長輩', keywords: ['長輩友善', '溫泉', '庭園', '平坦'], stopsDelta: -1 },
  { id: 'classic', label: '經典打卡', keywords: ['地標', '必訪', '經典', '塔', '城'], stopsDelta: 1 },
  { id: 'nature', label: '自然戶外', keywords: ['自然', '海景', '公園', '山', '湖', '戶外'], stopsDelta: 0 },
  { id: 'culture', label: '文化歷史', keywords: ['古蹟', '寺', '神社', '博物館', '歷史', '文化'], stopsDelta: 0 },
]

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
  airportId?: string,
  hotelId?: string,
  isLastDay = false,
  stayOverrides?: Record<number, number>,
  customStartTime?: string
): { places: Place[]; stayOverrides?: Record<number, number> } {
  let places = [...inputPlaces]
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
  if (places.length >= 4) {
    const opt = suggestOptimizedDayOrder(places, mode, {
      dayNumber: idx + 1,
      flight,
      stayOverrides: indexOverrides(places),
      startTime: customStartTime
    })
    // 只套用有實質收益的更順順序；少走 0.5km 這種微調不值得把餐別時段弄亂
    if (opt.hasImprovement) places = opt.optimizedPlaces
  }
  const timelineOf = (list: Place[]) =>
    computeDayTimeline(list, idx + 1, mode as 'transit' | 'car', flight, indexOverrides(list), customStartTime)
  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number)
    return (h || 0) * 60 + (m || 0)
  }
  const conflictOf = (list: Place[]) => {
    const tl = timelineOf(list)
    for (let i = 0; i < list.length; i++) {
      const m = (list[i].openHours || '').match(/(\d{1,2}):(\d{2})\s*[-–—~至]\s*(\d{1,2}):(\d{2})/)
      if (!m || /24\s*小時/.test(list[i].openHours || '')) continue
      const openMin = Number(m[1]) * 60 + Number(m[2])
      const closeMin = Number(m[3]) * 60 + Number(m[4])
      if (closeMin <= openMin) continue
      const arr = toMin(tl[i].arrivalTime)
      const dep = toMin(tl[i].departTime)
      if (arr < openMin) return { idx: i, kind: 'early' as const, openMin, closeMin, arr, dep }
      if (dep > closeMin) return { idx: i, kind: 'late' as const, openMin, closeMin, arr, dep }
    }
    return null
  }
  const endMinOf = (list: Place[]) => {
    const tl = timelineOf(list)
    if (!tl.length) return 0
    // 回程機場站以「抵達機場」算收尾，停留是等飛機，不算行程超時
    const last = list[list.length - 1]
    const end = toMin(last.id === airportId ? tl[tl.length - 1].arrivalTime : tl[tl.length - 1].departTime)
    return end < toMin(tl[0].arrivalTime) ? end + 24 * 60 : end
  }
  const endCap = isLastDay && flight?.departureTime
    ? Math.min(22 * 60, toMin(flight.departureTime) - 150)
    : 22 * 60
  const isBase = (p: Place) => p.id === airportId || p.id === hotelId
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
    if (triedMove.has(place.id)) break
    triedMove.add(place.id)
    const [moved] = places.splice(conflict.idx, 1)
    if (conflict.kind === 'early') {
      const insertAt = places.length && places[places.length - 1].id === airportId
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
    if (lunchIdx.length > 1) places.splice(lunchIdx[1], 1)
    const tl2 = timelineOf(places)
    const dinnerIdx = places
      .map((p, i) => (p.category === '知名餐廳' ? i : -1))
      .filter((i) => i >= 0 && toMin(tl2[i].arrivalTime) >= 17 * 60 && toMin(tl2[i].arrivalTime) < 21 * 60 + 30)
    if (dinnerIdx.length > 1) places.splice(dinnerIdx[1], 1)
  }
  return { places, stayOverrides: indexOverrides(places) }
}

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
  places.forEach((p, i) => {
    if (p.category !== '知名餐廳' || !tl[i]) return
    const arr = toMin(tl[i].arrivalTime)
    if (arr < 10 * 60 + 30) meal[i] = 'breakfast'
    else if (arr < 14 * 60 + 30) meal[i] = 'lunch'
    else if (arr >= 17 * 60 && arr < 21 * 60 + 30) meal[i] = 'dinner'
    else if (arr >= 14 * 60 + 30 && arr < 17 * 60 && (p.tags || []).includes('晚餐')) {
      // 下午有兩家餐廳時，第一家算午餐、第二家晚餐，不要兩家都標晚餐還同時間開始
      const hasLaterRestaurant = places.slice(i + 1).some((q) => q.category === '知名餐廳')
      const hasLunch = Object.values(meal).includes('lunch')
      if (hasLaterRestaurant && !hasLunch && arr < 16 * 60 + 30) {
        meal[i] = 'lunch'
      } else {
        // 下午就被排到的晚餐：標晚餐並留空檔到 17:00 再吃（後面接夜市也順），
        // 不要 15:43 就吃晚餐還沒標籤；是當天最後一站則 17:30 再吃
        const isLastStop = places.slice(i + 1).every((q) => q.category === '交通樞紐' || q.category === '住宿區域')
        meal[i] = 'dinner'
        if (isLastStop) start[i] = '17:30'
        else if (arr < 16 * 60 + 30) start[i] = '17:00'
      }
    }
  })
  return {
    ...(Object.keys(meal).length ? { stopMealOverrides: meal } : {}),
    ...(Object.keys(start).length ? { stopStartOverrides: start } : {})
  }
}

export function buildAutoGeneratedTrip(input: AutoGenerateTripInput): PlannerState {
  const travelMonth = Number(input.startDate.split('-')[1]) || 4
  const daysCount = Math.max(1, Math.min(14, input.days))
  const customName = input.customDestination?.trim()

  if (customName && input.aiPlaces?.length) {
    // 自訂城市 AI 景點：與內建城市同一套常識——抵達日先到住宿放行李、
    // 完整天午晚餐齊全、回程日排不下就不排、完整天絕不全空。
    const sights = input.aiPlaces.filter((p) => p.category !== '知名餐廳')
    const restaurants = input.aiPlaces.filter((p) => p.category === '知名餐廳')
    const toMin = (hhmm?: string, fallback = 14 * 60) => {
      if (!hhmm) return fallback
      const [h, m] = hhmm.split(':').map(Number)
      return (h || 0) * 60 + (m || 0)
    }
    const arrMin = toMin(input.flight?.arrivalTime)
    const depMin = toMin(input.flight?.departureTime)
    const airportDeadline = depMin - 150 // 起飛前 2.5 小時到機場

    // 住宿佔位卡（市中心座標）每天第一站，含抵達日：時間軸才有起點
    const median = (xs: number[]) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)] || 0
    const centerPlace = sights[0]
      ? { ...sights[0], lat: median(sights.map((p) => p.lat)), lng: median(sights.map((p) => p.lng)) }
      : undefined
    const hotelPlace = daysCount > 1 ? buildPlaceholderHotel(input.cityId, centerPlace) : null
    if (hotelPlace) {
      hotelPlace.name = `住宿（暫以${customName}市中心出發）`
      if (centerPlace) { hotelPlace.lat = centerPlace.lat; hotelPlace.lng = centerPlace.lng }
    }
    // 抵達日逐段算清楚，不要全糊在住宿卡 90 分鐘裡：
    // 落地 → 入境／通關＋領行李約 60 分鐘（估算）→ 機場到住宿（依距離估算）→ 放行李 30 分鐘。
    // 機場座標查證過的目的地才放機場站；不確定就不放假機場，住宿卡備註寫明估算拆分。
    const IMMIGRATION_MIN = 60
    const LUGGAGE_DROP_MIN = 30
    const profile = resolveDestinationProfile(customName)
    const airportPlace: Place | null =
      daysCount > 1 && profile?.airportCode && profile.airportLat != null && profile.airportLng != null
        ? {
            id: `airport-${profile.airportCode.toLowerCase()}`,
            name: `${profile.airportName}（${profile.airportCode}）`,
            cityId: input.cityId,
            cityName: customName,
            country: profile.country,
            category: '交通樞紐',
            lat: profile.airportLat,
            lng: profile.airportLng,
            stayMinutes: IMMIGRATION_MIN,
            openHours: '',
            summary: '入境／通關＋領行李約 60 分鐘（估算，依現場排隊為準）',
            estimatedCostTwd: 0,
            tags: ['機場']
          }
        : null
    const airportToHotelMin = airportPlace && hotelPlace
      ? estimateTravelMinutes(airportPlace, hotelPlace, 'transit').minutes
      : 30
    const arrivalBufferMin = IMMIGRATION_MIN + airportToHotelMin + LUGGAGE_DROP_MIN
    const perDay: Place[][] = Array.from({ length: daysCount }, (_, idx) => {
      if (!hotelPlace) return []
      if (idx === 0 && airportPlace) return [airportPlace, hotelPlace]
      if (idx === daysCount - 1 && airportPlace) return [hotelPlace, airportPlace]
      return [hotelPlace]
    })
    const dayStartTimes: Array<string | undefined> = Array.from({ length: daysCount }, () => undefined)
    // 回程日下午起飛：09:00 出發才排得下早餐＋去機場，不要 09:30 起床直接趕飛機
    if (daysCount > 1 && depMin <= 15 * 60) dayStartTimes[daysCount - 1] = '09:00'
    const dayStayOverrides: Array<Record<number, number> | undefined> = Array.from(
      { length: daysCount },
      (_, idx) =>
        idx === 0 && hotelPlace
          ? airportPlace
            ? { 0: IMMIGRATION_MIN, 1: LUGGAGE_DROP_MIN }
            : { 0: arrivalBufferMin }
          : undefined
    )
    const stayOverridesOf = (idx: number) => dayStayOverrides[idx]
    const isBasePlace = (p: Place) => p.id === hotelPlace?.id || p.id === airportPlace?.id
    // 回程機場站固定在最後，新增站點一律插在它前面
    const pushBeforeAirport = (dayPlaces: Place[], place: Place) => {
      const at = dayPlaces.length && dayPlaces[dayPlaces.length - 1].id === airportPlace?.id
        ? dayPlaces.length - 1
        : dayPlaces.length
      dayPlaces.splice(at, 0, place)
    }

    // 每天景點時間預算（停留＋移動）：先扣住宿與餐食保留，餐廳才塞得進去；
    // 完整天上限 10 小時（含餐食約 3.5 小時，景點預算 6.5 小時內）
    const dayBudget = perDay.map((_, idx) => {
      if (daysCount === 1) return Math.max(0, airportDeadline - 30 - arrMin - arrivalBufferMin)
      // 抵達日輕量：以晚餐 21:00 前吃完為收尾（不是 22:00），
      // 不然下午落地還塞三站，晚餐被推到 20:21 才開始
      if (idx === 0) return Math.max(0, 21 * 60 - (arrMin + arrivalBufferMin) - 105)
      if (idx === daysCount - 1) return Math.max(0, airportDeadline - 30 - 570 - 30)
      return 390
    })
    const dayLoad = perDay.map(() => 0)
    const dayBigCount = perDay.map(() => 0)
    const maxSights = perDay.map((_, idx) =>
      daysCount === 1 ? 2 : idx === 0 ? 3 : idx === daysCount - 1 ? 1 : 4
    )
    const sightCount = (idx: number) =>
      perDay[idx].filter((p) => !isBasePlace(p)).length
    const travelFromHotel = (p: Place) =>
      hotelPlace ? Math.min(90, estimateTravelMinutes(hotelPlace, p, 'transit').minutes) : 20

    // 真正的全日樂園（主題樂園且停留夠久）才獨占整天；
    // 巴拿山、會安這種停留 4–5 小時的大景點是「大半天」，照常配餐與其他站，
    // 不然 15:14 結束就整晚空白。沒選上的大景點回到景點池，不丟棄。
    const isThemePark = (p: Place) =>
      /環球影城|迪士尼|USJ|主題樂園|樂園|海洋公園|太陽世界|Sun World/i.test(p.name) && (p.stayMinutes || 0) >= 240
    const isBigSight = (p: Place) =>
      (p.stayMinutes || 0) >= 180 || isParkLikePlace(p)
    const parkScore = (p: Place) => {
      let score = 0
      const kids = input.members.kids + input.members.toddlers + (input.members.teens || 0)
      if (kids > 0 && /動物|樂園|環球|迪士尼|水族/.test(p.name)) score += 3
      if (input.members.seniors > 0 && /環球|迪士尼|雲霄|刺激/.test(p.name)) score -= 2
      if (input.travelStyleIds?.includes('classic') && /環球|迪士尼|USJ/.test(p.name)) score += 2
      if (input.travelStyleIds?.includes('family') && /動物|水族|樂園/.test(p.name)) score += 2
      if (input.travelStyleIds?.includes('nature') && /動物|植物|花園/.test(p.name)) score += 2
      return score
    }
    const fullDays = Math.max(0, daysCount - 2)
    const parkCap = fullDays >= 2 ? 2 : 1
    // 樂園先看玩不玩得完：從住宿過去太遠、到園區已接近關門的不要選，
    // 不然收尾會因營業衝突把樂園刪掉，整天只剩一餐（富國島太陽世界就是這樣）
    const parkCloseMin = (p: Place) => {
      const m = (p.openHours || '').match(/(\d{1,2}):(\d{2})\s*[-–—~至]\s*(\d{1,2}):(\d{2})/)
      return m ? Number(m[3]) * 60 + Number(m[4]) : null
    }
    const parkArrivalMin = (p: Place) => {
      const travel = travelFromHotel(p)
      const start = travel > 45 ? 8 * 60 + 30 : 9 * 60 + 30
      return start + 30 + travel
    }
    const parkFeasible = (p: Place) => {
      const close = parkCloseMin(p)
      return close == null || parkArrivalMin(p) + 180 <= close
    }
    const chosenParks = sights
      .filter(isThemePark)
      .sort(
        (a, b) =>
          Number(parkFeasible(b)) - Number(parkFeasible(a)) ||
          parkScore(b) - parkScore(a) ||
          travelFromHotel(a) - travelFromHotel(b)
      )
      .slice(0, daysCount >= 3 ? parkCap : 0)
    const parkDayIdx = new Set<number>()
    chosenParks.forEach((p, i) => {
      const idx = Math.min(1 + i, daysCount - 2)
      perDay[idx].splice(perDay[idx].length, 0, p)
      // 遠的樂園提早出發，不要 09:30 才慢慢晃過去、下午就關門
      if (travelFromHotel(p) > 45) dayStartTimes[idx] = '08:30'
      dayLoad[idx] = 9999 // 樂園日整天只排樂園（傍晚回市區補晚餐，見下方）
      dayBigCount[idx] = 1
      parkDayIdx.add(idx)
    })

    // 景點均衡分天：挑「裝完之後最空」的那天，完整天不會一邊爆一邊全空；
    // 某站塞不下就跳過那站繼續排後面的，不要整池一起丟掉
    const pool = sights.filter(
      (p) =>
        !chosenParks.includes(p) &&
        // 樂園裡面的站（黃金橋在巴拿山裡）不要在別天重複排
        !chosenParks.some(
          (park) => calculateDistanceKm(park.lat, park.lng, p.lat, p.lng) < 1.5
        )
    )
    for (const sight of pool) {
      const cost = (sight.stayMinutes || 90) + travelFromHotel(sight)
      let bestIdx = -1
      let bestRatio = Infinity
      for (let idx = 0; idx < daysCount; idx++) {
        if (parkDayIdx.has(idx)) continue
        if (sightCount(idx) >= maxSights[idx]) continue
        if (dayLoad[idx] + cost > dayBudget[idx]) continue
        if (isBigSight(sight) && dayBigCount[idx] >= 1) continue
        if (idx === 0 && daysCount > 1 && isBigSight(sight)) continue // 抵達日不衝大景點
        // 下午才落地，單程超過 30 分鐘的遠郊景點（靈應寺這種）留完整天，
        // 抵達日傍晚跑一趟來回，晚餐就被推到八點多
        if (idx === 0 && daysCount > 1 && arrMin >= 12 * 60 && travelFromHotel(sight) > 30) continue
        if (idx === daysCount - 1 && daysCount > 1 && (sight.stayMinutes || 90) > 90) continue
        const ratio = (dayLoad[idx] + cost) / Math.max(1, dayBudget[idx])
        if (ratio < bestRatio) { bestRatio = ratio; bestIdx = idx }
      }
      if (bestIdx < 0) continue
      pushBeforeAirport(perDay[bestIdx], sight)
      dayLoad[bestIdx] += cost
      if (isBigSight(sight)) dayBigCount[bestIdx]++
    }
    // 完整天全空是底線：從站最多的天挪一站過去
    for (let idx = 1; idx < daysCount - 1; idx++) {
      if (sightCount(idx) > 0 || parkDayIdx.has(idx)) continue
      let donor = -1
      let donorCount = 2
      for (let i = 0; i < daysCount; i++) {
        if (i !== idx && !parkDayIdx.has(i) && sightCount(i) > donorCount) {
          donor = i; donorCount = sightCount(i)
        }
      }
      if (donor < 0) continue
      const donorPlaces = perDay[donor]
      let movedIdx = -1
      for (let i = donorPlaces.length - 1; i >= 0; i--) {
        if (!isBasePlace(donorPlaces[i])) { movedIdx = i; break }
      }
      if (movedIdx < 0) continue
      const [moved] = donorPlaces.splice(movedIdx, 1)
      pushBeforeAirport(perDay[idx], moved)
    }

    // 完整天只有一個大景點時，從站多的天挪一個小站過來填上午，
    // 不要午餐前空等一個半小時
    for (let idx = 1; idx < daysCount - 1; idx++) {
      if (parkDayIdx.has(idx) || sightCount(idx) !== 1) continue
      if (dayLoad[idx] > dayBudget[idx] - 60) continue
      let donor = -1
      for (let i = 0; i < daysCount; i++) {
        if (i !== idx && !parkDayIdx.has(i) && sightCount(i) >= 3) { donor = i; break }
      }
      if (donor < 0) continue
      const donorPlaces = perDay[donor]
      const smallIdx = donorPlaces.findIndex(
        (p) => !isBasePlace(p) && !isBigSight(p) && (p.stayMinutes || 90) <= 90
      )
      if (smallIdx < 0) continue
      const [moved] = donorPlaces.splice(smallIdx, 1)
      perDay[idx].splice(1, 0, moved)
      dayLoad[idx] += (moved.stayMinutes || 90) + travelFromHotel(moved)
    }

    // 餐食保證：完整天午＋晚、抵達日至少晚餐、回程日視時間補早餐／午餐。
    // 挑店先找餐別標籤對的，沒有就用還沒用過的餐廳（標籤由覆寫寫死），
    // 不要因為 AI 沒標籤就整天沒飯吃。
    const usedR = new Set<string>()
    const pickRestaurant = (dayPlaces: Place[], tag: string, exclude?: Set<string>) => {
      const located = dayPlaces.filter((p) => p.lat && p.lng)
      const center = located.length
        ? {
            lat: located.reduce((s, p) => s + p.lat, 0) / located.length,
            lng: located.reduce((s, p) => s + p.lng, 0) / located.length
          }
        : null
      // 晚餐不要挑咖啡廳（Cong Caphe 這種 AI 標了晚餐也不能當正餐），沒得選才用
      const cafePenalty = (r: Place) =>
        tag === '晚餐' && /cafe|caphe|coffee|咖啡/i.test(r.name) ? 1 : 0
      const byDist = (a: Place, b: Place) =>
        cafePenalty(a) - cafePenalty(b) ||
        (center
          ? calculateDistanceKm(center.lat, center.lng, a.lat, a.lng) -
            calculateDistanceKm(center.lat, center.lng, b.lat, b.lng)
          : 0)
      const unused = restaurants.filter((r) => !usedR.has(r.id) && !exclude?.has(r.id))
      return (
        unused.filter((r) => (r.tags || []).includes(tag)).sort(byDist)[0] ||
        unused.sort(byDist)[0] ||
        null
      )
    }
    const timelineOfDay = (places: Place[], idx: number) =>
      computeDayTimeline(places, idx + 1, 'transit', input.flight, stayOverridesOf(idx), dayStartTimes[idx])
    const timelineEnd = (places: Place[], idx: number) => {
      const tl = timelineOfDay(places, idx)
      if (!tl.length) return 0
      const last = places[places.length - 1]
      const text = last.id === airportPlace?.id ? tl[tl.length - 1].arrivalTime : tl[tl.length - 1].departTime
      const [h, m] = text.split(':').map(Number)
      return (h || 0) * 60 + (m || 0)
    }
    // 午餐插在到達時間最接近中午的位置，不要排到下午三點才叫午餐；
    // 不能插在機場／住宿之前，也不能插到回程機場之後
    const insertLunch = (dayPlaces: Place[], idx: number, lunch: Place) => {
      let startPos = 0
      while (startPos < dayPlaces.length && isBasePlace(dayPlaces[startPos])) startPos++
      const endPos = dayPlaces.length && dayPlaces[dayPlaces.length - 1].id === airportPlace?.id
        ? dayPlaces.length - 1
        : dayPlaces.length
      let bestPos = endPos
      let bestScore = Infinity
      for (let pos = startPos; pos <= endPos; pos++) {
        const trial = [...dayPlaces.slice(0, pos), lunch, ...dayPlaces.slice(pos)]
        const tl = timelineOfDay(trial, idx)
        const [h, m] = tl[pos].arrivalTime.split(':').map(Number)
        const arr = (h || 0) * 60 + (m || 0)
        const gap = tl[pos].gapMinutesBefore || 0
        const score =
          (arr >= 11 * 60 && arr <= 14 * 60 + 30
            ? Math.abs(arr - 12 * 60)
            : 1000 + Math.abs(arr - 12 * 60)) +
          gap * 1.5 // 午餐前空等太久不如先逛一站再吃
        if (score < bestScore) { bestScore = score; bestPos = pos }
      }
      dayPlaces.splice(bestPos, 0, lunch)
    }
    perDay.forEach((dayPlaces, idx) => {
      const isFirst = idx === 0
      const isLast = idx === daysCount - 1
      if (parkDayIdx.has(idx)) {
        // 樂園獨占整天、午餐算園內；傍晚結束回市區補一頓晚餐，不讓晚上全空
        if (timelineEnd(dayPlaces, idx) < 19 * 60) {
          const dinner = pickRestaurant(dayPlaces, '晚餐')
          if (dinner) { usedR.add(dinner.id); pushBeforeAirport(dayPlaces, dinner) }
        }
        return
      }
      if (isLast && daysCount > 1) {
        // 回程日餐食優先於小景點：早餐排在景點前、逐家試，塞不下就拿掉景點保早餐，
        // 不要景點排了、早餐沒了、還不知道幾點去機場
        const mealTag = depMin >= 17 * 60 ? '午餐' : '早餐'
        const tried = new Set<string>()
        const fitsAirport = (trial: Place[]) =>
          airportPlace ? timelineEnd(trial, idx) <= airportDeadline : timelineEnd(trial, idx) <= airportDeadline - 30
        let placed = false
        for (let tries = 0; tries < restaurants.length && !placed; tries++) {
          const meal = pickRestaurant(dayPlaces, mealTag, tried)
          if (!meal) break
          tried.add(meal.id)
          const afterHotel = dayPlaces.findIndex((p) => !isBasePlace(p))
          const insertAt = afterHotel >= 0 ? afterHotel : dayPlaces.length - (airportPlace ? 1 : 0)
          const trials = [
            [...dayPlaces.slice(0, insertAt), meal, ...dayPlaces.slice(insertAt)],
            [...dayPlaces.filter((p) => isBasePlace(p) && p.id !== airportPlace?.id), meal,
              ...(airportPlace ? [airportPlace] : [])]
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
        return
      }
      const wantLunch = !isFirst || arrMin <= 11 * 60 + 30
      const wantDinner = !isFirst || arrMin <= 19 * 60 + 30
      if (wantLunch) {
        const lunch = pickRestaurant(dayPlaces, '午餐')
        if (lunch) { usedR.add(lunch.id); insertLunch(dayPlaces, idx, lunch) }
      }
      if (wantDinner) {
        const dinner = pickRestaurant(dayPlaces, '晚餐')
        if (dinner) { usedR.add(dinner.id); pushBeforeAirport(dayPlaces, dinner) }
      }
    })

    const finalizeDay = (places: Place[], idx: number) => {
      const result = finalizeGeneratedDay(
        places, idx, 'transit', input.flight, airportPlace?.id, hotelPlace?.id,
        idx === perDay.length - 1, stayOverridesOf(idx), dayStartTimes[idx]
      )
      dayStayOverrides[idx] = result.stayOverrides
      return result.places
    }
    for (let i = 0; i < perDay.length; i++) {
      perDay[i] = finalizeDay(perDay[i], i)
    }

    // 完整天品質下限（收尾後回填）：景點＋午餐＋晚餐、不能下午就結束。
    // 收尾刪站（營業衝突等）後整天變空時，從未用池挑同區的站補回來，
    // 不要為一餐跑 30 公里、下午晚上全空還給順路 100 分。
    const dayStats = (idx: number) => {
      const places = perDay[idx]
      const sightsToday = places.filter((p) => !isBasePlace(p) && p.category !== '知名餐廳')
      const mealsToday = places.filter((p) => p.category === '知名餐廳')
      // 餐食保證看餐別標籤不看家數：午餐＋下午茶是兩家餐廳，但整天沒有晚餐，
      // 下午茶不能擠掉晚餐（峴港 D3 就是這樣 17:47 結束沒晚餐）
      const overrides = generatedMealOverrides(places, idx, input.flight, stayOverridesOf(idx), dayStartTimes[idx])
      const tl = timelineOfDay(places, idx)
      const labels = places.map((p, i) => {
        if (p.category !== '知名餐廳' || !tl[i]) return null
        const startText = overrides.stopStartOverrides?.[i] || tl[i].arrivalTime
        const [h, m] = startText.split(':').map(Number)
        return inferStopMealLabel(p, (h || 0) * 60 + (m || 0), overrides.stopMealOverrides?.[i])
      })
      return {
        sights: sightsToday.length,
        meals: mealsToday.length,
        hasLunch: labels.includes('午餐'),
        hasDinner: labels.includes('晚餐'),
        end: timelineEnd(places, idx)
      }
    }
    for (let idx = 0; idx < daysCount; idx++) {
      const isFirst = idx === 0
      const isLast = idx === daysCount - 1
      if (isLast && daysCount > 1) continue
      // 樂園還在的樂園日不回填（獨占＋晚餐就是完整一天）；樂園被刪掉才補
      if (parkDayIdx.has(idx) && perDay[idx].some((p) => chosenParks.includes(p))) continue
      const tried = new Set<string>()
      for (let guard = 0; guard < 8; guard++) {
        const stats = dayStats(idx)
        const needMeal = isFirst ? !stats.hasDinner : !stats.hasLunch || !stats.hasDinner
        const needSight = isFirst
          ? stats.sights < 2 && stats.end < 18 * 60
          : stats.sights < 1 || stats.end < 17 * 60
        if (!needMeal && !needSight) break
        const usedIds = new Set(perDay.flatMap((d) => d.map((p) => p.id)))
        const anchor = [...perDay[idx]].reverse().find((p) => !isBasePlace(p)) || hotelPlace
        const distToAnchor = (p: Place) =>
          anchor ? calculateDistanceKm(anchor.lat, anchor.lng, p.lat, p.lng) : 0
        let candidate: Place | null = null
        if (needMeal) {
          const tag = !isFirst && !stats.hasLunch ? '午餐' : '晚餐'
          candidate = pickRestaurant(perDay[idx], tag, tried)
          if (!candidate) break
        } else {
          const hasBig = perDay[idx].some((p) => !isBasePlace(p) && isBigSight(p))
          candidate = sights
            .filter((p) => !usedIds.has(p.id) && !tried.has(p.id))
            .filter((p) => !(hasBig && isBigSight(p)))
            .filter((p) => !(isFirst && arrMin >= 12 * 60 && travelFromHotel(p) > 30))
            .sort((a, b) => distToAnchor(a) - distToAnchor(b) || (a.stayMinutes || 90) - (b.stayMinutes || 90))[0] || null
          if (!candidate) break
        }
        tried.add(candidate.id)
        const trial = [...perDay[idx]]
        if (candidate.category === '知名餐廳' && !stats.hasLunch && !isFirst) {
          insertLunch(trial, idx, candidate)
        } else if (candidate.category !== '知名餐廳') {
          // 景點插在晚餐前，不要吃完晚餐又跑去逛（夜市這類晚間站收尾會自己挪）
          const dinnerIdx = trial.findIndex((p) => p.category === '知名餐廳')
          if (dinnerIdx >= 0) trial.splice(dinnerIdx, 0, candidate)
          else pushBeforeAirport(trial, candidate)
        } else {
          pushBeforeAirport(trial, candidate)
        }
        const prevOverrides = dayStayOverrides[idx]
        const finalized = finalizeDay(trial, idx)
        const after = {
          sights: finalized.filter((p) => !isBasePlace(p) && p.category !== '知名餐廳').length,
          meals: finalized.filter((p) => p.category === '知名餐廳').length
        }
        // 補晚餐時收尾可能刪掉下午茶那家，餐廳家數沒變但晚餐有了，也算改善
        const improved =
          finalized.some((p) => p.id === candidate!.id) &&
          (after.sights > stats.sights ||
            after.meals > stats.meals ||
            (needMeal && after.meals >= stats.meals))
        if (improved) {
          perDay[idx] = finalized
          if (candidate.category === '知名餐廳') usedR.add(candidate.id)
        } else {
          dayStayOverrides[idx] = prevOverrides
        }
      }
    }

    const customPlaces = [
      ...input.aiPlaces,
      ...(hotelPlace ? [hotelPlace] : []),
      ...(airportPlace ? [airportPlace] : [])
    ]
    return {
      id: `trip-${Date.now().toString(36)}`,
      title: `${travelMonth} 月${customName} ${daysCount} 日行程`,
      cityId: input.cityId,
      customDestination: customName,
      startDate: input.startDate,
      travelStyles: input.travelStyleIds?.length ? [...input.travelStyleIds] : undefined,
      transportMode: 'transit',
      members: { ...input.members },
      flight: input.flight,
      customPlaces,
      dismissedRouteDays: perDay.map((d, idx) => `d${idx + 1}:${d.map((p) => p.id).join('>')}`),
      days: perDay.map((dayPlaces, idx) => {
        const stopNotes: Record<number, string> = {}
        if (idx === 0) {
          const airportIdx = dayPlaces.findIndex((p) => p.id === airportPlace?.id)
          const hotelIdx = dayPlaces.findIndex((p) => p.id === hotelPlace?.id)
          if (airportIdx >= 0) {
            stopNotes[airportIdx] = '入境／通關＋領行李約 60 分鐘（估算，依現場排隊為準）'
          }
          if (hotelIdx >= 0) {
            stopNotes[hotelIdx] = airportPlace
              ? '先到住宿放行李，休息一下再出門'
              : `抵達緩衝估算：入境／通關＋領行李約 ${IMMIGRATION_MIN} 分鐘、機場到市區約 ${airportToHotelMin} 分鐘、放行李 ${LUGGAGE_DROP_MIN} 分鐘`
          }
        }
        if (idx === daysCount - 1 && daysCount > 1) {
          // 回程機場卡講報到，不要沿用去程的入境文案
          const airportIdx = dayPlaces.findIndex((p) => p.id === airportPlace?.id)
          if (airportIdx >= 0) stopNotes[airportIdx] = '提早到機場報到、托運行李，過安檢後候機'
        }
        if (parkDayIdx.has(idx)) {
          const parkIdx = dayPlaces.findIndex((p) => chosenParks.includes(p))
          if (parkIdx >= 0) stopNotes[parkIdx] = '午餐在園內解決，傍晚回市區吃晚餐'
        }
        return {
          dayNumber: idx + 1,
          title: `第 ${idx + 1} 天`,
          ...(dayStartTimes[idx] ? { startTime: dayStartTimes[idx] } : {}),
          placeIds: dayPlaces.map((p) => p.id),
          ...(stayOverridesOf(idx) ? { stayOverrides: stayOverridesOf(idx) } : {}),
          ...(Object.keys(stopNotes).length ? { stopNotes } : {}),
          ...generatedMealOverrides(dayPlaces, idx, input.flight, stayOverridesOf(idx), dayStartTimes[idx])
        }
      })
    }
  }
  if (customName) {
    return {
      id: `trip-${Date.now().toString(36)}`,
      title: `${travelMonth} 月${customName} ${daysCount} 日行程`,
      cityId: input.cityId,
      customDestination: customName,
      startDate: input.startDate,
      travelStyles: input.travelStyleIds?.length ? [...input.travelStyleIds] : undefined,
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

  const familyRec = recommendByFamily(input.members, input.interestIds)
  const rawCityPlaces = getPlacesByCity(input.cityId)
  const airport = rawCityPlaces.find(
    (p) => p.category === '交通樞紐' || p.tags.includes('機場')
  )
  const nonAirportPool = rawCityPlaces.filter((p) => p.id !== airport?.id && p.category !== '知名餐廳')
  const rankedByTags = rankPlacesByInterestTags(nonAirportPool, input.interestIds)

  // 家族友善度加權：有長輩優先長輩友善、有小孩優先親子
  const styleDefs = TRAVEL_STYLES.filter((st) => input.travelStyleIds?.includes(st.id))
  const recommendedPool = [...rankedByTags].sort((a, b) => {
    const bonus = (p: Place) => {
      let s = 0
      if (input.members.seniors > 0 && p.tags.includes('長輩友善')) s += 4
      // 有阿公阿嬤：階梯／爬坡重的站（金刀比羅宮 785 階這類）強力扣分
      if (input.members.seniors > 0 && isStairsHeavyPlace(p)) s -= 20
      if (input.members.kids + input.members.toddlers + (input.members.teens || 0) > 0 && p.tags.includes('親子')) s += 4
      for (const st of styleDefs) {
        if (st.keywords.some((k) => p.category.includes(k) || p.tags.some((t) => t.includes(k)) || p.name.includes(k))) s += 5
      }
      return s
    }
    return bonus(b) - bonus(a)
  })
  const stopsDelta = styleDefs.reduce((sum, st) => sum + st.stopsDelta, 0)
  const maxStopsPerDay = Math.max(2, Math.min(6, familyRec.maxStopsPerDay + stopsDelta))

  const wishlist = input.wishlist || []
  const resolvedCustomPlaces = wishlist
    .filter((item) => item.isCustom)
    .map((item) => item.place)
  const wishlistAll = wishlist.map((item) => item.place)
  const wishlistIds = new Set(wishlistAll.map((p) => p.id))

  // 每日上限是「景點」數（不含機場與飯店），產生結果必須遵守，
  // 不能為了塞完口袋名單就把上限偷偷調高、跟建議步調矛盾。
  const sightCapacity = daysCount * maxStopsPerDay
  const wishlistForTrip = wishlistAll.slice(0, sightCapacity)
  const fillerSights = recommendedPool
    .filter((p) => !wishlistIds.has(p.id))
    .filter((p) => !(input.members.seniors > 0 && isStairsHeavyPlace(p)))
    .slice(0, Math.max(0, sightCapacity - wishlistForTrip.length))

  const selectedPlacesForTrip: Place[] = [
    ...(airport ? [airport] : []),
    ...wishlistForTrip,
    ...fillerSights
  ]

  const smoothDays = buildFlightAwareDays(
    selectedPlacesForTrip,
    daysCount,
    input.flight,
    maxStopsPerDay
  )

  // 沒選飯店用虛線佔位卡：座標在交通樞紐（順路計算正常），不顯示真實飯店名
  const hotelPlace =
    input.hotel ||
    (daysCount > 1
      ? buildPlaceholderHotel(input.cityId, selectedPlacesForTrip.find((p) => p.lat && p.lng))
      : null)

  // 抵達日順序：機場 → 飯店放行李 → 吃飯 → 再逛；樂園／水族館／展望台不落地就衝，挪到後面天
  if (daysCount > 1 && smoothDays.length > 1) {
    const day1 = smoothDays[0]
    const airportFirst = day1.length && day1[0].id === airport?.id ? [day1[0]] : []
    let day1Sights = day1.slice(airportFirst.length)
    const parkLike = day1Sights.filter((p) => isParkLikePlace(p))
    if (parkLike.length) {
      day1Sights = day1Sights.filter((p) => !parkLike.some((x) => x.id === p.id))
      // 挪到站數最少的中間天，但不能挪進全日樂園日（USJ 那天要保持獨立整天）
      let targetIdx = smoothDays.length - 1
      let minCount = Infinity
      for (let i = 1; i < smoothDays.length; i++) {
        if (smoothDays[i].some((p) => isFullDayAttraction(p))) continue
        if (smoothDays[i].length < minCount) { minCount = smoothDays[i].length; targetIdx = i }
      }
      const target = smoothDays[targetIdx]
      const endAirport = target.length && target[target.length - 1].id === airport?.id ? target.pop() : undefined
      // 目標天停留合計不超過 8 小時才挪（還要留移動與吃飯時間），放不下就不排這一站，
      // 不要為了保留景點把別天塞成走不完的一天。
      let targetStay = target.reduce((sum, p) => sum + (p.stayMinutes || 60), 0)
      for (const p of parkLike) {
        if (targetStay + (p.stayMinutes || 60) <= 480) {
          target.push(p)
          targetStay += p.stayMinutes || 60
        }
      }
      if (endAirport) target.push(endAirport)
    }
    // 吃飯站：Day1 沒有就從後面天拉一個市場／餐廳過來
    let meal = day1Sights.find((p) => isMealPlace(p))
    if (!meal) {
      for (let i = 1; i < smoothDays.length && !meal; i++) {
        const mi = smoothDays[i].findIndex((p) => isMealPlace(p))
        if (mi >= 0) meal = smoothDays[i].splice(mi, 1)[0]
      }
      if (meal) day1Sights = [meal, ...day1Sights]
    }
    if (meal) {
      day1Sights = [meal, ...day1Sights.filter((p) => p.id !== meal!.id)]
    }
    // 抵達日別塞滿：超出上限的站挪到後面第一個非樂園日最前面；
    // 樂園日是獨立整天，不能把溢出的站塞進去（USJ 後面多一個梅田就是這樣來的）。
    // 沒有合適的天就留在抵達日，不硬塞。
    const day1Cap = Math.max(1, maxStopsPerDay - 1)
    if (day1Sights.length > day1Cap) {
      const targetIdx = smoothDays.findIndex(
        (d, i) => i >= 1 && !d.some((p) => isParkLikePlace(p))
      )
      if (targetIdx > 0) {
        const overflow = day1Sights.splice(day1Cap)
        smoothDays[targetIdx] = [...overflow, ...smoothDays[targetIdx]]
      }
    }
    smoothDays[0] = [...airportFirst, ...day1Sights]
  }

  // 三餐排知名店家：每天午餐、晚餐各插一家離當天景點近、還沒用過的名店，
  // 早餐只在中間天且當天不滿時加；時間預算不夠就跳過，不硬塞爆表。
  {
    const restaurants = rawCityPlaces.filter((p) => p.category === '知名餐廳')
    const usedRestaurantIds = new Set<string>()
    const pickRestaurant = (dayPlaces: Place[], mealTag: string) => {
      const located = dayPlaces.filter((p) => p.lat && p.lng)
      if (!located.length) return null
      const center = {
        lat: located.reduce((sum, p) => sum + p.lat, 0) / located.length,
        lng: located.reduce((sum, p) => sum + p.lng, 0) / located.length
      }
      const byDist = (a: Place, b: Place) =>
        calculateDistanceKm(center.lat, center.lng, a.lat, a.lng) -
        calculateDistanceKm(center.lat, center.lng, b.lat, b.lng)
      const unused = restaurants.filter((p) => !usedRestaurantIds.has(p.id))
      return unused.filter((p) => p.tags.includes(mealTag)).sort(byDist)[0] || unused.sort(byDist)[0] || null
    }
    smoothDays.forEach((dayPlaces, idx) => {
      if (dayPlaces.some((p) => isFullDayAttraction(p))) {
        // 樂園獨占整天不塞餐；停留不到 7 小時、傍晚就結束的補一頓晚餐
        const park = dayPlaces.find((p) => isFullDayAttraction(p))
        if (park && (park.stayMinutes || 0) < 420 && idx < daysCount - 1) {
          const dinner = pickRestaurant(dayPlaces, '晚餐')
          if (dinner) { usedRestaurantIds.add(dinner.id); dayPlaces.push(dinner) }
        }
        return
      }
      const staySum = () => dayPlaces.reduce((sum, p) => sum + (p.stayMinutes || 60), 0)
      const endAirport = dayPlaces.length && dayPlaces[dayPlaces.length - 1].id === airport?.id
        ? dayPlaces.pop() : undefined
      // 早餐：中間天、當天停留不滿 7 小時、且餐廳池夠後面天數午晚餐才加
      const unusedCount = restaurants.filter((r) => !usedRestaurantIds.has(r.id)).length
      if (idx > 0 && idx < smoothDays.length - 1 && staySum() <= 420 && unusedCount > (daysCount - idx) * 2) {
        const breakfast = pickRestaurant(dayPlaces, '早餐')
        if (breakfast) { usedRestaurantIds.add(breakfast.id); dayPlaces.unshift(breakfast) }
      }
      // 午餐：完整天必排；抵達日中午前落地才排；回程日晚班機才排
      const arrMin = input.flight?.arrivalTime
        ? Number(input.flight.arrivalTime.split(':')[0]) * 60 + Number(input.flight.arrivalTime.split(':')[1] || 0)
        : 14 * 60
      const depMin = input.flight?.departureTime
        ? Number(input.flight.departureTime.split(':')[0]) * 60 + Number(input.flight.departureTime.split(':')[1] || 0)
        : 14 * 60
      const isFirst = idx === 0
      const isLast = idx === daysCount - 1
      if ((!isFirst && !isLast) || (isFirst && arrMin <= 11 * 60 + 30) || (isLast && depMin >= 17 * 60)) {
        const lunch = pickRestaurant(dayPlaces, '午餐')
        if (lunch) {
          usedRestaurantIds.add(lunch.id)
          // 插在到達時間最接近中午的位置（住宿站稍後才加，先算進去模擬）
          const base = hotelPlace && daysCount > 1 && idx > 0 ? [hotelPlace, ...dayPlaces] : dayPlaces
          const offset = base.length - dayPlaces.length
          let bestPos = Math.max(1, Math.floor(dayPlaces.length / 2))
          let bestScore = Infinity
          for (let pos = 0; pos <= dayPlaces.length; pos++) {
            const trial = [...base.slice(0, pos + offset), lunch, ...base.slice(pos + offset)]
            const tl = computeDayTimeline(trial, idx + 1, 'transit', input.flight)
            const [h, m] = tl[pos + offset].arrivalTime.split(':').map(Number)
            const arr = (h || 0) * 60 + (m || 0)
            const score =
              (arr >= 11 * 60 && arr <= 14 * 60 + 30
                ? Math.abs(arr - 12 * 60)
                : 1000 + Math.abs(arr - 12 * 60)) +
              (tl[pos + offset].gapMinutesBefore || 0) * 1.5
            if (score < bestScore) { bestScore = score; bestPos = pos }
          }
          dayPlaces.splice(bestPos, 0, lunch)
        }
      }
      // 晚餐：放當天最後（機場前）；回程日排不下會被收尾刪掉，不趕不上飛機
      if (!isLast || depMin >= 20 * 60) {
        const dinner = pickRestaurant(dayPlaces, '晚餐')
        if (dinner) { usedRestaurantIds.add(dinner.id); dayPlaces.push(dinner) }
      }
      if (endAirport) dayPlaces.push(endAirport)
    })
  }

  const transportMode = defaultTransportModeForCity(input.cityId, input.members)
  const days = smoothDays.map((dayPlaces, idx) => {
    let places = [...dayPlaces]
    if (hotelPlace && daysCount > 1) {
      if (idx === 0) {
        // 抵達日：機場後先去飯店放行李，再吃飯逛街
        const insertAt = places[0]?.id === airport?.id ? 1 : 0
        places.splice(insertAt, 0, hotelPlace)
      } else {
        places.unshift(hotelPlace)
      }
    }
    const finalized = finalizeGeneratedDay(places, idx, transportMode, input.flight, airport?.id, hotelPlace?.id, idx === daysCount - 1)
    places = finalized.places
    const ids = places.map((p) => p.id)
    const stopNotes: Record<number, string> = {}
    if (idx === 0) {
      const airportIdx = places.findIndex((p) => p.id === airport?.id)
      const hotelIdx = places.findIndex((p) => p.id === hotelPlace?.id)
      if (airportIdx >= 0) stopNotes[airportIdx] = '入境／通關＋領行李約 60 分鐘（估算，依現場排隊為準）'
      if (hotelIdx >= 0) stopNotes[hotelIdx] = '先到住宿放行李，休息一下再出門'
    }
    if (idx === daysCount - 1 && daysCount > 1) {
      const airportIdx = places.findIndex((p) => p.id === airport?.id)
      if (airportIdx >= 0) stopNotes[airportIdx] = '提早到機場報到、托運行李，過安檢後候機'
    }
    const parkIdx = places.findIndex((p) => isFullDayAttraction(p))
    if (parkIdx >= 0) stopNotes[parkIdx] = '午餐在園內解決，傍晚回市區吃晚餐'
    return {
      dayNumber: idx + 1,
      title:
        input.flight && idx === 0
          ? `第 1 天（${input.flight.arrivalTime || '時間待填'} 落地入境）`
          : input.flight && idx === daysCount - 1
            ? `第 ${idx + 1} 天（${input.flight.departureTime || '時間待填'} 返程起飛）`
            : `第 ${idx + 1} 天（${familyRec.paceLabel}）`,
      placeIds: ids,
      ...(finalized.stayOverrides ? { stayOverrides: finalized.stayOverrides } : {}),
      ...(Object.keys(stopNotes).length ? { stopNotes } : {}),
      ...generatedMealOverrides(places, idx, input.flight, finalized.stayOverrides)
    }
  })

  return {
    id: `trip-${Date.now().toString(36)}`,
    title: `${travelMonth} 月${input.cityShortName} ${daysCount} 日客製路線`,
    cityId: input.cityId,
    startDate: input.startDate,
    travelStyles: input.travelStyleIds?.length ? [...input.travelStyleIds] : undefined,
    // 城市型目的地預設大眾運輸；沖繩／四國才可能預設自駕（每段仍可自己改）
    transportMode,
    members: { ...input.members },
    flight: input.flight,
    // 初次生成已排最順：這天的順序先視為已確認，使用者手動改站序後才再提示
    dismissedRouteDays: days.map((d) => `d${d.dayNumber}:${d.placeIds.join('>')}`),
    hotel: hotelPlace || undefined,
    customPlaces: hotelPlace
      ? [...resolvedCustomPlaces, hotelPlace]
      : resolvedCustomPlaces,
    days
  }
}

// 自訂城市：向伺服器要 AI 挑選＋座標驗證過的景點清單；失敗回空陣列（維持空白行程）
export async function fetchAiCityPlaces(destination: string): Promise<Place[]> {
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
