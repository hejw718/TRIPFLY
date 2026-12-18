// 加景點時：放在哪一站後面最順路、這個地點是不是已經排過。
// 純函式，規劃器的加景點抽屜、地點搜尋都走這裡。
import type { Place } from '~/types/travel'
import { isPlaceholderHotelPlace } from '~/data/sampleHotels'
import { calculateDistanceKm, inferStopMealLabel, isAirportPlace, isHotelPlace } from '~/utils/routeMath'

/** 機場、飯店、住宿佔位：一天的起點與終點，新景點不放在它們外側 */
export function isBaseStop(place?: Place): boolean {
  return Boolean(place) && (isAirportPlace(place) || isHotelPlace(place) || isPlaceholderHotelPlace(place))
}

const hasCoords = (p?: Place) =>
  Boolean(p) && Number.isFinite(p!.lat) && Number.isFinite(p!.lng) && !(p!.lat === 0 && p!.lng === 0)

const km = (a?: Place, b?: Place) =>
  hasCoords(a) && hasCoords(b) ? calculateDistanceKm(a!.lat, a!.lng, b!.lat, b!.lng) : 0

/** 晚餐、宵夜：一般景點排在它們前面，不要吃完晚餐才去白天的景點 */
const isEveningMeal = (label: string | null | undefined) => label === '晚餐' || label === '宵夜'

/**
 * 新景點要插在第幾個位置（0 起算，插在該 index 前面）。
 * - 不放在當天開頭的機場／飯店前面，也不放在結尾的飯店／機場後面
 * - 一般景點不排在晚餐之後；餐廳不受這個限制
 * - 範圍內選繞路最少的位置（前一站→新站→下一站 比 前一站→下一站 多走的直線距離）
 * mealLabelAt：第 idx 站的餐別（規劃器依實際時間算）；沒給就用地點本身推測。
 */
export function bestInsertIndex(
  places: Place[],
  candidate: Place,
  mealLabelAt?: (idx: number) => string | null,
): number {
  const n = places.length
  if (n === 0) return 0

  // 整天只有機場／飯店：插在回程機場前；沒有回程機場就插在最後一個住宿前（落地日接在飯店後）
  if (places.every(isBaseStop)) {
    const airportAfterStart = places.findIndex((p, i) => i > 0 && isAirportPlace(p))
    if (airportAfterStart > 0) return airportAfterStart
    if (isAirportPlace(places[0])) return n
    return n >= 2 ? n - 1 : n
  }

  let lo = 0
  while (lo < n && isBaseStop(places[lo])) lo++
  let hi = n
  while (hi > lo && isBaseStop(places[hi - 1])) hi--

  const candidateIsFood = Boolean(inferStopMealLabel(candidate, 12 * 60))
  if (!candidateIsFood) {
    for (let i = lo; i < hi; i++) {
      const label = mealLabelAt ? mealLabelAt(i) : inferStopMealLabel(places[i])
      if (isEveningMeal(label)) {
        hi = i
        break
      }
    }
  }

  if (!hasCoords(candidate)) return hi
  let best = hi
  let bestCost = Infinity
  for (let k = lo; k <= hi; k++) {
    const prev = places[k - 1]
    const next = places[k]
    const cost = km(prev, candidate) + km(candidate, next) - (prev && next ? km(prev, next) : 0)
    if (cost < bestCost - 1e-9) {
      best = k
      bestCost = cost
    }
  }
  return best
}

const normName = (name?: string) => (name || '').replace(/\s+/g, '').toLowerCase()

/** 同一個地點：Google 地點 id 相同，或名稱相同（複本會換 id，但名稱不變） */
export function isSamePlace(a: Place, b: Place): boolean {
  if (a.googlePlaceId && a.googlePlaceId === b.googlePlaceId) return true
  const na = normName(a.name)
  return Boolean(na) && na === normName(b.name)
}

/** 算不算「排過的景點」：機場、飯店、住宿佔位、空白餐點卡每天都會有，不算 */
export function isTrackableStop(place?: Place): boolean {
  return Boolean(place) && !isBaseStop(place) && !place!.id.startsWith('meal-')
}

/** 這個地點已經排在哪幾天、哪幾站（dayPlaces[天][站]） */
export function findScheduledCopies(dayPlaces: Place[][], candidate: Place): Array<{ dayIndex: number; stopIndex: number }> {
  if (!isTrackableStop(candidate)) return []
  const hits: Array<{ dayIndex: number; stopIndex: number }> = []
  dayPlaces.forEach((places, dayIndex) =>
    places.forEach((p, stopIndex) => {
      if (isTrackableStop(p) && isSamePlace(p, candidate)) hits.push({ dayIndex, stopIndex })
    }),
  )
  return hits
}

/** 景點清單用：每個地點名稱排在第幾天（1 起算，去重排序） */
export function scheduledDayNumbersByName(dayPlaces: Place[][]): Record<string, number[]> {
  const out: Record<string, number[]> = {}
  dayPlaces.forEach((places, dayIndex) => {
    for (const p of places) {
      if (!isTrackableStop(p)) continue
      const key = normName(p.name)
      if (!key) continue
      const list = (out[key] ||= [])
      if (!list.includes(dayIndex + 1)) list.push(dayIndex + 1)
    }
  })
  return out
}

export function scheduledDaysOf(map: Record<string, number[]>, place: Place): number[] {
  return map[normName(place.name)] || []
}
