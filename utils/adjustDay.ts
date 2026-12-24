// 「調整今日」選單的純計算：瘦身候選、最空的一天、換一批、雨天換室內。
// 只算出新順序（slots：每格記原本第幾站 oldIdx，新換進來的記 -1），
// 實際改行程、重映逐站資料與復原快照由 composables/usePlannerAdjustDay.ts 負責。
import type { FlightSchedule, Place, PlannerState } from '~/types/travel'
import { reorderSlotsByIds } from '~/utils/dayEdits'
import { isLocatedPlace } from '~/utils/farStop'
import { isClosedOnWeekday, openHoursClash } from '~/utils/openHours'
import { calculateDistanceKm, estimateTravelMinutes, meanLatLng, suggestOptimizedDayOrder } from '~/utils/routeMath'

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
  const center = meanLatLng(located)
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

/**
 * 雨天換室內：把戶外站換成 indoorPool（近的在前），餐食、指定時間與起終點保留。
 * 給了 slotTimes 就挑那個時段有開的（原本那站幾點開始＋新站停留，不在公休日），
 * 而且優先挑停留不比原本久的（都比較久就挑最短的），免得整天往後推、後面的站超過營業時間；
 * 都對不上才退而用最近的，畫面的營業時間提醒會照常標出來。
 */
export function planRainSwap(input: {
  placeIds: string[]
  places: Place[]
  fixedStarts: Record<number, string>
  indoorPool: Place[]
  isBaseStop: IsBaseStop
  /** 每站原本的開始、結束時間（分鐘，與 places 同順序） */
  slotTimes?: Array<{ startMin: number; endMin?: number }>
  /** 這天的月份（季節營業時間）與星期（公休） */
  month?: number | null
  weekdayChar?: string | null
}): { slots: DaySlot[]; swapped: number } {
  const remaining = [...input.indoorPool]
  const fits = (p: Place, startMin: number) =>
    !openHoursClash(p.openHours, startMin, startMin + (p.stayMinutes || 60), input.month) &&
    !isClosedOnWeekday(p.openHours, input.weekdayChar)
  let swapped = 0
  const slots = input.placeIds.map((id, idx) => {
    if (isRainKeepStop(input.places[idx], idx, input.fixedStarts, input.isBaseStop) || !remaining.length) {
      return { id, oldIdx: idx }
    }
    const slot = input.slotTimes?.[idx]
    let pick = 0
    if (slot) {
      const oldStay = typeof slot.endMin === 'number' ? slot.endMin - slot.startMin : Infinity
      const stay = (p: Place) => p.stayMinutes || 60
      const open = remaining.map((p, i) => ({ p, i })).filter(({ p }) => fits(p, slot.startMin))
      // 有開的裡面：停留不比原本久的取最近；都比較久就取停留最短的；都沒開就取最近的
      const short = open.find(({ p }) => stay(p) <= oldStay)
      const shortest = open.reduce<(typeof open)[number] | undefined>((a, b) => (!a || stay(b.p) < stay(a.p) ? b : a), undefined)
      pick = (short || shortest)?.i ?? 0
    }
    const [place] = remaining.splice(pick, 1)
    swapped++
    return { id: place.id, oldIdx: -1 }
  })
  return { slots, swapped }
}
