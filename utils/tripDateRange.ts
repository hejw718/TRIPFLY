// 出發日＋回程日 ↔ 天數：表單讓使用者直接選「幾號到幾號」，不用自己算天數。
// 資料照舊存出發日＋天數（行程的 days 陣列），這裡只負責換算。
import { addDaysToDateStr, dateStrToUtcDay } from '~/utils/scheduleDelay'

export const TRIP_DAYS_MAX = 14

/** 出發日＋天數 → 回程日（3 天：1/7 → 1/9） */
export function returnDateFor(startDate: string, days: number): string {
  return addDaysToDateStr(startDate, Math.max(1, days) - 1) || ''
}

/** 出發日到回程日共幾天（含頭尾）；日期不對或回程早於出發回 null，超過上限截在上限 */
export function daysForRange(startDate: string, returnDate: string): number | null {
  const a = dateStrToUtcDay(startDate)
  const b = dateStrToUtcDay(returnDate)
  if (a === null || b === null || b < a) return null
  return Math.min(TRIP_DAYS_MAX, b - a + 1)
}

/** 「3 天 2 夜」 */
export function daysNightsLabel(days: number): string {
  return `${days} 天 ${Math.max(0, days - 1)} 夜`
}
