import type { CarRentalInfo } from '~/types/travel'

/**
 * 「取車 11:30・還車 14:00」：只存時間、沒存哪一天，不能寫成「11:30–14:00」
 * （看起來像同一天三個半小時）。規劃器第 2 步、出門手冊文字版、列印頁、Excel 共用。
 */
export function carRentalTimesText(rental: Pick<CarRentalInfo, 'pickupTime' | 'returnTime'>, sep = '・'): string {
  const parts: string[] = []
  if (rental.pickupTime) parts.push(`取車 ${rental.pickupTime}`)
  if (rental.returnTime) parts.push(`還車 ${rental.returnTime}`)
  return parts.join(sep)
}
