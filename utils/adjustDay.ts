// 「調整今日」選單的純計算：瘦身候選、最空的一天、換一批、雨天換室內。
// 只算出新順序（slots：每格記原本第幾站 oldIdx，新換進來的記 -1），
// 實際改行程、重映逐站資料與復原快照由 composables/usePlannerAdjustDay.ts 負責。
import type { FlightSchedule, Place, PlannerState } from '~/types/travel'
import { reorderSlotsByIds } from '~/utils/dayEdits'
import { isLocatedPlace } from '~/utils/farStop'
import { calculateDistanceKm, estimateTravelMinutes, suggestOptimizedDayOrder } from '~/utils/routeMath'

type TravelMode = PlannerState['transportMode']
export interface DaySlot {
  id: string
  oldIdx: number
}

/** 起終點類站（機場／飯店／交通樞紐）：瘦身、換一批、雨天都不動 */
export type IsBaseStop = (place: Place) => boolean

/** 瘦身候選：非起終點、沒指定時間，依「拿掉可省多少時間」排序取前 2 */
export function findSlimCandidates(input: {
  places: Place[]
  fixedStarts: Record<number, string>
  stayMinutes: (idx: number) => number
  mode: TravelMode
  dayEndMin: number
  isBaseStop: IsBaseStop
}): Array<{ idx: number; place: Place; saved: number; endAfter: number }> {
  const { places, fixedStarts, mode } = input
  return places
    .map((place, idx) => {
      if (input.isBaseStop(place) || fixedStarts[idx]) return null
      const prev = places[idx - 1]
      const next = places[idx + 1]
      const stay = input.stayMinutes(idx)
      const travelIn = prev ? estimateTravelMinutes(prev, place, mode).minutes : 0
      const travelOut = next ? estimateTravelMinutes(place, next, mode).minutes : 0
      const bypass = prev && next ? estimateTravelMinutes(prev, next, mode).minutes : 0
      const saved = Math.max(0, stay + travelIn + travelOut - bypass)
      return { idx, place, saved, endAfter: input.dayEndMin - saved }
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => b.saved - a.saved)
    .slice(0, 2)
}

/** 其他天裡最空的一天（以站數計，避開今天；同站數取前面的天） */
export function findEmptiestOtherDay(
  days: Array<Pick<PlannerState['days'][number], 'dayNumber' | 'placeIds'>>,
  currentDayNumber: number | undefined,
): { dayNumber: number; count: number } | null {
  let best: { dayNumber: number; count: number } | null = null
  for (const day of days) {
    if (day.dayNumber === currentDayNumber) continue
    const count = day.placeIds.length
    if (!best || count < best.count) best = { dayNumber: day.dayNumber, count }
  }
  return best
}

/** 移到別天時插在目標天最後的飯店／機場之前，沒有就放最後 */
export function slimMoveInsertAt(
  targetPlaceIdsLength: number,
  targetPlaces: Place[],
  isBaseStop: IsBaseStop,
): number {
  let insertAt = targetPlaceIdsLength
  const last = targetPlaces[targetPlaces.length - 1]
  if (last && isBaseStop(last) && targetPlaces.length > 1) insertAt -= 1
  return insertAt
}

/** 這趟還沒排過、不是起終點的候選，依離今天中心由近到遠排序 */
export function nearbyUnusedPlaces(input: {
  pool: Place[]
  dayPlaces: Place[]
  usedIds: Set<string>
  isBaseStop: IsBaseStop
  filter?: (place: Place) => boolean
}): Place[] {
  const located = input.dayPlaces.filter((p) => isLocatedPlace(p))
  const center = located.length
    ? {
        lat: located.reduce((s, p) => s + p.lat, 0) / located.length,
        lng: located.reduce((s, p) => s + p.lng, 0) / located.length,
      }
    : null
  return input.pool
    .filter(
      (p) => !input.usedIds.has(p.id) && !input.isBaseStop(p) && (!input.filter || input.filter(p)),
    )
    .sort((a, b) =>
      center
        ? calculateDistanceKm(center.lat, center.lng, a.lat, a.lng) -
          calculateDistanceKm(center.lat, center.lng, b.lat, b.lng)
        : 0,
    )
}

/** 換一批可替換的站數：非起終點、沒指定時間 */
export function countSwappableStops(
  places: Place[],
  fixedStarts: Record<number, string>,
  isBaseStop: IsBaseStop,
): number {
  return places.filter((p, idx) => !isBaseStop(p) && !fixedStarts[idx]).length
}

/**
 * 換一批：保留起終點與指定時間的站，其餘依序換成 replacements；
 * 換完自動順路排序，仍爆到隔天凌晨就拿掉停留最長的可替換站（至少留 2 站）。
 */
export function planSwapBatch(input: {
  placeIds: string[]
  places: Place[]
  fixedStarts: Record<number, string>
  replacements: Place[]
  resolvePlace: (id: string) => Place | undefined
  mode: TravelMode
  dayNumber: number
  flight?: FlightSchedule
  startMin: number
  isBaseStop: IsBaseStop
}): { slots: DaySlot[]; dropped: number } {
  const { places, fixedStarts, replacements, resolvePlace, mode, isBaseStop } = input
  let cursor = 0
  let slots: DaySlot[] = input.placeIds.map((id, idx) => {
    if (isBaseStop(places[idx]) || fixedStarts[idx] || cursor >= replacements.length) {
      return { id, oldIdx: idx }
    }
    return { id: replacements[cursor++].id, oldIdx: -1 }
  })
  // 換完自動順路排序，不要換完又跳「可少走 XX 公里」
  const newPlaces = slots.map((slot) => resolvePlace(slot.id)).filter(Boolean) as Place[]
  if (newPlaces.length === slots.length && newPlaces.length >= 3) {
    const optimized = suggestOptimizedDayOrder(newPlaces, mode, {
      dayNumber: input.dayNumber,
      flight: input.flight,
    })
    if (optimized.hasImprovement) {
      slots = reorderSlotsByIds(slots, optimized.optimizedPlaces.map((p) => p.id))
    }
  }
  // 換完仍爆到隔天凌晨就自動減少可替換站，確保走得完
  const estimateEnd = (ids: string[]) => {
    const list = ids.map((id) => resolvePlace(id)).filter(Boolean) as Place[]
    let total = input.startMin
    list.forEach((place, i) => {
      total += isBaseStop(place) ? Math.min(place.stayMinutes || 45, 45) : place.stayMinutes || 60
      const next = list[i + 1]
      if (next) total += estimateTravelMinutes(place, next, mode).minutes
    })
    return total
  }
  let dropped = 0
  while (estimateEnd(slots.map((slot) => slot.id)) >= 24 * 60 && slots.length > 2) {
    const list = slots.map((slot) => resolvePlace(slot.id)).filter(Boolean) as Place[]
    let dropIdx = -1
    let dropCost = -1
    list.forEach((place, i) => {
      if (isBaseStop(place)) return
      const cost = place.stayMinutes || 60
      if (cost > dropCost) {
        dropCost = cost
        dropIdx = i
      }
    })
    if (dropIdx < 0) break
    slots.splice(dropIdx, 1)
    dropped++
  }
  return { slots, dropped }
}

function isRainKeepStop(place: Place, idx: number, fixedStarts: Record<number, string>, isBaseStop: IsBaseStop) {
  return (
    isBaseStop(place) ||
    Boolean(fixedStarts[idx]) ||
    place.category === '知名餐廳' ||
    (place.tags || []).includes('雨天室內')
  )
}

/** 下雨天要換掉的戶外站：非起終點、沒指定時間、不是餐廳、還不是雨天室內 */
export function findRainSwapTargets(
  places: Place[],
  fixedStarts: Record<number, string>,
  isBaseStop: IsBaseStop,
): Place[] {
  return places.filter((p, idx) => !isRainKeepStop(p, idx, fixedStarts, isBaseStop))
}

/** 雨天換室內：依序把戶外站換成 indoorPool，餐食、指定時間與起終點保留 */
export function planRainSwap(input: {
  placeIds: string[]
  places: Place[]
  fixedStarts: Record<number, string>
  indoorPool: Place[]
  isBaseStop: IsBaseStop
}): { slots: DaySlot[]; swapped: number } {
  let cursor = 0
  let swapped = 0
  const slots = input.placeIds.map((id, idx) => {
    if (
      isRainKeepStop(input.places[idx], idx, input.fixedStarts, input.isBaseStop) ||
      cursor >= input.indoorPool.length
    ) {
      return { id, oldIdx: idx }
    }
    swapped++
    return { id: input.indoorPool[cursor++].id, oldIdx: -1 }
  })
  return { slots, swapped }
}
