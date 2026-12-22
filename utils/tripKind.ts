import type { PlannerState, PublicItinerary } from '~/types/travel'

/**
 * 當地路線（一日遊、Pass 路線）：不排航班和住宿。
 * 規劃器看 PlannerState.tripKind；公開攻略看作者選的 tripKind，
 * 或管理員標的 Pass 路線（Pass 路線一定是當地路線）。
 */
export function isLocalPlan(plan: Pick<PlannerState, 'tripKind'> | null | undefined): boolean {
  return plan?.tripKind === 'local'
}

export function isLocalItinerary(
  itinerary: Pick<PublicItinerary, 'tripKind' | 'routeKind'> | null | undefined
): boolean {
  return itinerary?.tripKind === 'local' || itinerary?.routeKind === 'pass'
}

/** 攻略列表「一日遊」：作者選了當地路線、而且只有 1 天 */
export function isDayTripItinerary(
  itinerary: Pick<PublicItinerary, 'tripKind' | 'routeKind' | 'daysCount'>
): boolean {
  return itinerary.tripKind === 'local' && itinerary.daysCount === 1
}
