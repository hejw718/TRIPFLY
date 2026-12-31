// 逐站「時間排得對不對」的共用判定：營業時間衝突、時段不對（夜景排上午）、
// 貼上行程時原文寫的「早上／晚上」沒對上。時間軸警告、健檢卡、加景點挑位置、
// 「套用更順順序」擋卡都用這裡，免得同一站在不同地方被判得不一樣。
import type { FlightSchedule, Place, PlannerState } from '~/types/travel'
import { orderFromIds, remapDayRecords } from '~/utils/dayEdits'
import { buildDayStops } from '~/utils/dayStops'
import { openHoursClash } from '~/utils/openHours'
import { TIME_HINT_TAG } from '~/utils/ownTripImport'
import { earlyArrivalGraceMin } from '~/utils/routeMath'
import { TIME_OF_DAY_RULES } from '~/utils/routeTextImport'
import { timeSlotWarning } from '~/utils/timeSlot'

type PlannerDay = PlannerState['days'][number]

/** 營業時間衝突；開門前在寬限內到場排隊（樂園、整理券）是刻意的，不算 */
export function effectiveHoursClash(place: Place, startMin: number, endMin: number, month?: number | null) {
  const raw = openHoursClash(place.openHours, startMin, endMin, month)
  if (raw?.kind === 'early' && raw.openMin - startMin <= earlyArrivalGraceMin(place)) return null
  return raw
}

/** 貼上行程時原文寫的時段（早上、晚上），排到的開始時間落在範圍外就回傳該時段 */
export function timeHintMiss(place: Place, startMin: number): { label: string; from: number; to: number } | null {
  const tag = (place.tags || []).find((t) => t.startsWith(TIME_HINT_TAG))
  if (!tag) return null
  const label = tag.slice(TIME_HINT_TAG.length)
  const rule = Object.values(TIME_OF_DAY_RULES).find((r) => r.label === label)
  if (!rule || (startMin >= rule.from && startMin <= rule.to)) return null
  return rule
}

/** 一整天有幾個時間問題（營業時間或時段算一個，原文時段沒對上另算一個） */
export function countStopTimeIssues(
  places: Place[],
  stops: Array<{ actualStartMin: number; actualEndMin: number } | undefined>,
  month?: number | null,
): number {
  let count = 0
  places.forEach((p, idx) => {
    const s = stops[idx]
    if (!s) return
    if (effectiveHoursClash(p, s.actualStartMin, s.actualEndMin, month) || timeSlotWarning(p, s.actualStartMin)) count += 1
    if (timeHintMiss(p, s.actualStartMin)) count += 1
  })
  return count
}

/**
 * 照推薦順序重排後，時間問題會不會變多。
 * 用跟真的套用時同一套搬移（remapDayRecords：停留、指定時間、交通段跟著站走），
 * 再用跟時間軸同一條鏈（buildDayStops）排時間，算出來的就是按下去後畫面上會看到的。
 * 鎖定站在推薦時是固定槽位、不會被搬，前後用同一組鎖定索引。
 */
export function reorderAddsTimeIssues(input: {
  day: PlannerDay
  places: Place[]
  optimizedPlaces: Place[]
  transportMode: 'transit' | 'car' | 'taxi'
  flight?: FlightSchedule
  lockedStopIndices?: Iterable<number>
  month?: number | null
}): boolean {
  const { day, places, optimizedPlaces } = input
  const order = orderFromIds(day.placeIds, optimizedPlaces.map((p) => p.id))
  if (!order) return false
  const trial: PlannerDay = { ...day, placeIds: optimizedPlaces.map((p) => p.id) }
  remapDayRecords(trial, order)
  const issues = (list: Place[], d: PlannerDay) =>
    countStopTimeIssues(
      list,
      buildDayStops({
        places: list,
        dayNumber: d.dayNumber || 1,
        transportMode: input.transportMode,
        flight: input.flight,
        stayOverrides: d.stayOverrides,
        startTime: d.startTime,
        stopStartOverrides: d.stopStartOverrides,
        segmentOverrides: d.segmentOverrides,
        lockedStopIndices: input.lockedStopIndices,
      }).stops,
      input.month,
    )
  return issues(optimizedPlaces, trial) > issues(places, day)
}
