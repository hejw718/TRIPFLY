import type { CityDecisionConfig, CityDecisionStayArea } from '~/data/cityDecision'
import { getPlaceById } from '~/data/places'
import type { CityGuide, Place, TransportOption } from '~/types/travel'

/** 設定裡推薦的路線在 guides.ts 找得到才算數，找不到回 null（畫面誠實不顯示假推薦） */
export function decisionRecommendedRoute(
  guide: CityGuide,
  area: CityDecisionStayArea,
): TransportOption | null {
  return guide.airportRoutes.find((route) => route.name === area.recommendedRouteName) || null
}

export function decisionAlternativeRoutes(
  guide: CityGuide,
  area: CityDecisionStayArea,
): TransportOption[] {
  return guide.airportRoutes.filter((route) => route.name !== area.recommendedRouteName)
}

/**
 * 選的住宿區 → 排進行程的暫定住宿佔位卡。
 * 名稱照全站慣例「住宿（暫以 XX 站出發）」，座標供順路計算，不冒充真實飯店。
 */
export function decisionHotelPlaceholder(
  config: CityDecisionConfig,
  guide: CityGuide,
  area: CityDecisionStayArea,
): Place {
  return {
    id: `hotel-placeholder-${config.cityId}-${area.id}`,
    name: `住宿（暫以${area.lodgingHub.name}出發）`,
    nearestStation: area.lodgingHub.nearestStation,
    cityId: config.cityId,
    cityName: guide.cityName,
    country: guide.country,
    category: '住宿區域',
    lat: area.lodgingHub.lat,
    lng: area.lodgingHub.lng,
    stayMinutes: 45,
    openHours: 'Check-in 15:00 / Check-out 11:00',
    summary: `暫定住${area.label}一帶，訂好飯店再換成真的。`,
    estimatedCostTwd: 0,
    tags: [],
  }
}

/** STEP 2 勾的景點 → 建立流程的必去口袋（查不到的 id 直接略過，不帶假站） */
export function decisionWishlist(placeIds: string[]): Array<{ place: Place; isCustom: boolean }> {
  return placeIds
    .map((id) => getPlaceById(id))
    .filter((place): place is Place => Boolean(place))
    .map((place) => ({ place, isCustom: false }))
}
