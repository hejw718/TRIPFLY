import { getPlaceById } from '~/data/places'
import { isPlaceholderHotelId, isPlaceholderHotelPlace } from '~/data/sampleHotels'
import type { Place, PlannerState } from '~/types/travel'
import { isAirportPlace, isHotelPlace } from '~/utils/routeMath'
import { removeDayStopsWhere } from '~/utils/routeDayInsert'

/** 當地路線不需要的站：機場、住宿（含暫定住宿佔位） */
export function isFlightOrStayStop(place: Place | undefined, placeId: string): boolean {
  if (isPlaceholderHotelId(placeId)) return true
  if (!place) return false
  return isAirportPlace(place) || isHotelPlace(place) || isPlaceholderHotelPlace(place)
}

/** 切成當地路線時會被清掉的東西，確認框用 */
export function localPlanRemovals(plan: PlannerState): { flight: boolean; hotels: number; stops: number } {
  const resolve = (id: string) => plan.customPlaces?.find((p) => p.id === id) || getPlaceById(id)
  const stops = plan.days.reduce(
    (n, d) => n + d.placeIds.filter((id) => isFlightOrStayStop(resolve(id), id)).length,
    0
  )
  const hotels = (plan.hotels || []).filter((h) => !isPlaceholderHotelId(h.place.id)).length + (plan.hotel && !plan.hotels?.length && !isPlaceholderHotelId(plan.hotel.id) ? 1 : 0)
  return { flight: Boolean(plan.flight), hotels, stops }
}

/** 切成當地路線：清掉航班、住宿，刪掉機場與住宿站（逐站設定跟著站走） */
export function toLocalPlan(plan: PlannerState): PlannerState {
  const resolve = (id: string) => plan.customPlaces?.find((p) => p.id === id) || getPlaceById(id)
  const next: PlannerState = {
    ...plan,
    tripKind: 'local',
    flight: undefined,
    hotel: undefined,
    hotelNote: undefined,
    hotels: [],
    days: plan.days.map((d) => removeDayStopsWhere(d, (id) => isFlightOrStayStop(resolve(id), id)))
  }
  return next
}
