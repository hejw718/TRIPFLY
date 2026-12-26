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
 * - 不讓營業時間衝突變多：新站本身沒在營業、或把後面的站擠到打烊後，都先避開
 * - 範圍內選繞路最少的位置（前一站→新站→下一站 比 前一站→下一站 多走的直線距離）
 * mealLabelAt：第 idx 站的餐別（規劃器依實際時間算）；沒給就用地點本身推測。
 * hoursConflicts：試排後整天有幾站跟營業時間衝突（規劃器依實際時間算）；沒給就只看距離。
 *   每個位置都會衝突時，挑衝突最少的。
 */
export function bestInsertIndex(
  places: Place[],
  candidate: Place,
  mealLabelAt?: (idx: number) => string | null,
  hoursConflicts?: (trial: Place[], insertedAt: number) => number,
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

  const conflictsAt = (k: number) => {
    if (!hoursConflicts) return 0
    const trial = [...places.slice(0, k), candidate, ...places.slice(k)]
    return hoursConflicts(trial, k)
  }
  if (!hasCoords(candidate)) {
    if (!hoursConflicts) return hi
    // 沒定位：距離比不出來，排最後；最後會撞營業時間才往前找
    let best = hi
    let bestConflicts = conflictsAt(hi)
    for (let k = hi - 1; k >= lo && bestConflicts > 0; k--) {
      const c = conflictsAt(k)
      if (c < bestConflicts) {
        best = k
        bestConflicts = c
      }
    }
    return best
  }
  let best = hi
  let bestConflicts = Infinity
  let bestCost = Infinity
  for (let k = lo; k <= hi; k++) {
    const prev = places[k - 1]
    const next = places[k]
    const cost = km(prev, candidate) + km(candidate, next) - (prev && next ? km(prev, next) : 0)
    const conflicts = conflictsAt(k)
    if (conflicts < bestConflicts || (conflicts === bestConflicts && cost < bestCost - 1e-9)) {
      best = k
      bestConflicts = conflicts
      bestCost = cost
    }
  }
  return best
}

// 名稱不去括號：分店名就住在括號裡，去掉會讓星巴克（信義店）跟星巴克（西門店）變同一個
const normName = (name?: string) => (name || '').replace(/\s+/g, '').toLowerCase()

const baseName = (name?: string) => normName(name).replace(/[（(].*?[）)]/g, '')
const inParens = (name?: string) => (normName(name).match(/[（(](.*?)[）)]/)?.[1] || '')

/**
 * 產生器刻意放在前一站座標上的卡：未填住宿的佔位卡、「住宿附近找吃的」那一餐。
 * 它們 0 公里是對的，不是沒定位，所以健檢不該叫使用者去貼 Google Maps 連結。
 */
export function isColocatedByDesign(place?: { id?: string; name?: string } | null): boolean {
  if (!place) return false
  return isPlaceholderHotelPlace(place) || /^meal-(breakfast|lunch)-free-d\d+$/.test(place.id || '')
}

/**
 * 同一個地點。判斷有先後：
 * 1. 兩邊都有 Google 地點 id → 以 id 為準，不同就是不同，不再用名稱猜
 * 2. 比名稱：括號外的主名要一樣
 * 3. 兩邊括號裡都有字且不一樣 → 不同（星巴克（信義店）≠ 星巴克（西門店））
 *    只有一邊有括號 → 同一個（名古屋城 = 名古屋城（天守閣））
 */
export function samePlaceIdentity(
  a: { name: string; googlePlaceId?: string },
  b: { name: string; googlePlaceId?: string },
): boolean {
  if (a.googlePlaceId && b.googlePlaceId) return a.googlePlaceId === b.googlePlaceId
  const base = baseName(a.name)
  if (!base || base !== baseName(b.name)) return false
  const qa = inParens(a.name)
  const qb = inParens(b.name)
  return !qa || !qb || qa === qb
}

export function isSamePlace(a: Place, b: Place): boolean {
  return samePlaceIdentity(a, b)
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
