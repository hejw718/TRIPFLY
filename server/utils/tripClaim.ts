import type { UserTripRecord } from '~/server/utils/authSession'
import { countTripStops } from '~/utils/myTrips'

/**
 * 認領行程時要放進帳號清單的摘要。站數與規劃器、我的行程用同一個算法
 * （countTripStops：每天的 placeIds，未填住宿佔位不算）。
 */
export function buildClaimRecord(
  id: string,
  editKey: string,
  plan: any,
  updatedAt: string = new Date().toISOString()
): UserTripRecord {
  const days = Array.isArray(plan?.days) ? plan.days : []
  const customPlaces = Array.isArray(plan?.customPlaces) ? plan.customPlaces : []
  return {
    id,
    editKey,
    title: String(plan?.title || '未命名行程').slice(0, 80),
    cityId: String(plan?.cityId || 'busan').slice(0, 32),
    daysCount: Math.max(1, days.length),
    stopsCount: Math.min(300, countTripStops(days, customPlaces)),
    startDate: typeof plan?.startDate === 'string' ? plan.startDate.slice(0, 16) : undefined,
    updatedAt,
  }
}
