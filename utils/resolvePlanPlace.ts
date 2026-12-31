import { getPlaceById } from '~/data/places'
import type { Place, PlannerState } from '~/types/travel'

/**
 * 依站點 id 找出行程裡的站：住宿（hotel / hotels）→ 自訂站 → 內建景點資料庫。
 * 住宿只存在 hotels 裡，只查自訂站和資料庫會漏掉住宿（例如抵達日第一站是住宿時讀不到）。
 */
export function resolvePlaceFromState(state: Pick<PlannerState, 'hotel' | 'hotels' | 'customPlaces'>, id: string): Place | undefined {
  if (state.hotel?.id === id) return state.hotel
  const stay = state.hotels?.find((h) => h.place.id === id)
  if (stay) return stay.place
  // 與規劃器一致：自訂站優先（同 id 時自訂資料才是使用者改過的版本）
  return state.customPlaces?.find((p) => p.id === id) || getPlaceById(id)
}
