import { getPlacesByCity } from '~/data/places'
import {
  defaultTransportModeForCity,
  rankPlacesByInterestTags,
  recommendByFamily,
  type FamilyComposition
} from '~/utils/familyRecommender'
import { buildFlightAwareDays, calculateDistanceKm, computeDayTimeline, estimateTravelMinutes, inferStopMealLabel, isFullDayAttraction, isMealPlace, isParkLikePlace, isStairsHeavyPlace, suggestOptimizedDayOrder } from '~/utils/routeMath'
import { buildPlaceholderHotel } from '~/data/sampleHotels'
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

// 生成收尾（內建與自訂城市共用同一套）：最順排序＋22:00 收尾＋營業時間衝突處理
export function finalizeGeneratedDay(
  inputPlaces: Place[],
  idx: number,
  mode: 'transit' | 'car' | 'taxi',
  flight?: FlightSchedule,
  airportId?: string,
  hotelId?: string,
  isLastDay = false,
  stayOverrides?: Record<number, number>
): Place[] {
  let places = [...inputPlaces]
// 初次生成就排到最順：起終點放好後跑與「套用更順順序」相同的排序，
// 打開行程不該先跳「可套用更順順序」
if (places.length >= 4) {
  const opt = suggestOptimizedDayOrder(places, mode, {
    dayNumber: idx + 1,
    flight: flight,
    stayOverrides
  })
  if (opt.savedKm > 0) places = opt.optimizedPlaces
}
// 收尾上限 22:00：超了就從最後的非必要站開始減，不要一開局就爆表
// 用與規劃器完全相同的時間軸計算檢查：22:00 收尾＋營業時間衝突，
// 超了就減站，自動產生的行程不該一打開就跳警告
const timelineOf = (list: Place[]) =>
  computeDayTimeline(list, idx + 1, mode as 'transit' | 'car', flight, stayOverrides)
const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}
const conflictIdxOf = (list: Place[]) => {
  const tl = timelineOf(list)
  for (let i = 0; i < list.length; i++) {
    const m = (list[i].openHours || '').match(/(\d{1,2}):(\d{2})\s*[-–—~至]\s*(\d{1,2}):(\d{2})/)
    if (!m || /24\s*小時/.test(list[i].openHours || '')) continue
    const openMin = Number(m[1]) * 60 + Number(m[2])
    const closeMin = Number(m[3]) * 60 + Number(m[4])
    if (closeMin <= openMin) continue
    if (toMin(tl[i].arrivalTime) < openMin || toMin(tl[i].departTime) > closeMin) return i
  }
  return -1
}
const endMinOf = (list: Place[]) => {
  const tl = timelineOf(list)
  if (!tl.length) return 0
  const end = toMin(tl[tl.length - 1].departTime)
  return end < toMin(tl[0].arrivalTime) ? end + 24 * 60 : end
}
const endCap = isLastDay && flight?.departureTime
  ? Math.min(22 * 60, toMin(flight.departureTime) - 150)
  : 22 * 60
// 營業時間衝突先把衝突站往前挪（早打烊的排早上），挪不掉才減站
for (let guard = 0; guard < 6; guard++) {
  const ci = conflictIdxOf(places)
  if (ci <= 1) break
  const [moved] = places.splice(ci, 1)
  const insertAt = places[0]?.id === airportId || places[0]?.id === hotelId ? 1 : 0
  places.splice(insertAt, 0, moved)
  if (conflictIdxOf(places) === ci) break
}
while (places.length > 1 && (endMinOf(places) > endCap || conflictIdxOf(places) >= 0)) {
  const conflictIdx = conflictIdxOf(places)
  let dropIdx = -1
  const searchEnd = conflictIdx > 0 ? conflictIdx - 1 : places.length - 1
  if (conflictIdx < 0) {
    // 單純超時：先刪停留最短的小站，保住大景點（會安這種不該先被刪）
    let smallest = Infinity
    for (let i = searchEnd; i >= 0; i--) {
      const p = places[i]
      if (p.id === airportId || p.id === hotelId || p.category === '知名餐廳') continue
      if ((p.stayMinutes || 60) <= smallest) { smallest = p.stayMinutes || 60; dropIdx = i }
    }
  } else {
    for (let i = searchEnd; i >= 0; i--) {
      const p = places[i]
      if (p.id === airportId || p.id === hotelId || isMealPlace(p)) continue
      dropIdx = i
      break
    }
  }
  if (dropIdx < 0 && conflictIdx >= 0) {
    const p = places[conflictIdx]
    if (p.id !== airportId && p.id !== hotelId) dropIdx = conflictIdx
  }
  if (dropIdx < 0) {
    // 衝突站是餐廳且前面沒得減：減後面的站沒用，直接移除衝突餐廳
    if (conflictIdx >= 0 && places[conflictIdx].id !== airportId) dropIdx = conflictIdx
    else {
      // 只剩住宿／機場＋餐廳還超時（例如回程日午餐排到趕不上飛機）：
      // 餐廳也要刪，寧可不排也不要生成趕不上飛機的行程
      for (let i = places.length - 1; i >= 0; i--) {
        if (places[i].id !== airportId && places[i].id !== hotelId) { dropIdx = i; break }
      }
      if (dropIdx < 0) break
    }
  }
  places.splice(dropIdx, 1)
}
  // 同餐別只留一家：兩家都排在午餐／晚餐時段就移除第二家
  {
    const tl = timelineOf(places)
    const mealIdx = places.map((p, i) => (p.category === '知名餐廳' ? i : -1)).filter((i) => i >= 0)
    const lunchIdx = mealIdx.filter((i) => toMin(tl[i].arrivalTime) >= 10 * 60 && toMin(tl[i].arrivalTime) < 17 * 60)
    if (lunchIdx.length > 1) places.splice(lunchIdx[1], 1)
    const tl2 = timelineOf(places)
    const dinnerIdx = places
      .map((p, i) => (p.category === '知名餐廳' ? i : -1))
      .filter((i) => i >= 0 && toMin(tl2[i].arrivalTime) >= 17 * 60 && toMin(tl2[i].arrivalTime) < 21 * 60 + 30)
    if (dinnerIdx.length > 1) places.splice(dinnerIdx[1], 1)
  }
  return places
}

// 生成後把餐別寫死成覆寫：標籤跟實際時段一致，不靠店名猜。
// 晚餐太早到（14:30–17:00 之間、又是當天最後一站）就留空檔到 17:30 再吃，
// 不要 15:54 就吃「晚餐」還沒標籤；空檔在時間軸上看得見，是自由時間。
export function generatedMealOverrides(
  places: Place[],
  dayIdx: number,
  flight?: FlightSchedule,
  stayOverrides?: Record<number, number>
): { stopMealOverrides?: Record<number, StopMealTag>; stopStartOverrides?: Record<number, string> } {
  const tl = computeDayTimeline(places, dayIdx + 1, 'transit', flight, stayOverrides)
  const meal: Record<number, StopMealTag> = {}
  const start: Record<number, string> = {}
  const toMin = (hhmm: string) => Number(hhmm.split(':')[0]) * 60 + Number(hhmm.split(':')[1] || 0)
  places.forEach((p, i) => {
    if (p.category !== '知名餐廳' || !tl[i]) return
    const arr = toMin(tl[i].arrivalTime)
    if (arr < 10 * 60 + 30) meal[i] = 'breakfast'
    else if (arr < 14 * 60 + 30) meal[i] = 'lunch'
    else if (arr >= 17 * 60 && arr < 21 * 60 + 30) meal[i] = 'dinner'
    else if (arr >= 14 * 60 + 30 && arr < 17 * 60 && i === places.length - 1 && (p.tags || []).includes('晚餐')) {
      meal[i] = 'dinner'
      start[i] = '17:30'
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

    // 住宿佔位卡（市中心座標）每天第一站，含抵達日：時間軸才有起點，
    // 抵達日停留拉長到 90 分鐘，含出關、機場到市區、放行李的緩衝估算
    const median = (xs: number[]) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)] || 0
    const centerPlace = sights[0]
      ? { ...sights[0], lat: median(sights.map((p) => p.lat)), lng: median(sights.map((p) => p.lng)) }
      : undefined
    const hotelPlace = daysCount > 1 ? buildPlaceholderHotel(input.cityId, centerPlace) : null
    if (hotelPlace) {
      hotelPlace.name = `住宿（暫以${customName}市中心出發）`
      if (centerPlace) { hotelPlace.lat = centerPlace.lat; hotelPlace.lng = centerPlace.lng }
    }
    const perDay: Place[][] = Array.from({ length: daysCount }, () =>
      hotelPlace ? [hotelPlace] : []
    )
    const stayOverridesOf = (idx: number) =>
      idx === 0 && hotelPlace ? { 0: 90 } : undefined

    // 每天景點時間預算（停留＋移動）：先扣住宿與餐食保留，餐廳才塞得進去；
    // 完整天上限 10 小時（含餐食約 3.5 小時，景點預算 6.5 小時內）
    const dayBudget = perDay.map((_, idx) => {
      if (daysCount === 1) return Math.max(0, airportDeadline - 30 - arrMin - 90)
      // 抵達日輕量：以晚餐 21:00 前吃完為收尾（不是 22:00），
      // 不然下午落地還塞三站，晚餐被推到 20:21 才開始
      if (idx === 0) return Math.max(0, 21 * 60 - (arrMin + 90) - 105)
      if (idx === daysCount - 1) return Math.max(0, airportDeadline - 30 - 570 - 30)
      return 390
    })
    const dayLoad = perDay.map(() => 0)
    const dayBigCount = perDay.map(() => 0)
    const maxSights = perDay.map((_, idx) =>
      daysCount === 1 ? 2 : idx === 0 ? 3 : idx === daysCount - 1 ? 1 : 4
    )
    const sightCount = (idx: number) =>
      perDay[idx].filter((p) => p.id !== hotelPlace?.id).length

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
    const chosenParks = sights
      .filter(isThemePark)
      .sort((a, b) => parkScore(b) - parkScore(a))
      .slice(0, daysCount >= 3 ? parkCap : 0)
    const parkDayIdx = new Set<number>()
    chosenParks.forEach((p, i) => {
      const idx = Math.min(1 + i, daysCount - 2)
      perDay[idx].push(p)
      dayLoad[idx] = 9999 // 樂園日整天只排樂園（結束太早才補晚餐，見下方）
      dayBigCount[idx] = 1
      parkDayIdx.add(idx)
    })

    // 景點均衡分天：挑「裝完之後最空」的那天，完整天不會一邊爆一邊全空；
    // 某站塞不下就跳過那站繼續排後面的，不要整池一起丟掉
    const travelFromHotel = (p: Place) =>
      hotelPlace ? Math.min(90, estimateTravelMinutes(hotelPlace, p, 'transit').minutes) : 20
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
      perDay[bestIdx].push(sight)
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
      const moved = perDay[donor].pop()
      if (moved) perDay[idx].push(moved)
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
        (p) => p.id !== hotelPlace?.id && !isBigSight(p) && (p.stayMinutes || 90) <= 90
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
    const pickRestaurant = (dayPlaces: Place[], tag: string) => {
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
      const unused = restaurants.filter((r) => !usedR.has(r.id))
      return (
        unused.filter((r) => (r.tags || []).includes(tag)).sort(byDist)[0] ||
        unused.sort(byDist)[0] ||
        null
      )
    }
    const timelineEnd = (places: Place[], idx: number) => {
      const tl = computeDayTimeline(places, idx + 1, 'transit', input.flight, stayOverridesOf(idx))
      if (!tl.length) return 0
      const [h, m] = tl[tl.length - 1].departTime.split(':').map(Number)
      return (h || 0) * 60 + (m || 0)
    }
    // 午餐插在到達時間最接近中午的位置，不要排到下午三點才叫午餐
    const insertLunch = (dayPlaces: Place[], idx: number, lunch: Place) => {
      let bestPos = dayPlaces.length
      let bestScore = Infinity
      for (let pos = 1; pos <= dayPlaces.length; pos++) {
        const trial = [...dayPlaces.slice(0, pos), lunch, ...dayPlaces.slice(pos)]
        const tl = computeDayTimeline(trial, idx + 1, 'transit', input.flight, stayOverridesOf(idx))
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
        // 樂園獨占整天不塞餐；但若傍晚就結束（19:00 前），回市區補一頓晚餐，
        // 不讓晚上全空
        if (timelineEnd(dayPlaces, idx) < 19 * 60) {
          const dinner = pickRestaurant(dayPlaces, '晚餐')
          if (dinner) { usedR.add(dinner.id); dayPlaces.push(dinner) }
        }
        return
      }
      if (isLast && daysCount > 1) {
        // 回程日：先驗證時間，結束＋去機場保留 30 分鐘還在期限內才排
        const mealTag = depMin >= 17 * 60 ? '午餐' : '早餐'
        // 逐家試：最近的塞不下就換停留短一點的，不要直接放棄
        for (let tries = 0; tries < restaurants.length; tries++) {
          const meal = pickRestaurant(dayPlaces, mealTag)
          if (!meal) break
          if (timelineEnd([...dayPlaces, meal], idx) <= airportDeadline - 30) {
            usedR.add(meal.id)
            dayPlaces.push(meal)
            break
          }
          usedR.add(meal.id) // 這家塞不下，換下一家試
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
        if (dinner) { usedR.add(dinner.id); dayPlaces.push(dinner) }
      }
    })

    for (let i = 0; i < perDay.length; i++) {
      perDay[i] = finalizeGeneratedDay(
        perDay[i], i, 'transit', input.flight, undefined, hotelPlace?.id,
        i === perDay.length - 1, stayOverridesOf(i)
      )
    }
    const customPlaces = hotelPlace ? [...input.aiPlaces, hotelPlace] : input.aiPlaces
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
      days: perDay.map((dayPlaces, idx) => ({
        dayNumber: idx + 1,
        title: `第 ${idx + 1} 天`,
        placeIds: dayPlaces.map((p) => p.id),
        ...(stayOverridesOf(idx) && dayPlaces[0]?.id === hotelPlace?.id
          ? {
              stayOverrides: stayOverridesOf(idx),
              stopNotes: { 0: '抵達後先到住宿放行李（已含出關與機場到市區的緩衝估算）' }
            }
          : {}),
        ...generatedMealOverrides(dayPlaces, idx, input.flight, stayOverridesOf(idx))
      }))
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
    places = finalizeGeneratedDay(places, idx, transportMode, input.flight, airport?.id, hotelPlace?.id, idx === daysCount - 1)
    const ids = places.map((p) => p.id)
    return {
      dayNumber: idx + 1,
      title:
        input.flight && idx === 0
          ? `第 1 天（${input.flight.arrivalTime || '時間待填'} 落地入境）`
          : input.flight && idx === daysCount - 1
            ? `第 ${idx + 1} 天（${input.flight.departureTime || '時間待填'} 返程起飛）`
            : `第 ${idx + 1} 天（${familyRec.paceLabel}）`,
      placeIds: ids,
      ...generatedMealOverrides(places, idx, input.flight)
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
