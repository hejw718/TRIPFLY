import { getPlacesByCity } from '~/data/places'
import {
  defaultTransportModeForCity,
  rankPlacesByInterestTags,
  recommendByFamily,
  type FamilyComposition
} from '~/utils/familyRecommender'
import { buildFlightAwareDays, calculateDistanceKm, computeDayTimeline, estimateTravelMinutes, isFullDayAttraction, isMealPlace, isParkLikePlace, isStairsHeavyPlace, suggestOptimizedDayOrder } from '~/utils/routeMath'
import { buildPlaceholderHotel } from '~/data/sampleHotels'
import type { CityId, FlightSchedule, Place, PlannerState } from '~/types/travel'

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
  isLastDay = false
): Place[] {
  let places = [...inputPlaces]
// 初次生成就排到最順：起終點放好後跑與「套用更順順序」相同的排序，
// 打開行程不該先跳「可套用更順順序」
if (places.length >= 4) {
  const opt = suggestOptimizedDayOrder(places, mode, {
    dayNumber: idx + 1,
    flight: flight
  })
  if (opt.savedKm > 0) places = opt.optimizedPlaces
}
// 收尾上限 22:00：超了就從最後的非必要站開始減，不要一開局就爆表
// 用與規劃器完全相同的時間軸計算檢查：22:00 收尾＋營業時間衝突，
// 超了就減站，自動產生的行程不該一打開就跳警告
const timelineOf = (list: Place[]) =>
  computeDayTimeline(list, idx + 1, mode as 'transit' | 'car', flight)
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
  for (let i = searchEnd; i >= 0; i--) {
    const p = places[i]
    if (p.id === airportId || p.id === hotelId || isMealPlace(p)) continue
    dropIdx = i
    break
  }
  if (dropIdx < 0 && conflictIdx >= 0) {
    const p = places[conflictIdx]
    if (p.id !== airportId && p.id !== hotelId) dropIdx = conflictIdx
  }
  if (dropIdx < 0) {
    // 衝突站是餐廳且前面沒得減：減後面的站沒用，直接移除衝突餐廳
    if (conflictIdx >= 0 && places[conflictIdx].id !== airportId) dropIdx = conflictIdx
    else break
  }
  places.splice(dropIdx, 1)
}
  // 同餐別只留一家：兩家都排在午餐時段就移除第二家，避免兩家午餐
  {
    const tl = timelineOf(places)
    const mealIdx = places.map((p, i) => (isMealPlace(p) ? i : -1)).filter((i) => i >= 0)
    const lunchIdx = mealIdx.filter((i) => toMin(tl[i].arrivalTime) >= 10 * 60 && toMin(tl[i].arrivalTime) < 17 * 60)
    if (lunchIdx.length > 1) places.splice(lunchIdx[1], 1)
  }
  return places
}

export function buildAutoGeneratedTrip(input: AutoGenerateTripInput): PlannerState {
  const travelMonth = Number(input.startDate.split('-')[1]) || 4
  const daysCount = Math.max(1, Math.min(14, input.days))
  const customName = input.customDestination?.trim()

  if (customName && input.aiPlaces?.length) {
    // 自訂城市 AI 景點：套用與內建城市相同的常識規則——
    // 樂園排中間天整天、機場旁景點放最後一天、抵達日依落地時間算預算
    const sights = input.aiPlaces.filter((p) => p.category !== '知名餐廳')
    const restaurants = input.aiPlaces.filter((p) => p.category === '知名餐廳')
    const perDay: Place[][] = Array.from({ length: daysCount }, () => [])
    const dayBudget = perDay.map((_, idx) => {
      if (idx === 0 && input.flight?.arrivalTime) {
        const [h, m] = input.flight.arrivalTime.split(':').map(Number)
        return Math.max(120, 22 * 60 - ((h || 14) * 60 + (m || 0)) - 60)
      }
      if (idx === daysCount - 1 && daysCount > 1 && input.flight?.departureTime) {
        const [h, m] = input.flight.departureTime.split(':').map(Number)
        // 回程日：09:30 出發到起飛前 2.5 小時到機場
        return Math.max(0, (h || 14) * 60 + (m || 0) - 150 - 570)
      }
      return 600
    })
    const dayStay = perDay.map(() => 0)
    const isAirportLike = (p: Place) => /機場|星耀樟宜|Jewel/i.test(p.name)
    const parkLike = sights.filter((p) => isParkLikePlace(p) || isFullDayAttraction(p) || (p.stayMinutes || 0) >= 180 || /環球影城|迪士尼|動物園|植物園|海洋館|水族館|樂園/.test(p.name))
    const airportLike = sights.filter((p) => isAirportLike(p) && !parkLike.includes(p))
    const rest = sights.filter((p) => !parkLike.includes(p) && !airportLike.includes(p))
    // 大園區上限依完整天數：一天最多 1 個；1 個完整天全趟上限 1 個，
    // 2 個以上完整天上限 2 個。沒排進的留在加景點推薦，不硬塞。
    const fullDays = Math.max(0, daysCount - 2)
    const parkCap = fullDays >= 2 ? 2 : 1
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
    const chosenParks = [...parkLike].sort((a, b) => parkScore(b) - parkScore(a)).slice(0, parkCap)
    chosenParks.forEach((p, i) => {
      const idx = daysCount >= 3 ? Math.min(1 + i, daysCount - 2) : daysCount - 1
      perDay[idx].push(p)
      dayStay[idx] = 9999 // 樂園日整天只排樂園，不加其他行程
    })
    // 短回程日補短站：起飛 13:00 後才補近機場短站；11:00 前早班機直接去機場
    const depMin = input.flight?.departureTime
      ? Number(input.flight.departureTime.split(':')[0]) * 60 + Number(input.flight.departureTime.split(':')[1] || 0)
      : 14 * 60
    if (depMin > 13 * 60 && airportLike.length) {
      const p = airportLike[0]
      perDay[daysCount - 1].push(p)
      dayStay[daysCount - 1] += p.stayMinutes || 90
    }
    for (const sight of rest) {
      const stay = sight.stayMinutes || 90
      let idx = perDay.findIndex((_, i) => dayStay[i] + stay <= dayBudget[i])
      if (idx < 0) break
      perDay[idx].push(sight)
      dayStay[idx] += stay
    }
    const usedR = new Set<string>()
    if (depMin > 13 * 60 && daysCount > 1 && perDay[daysCount - 1].length === 0) {
      const breakfast = restaurants.find((r) => r.tags.includes('早餐'))
      if (breakfast) { usedR.add(breakfast.id); perDay[daysCount - 1].push(breakfast) }
    }
    perDay.forEach((dayPlaces, dayIdx) => {
      if (dayStay[dayIdx] >= 9999) return // 樂園日不加餐廳
      const staySum = () => dayPlaces.reduce((sum, p) => sum + (p.stayMinutes || 60), 0)
      const pick = (tag: string) => restaurants.find((r) => !usedR.has(r.id) && r.tags.includes(tag))
      if (dayIdx > 0 && dayIdx < daysCount - 1 || staySum() + 60 <= dayBudget[dayIdx]) {
        const lunch = pick('午餐')
        if (lunch) { usedR.add(lunch.id); dayPlaces.splice(Math.max(1, Math.floor(dayPlaces.length / 2)), 0, lunch) }
      }
      if (dayIdx < daysCount - 1 || staySum() + 60 <= dayBudget[dayIdx]) {
        const dinner = pick('晚餐')
        if (dinner) { usedR.add(dinner.id); dayPlaces.push(dinner) }
      }
    })
    // 住宿佔位卡（市中心座標）放每天開頭，路線計算才有起點
    const median = (xs: number[]) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)] || 0
    const centerPlace = sights[0]
      ? { ...sights[0], lat: median(sights.map((p) => p.lat)), lng: median(sights.map((p) => p.lng)) }
      : undefined
    const hotelPlace = daysCount > 1 ? buildPlaceholderHotel(input.cityId, centerPlace) : null
    if (hotelPlace) {
      hotelPlace.name = `住宿（暫以${customName}市中心出發）`
      if (centerPlace) { hotelPlace.lat = centerPlace.lat; hotelPlace.lng = centerPlace.lng }
      perDay.forEach((dayPlaces, idx) => {
        if (idx > 0) dayPlaces.unshift(hotelPlace)
      })
    }
    for (let i = 0; i < perDay.length; i++) {
      perDay[i] = finalizeGeneratedDay(perDay[i], i, 'transit', input.flight, undefined, hotelPlace?.id, i === perDay.length - 1)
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
        placeIds: dayPlaces.map((p) => p.id)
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
      return restaurants
        .filter((p) => !usedRestaurantIds.has(p.id) && p.tags.includes(mealTag))
        .sort((a, b) =>
          calculateDistanceKm(center.lat, center.lng, a.lat, a.lng) -
          calculateDistanceKm(center.lat, center.lng, b.lat, b.lng)
        )[0] || null
    }
    smoothDays.forEach((dayPlaces, idx) => {
      if (dayPlaces.some((p) => isFullDayAttraction(p))) return
      const staySum = () => dayPlaces.reduce((sum, p) => sum + (p.stayMinutes || 60), 0)
      const endAirport = dayPlaces.length && dayPlaces[dayPlaces.length - 1].id === airport?.id
        ? dayPlaces.pop() : undefined
      // 早餐：中間天、當天停留不滿 7 小時才加，放最前面
      if (idx > 0 && idx < smoothDays.length - 1 && staySum() <= 420) {
        const breakfast = pickRestaurant(dayPlaces, '早餐')
        if (breakfast) { usedRestaurantIds.add(breakfast.id); dayPlaces.unshift(breakfast) }
      }
      // 午餐：插在當天中段
      if (dayIdx > 0 && dayIdx < daysCount - 1 || staySum() + 60 <= dayBudget[dayIdx]) {
        const lunch = pickRestaurant(dayPlaces, '午餐')
        if (lunch) {
          usedRestaurantIds.add(lunch.id)
          dayPlaces.splice(Math.max(1, Math.floor(dayPlaces.length / 2)), 0, lunch)
        }
      }
      // 晚餐：放當天最後（機場前）
      if (dayIdx < daysCount - 1 || staySum() + 60 <= dayBudget[dayIdx]) {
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
      placeIds: ids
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
