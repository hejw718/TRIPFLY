// 載入行程（雲端／data 參數／本機存檔）時對舊資料做的修補，從 pages/planner/[id].vue 拆出。
import type { Place, PlannerState } from '~/types/travel'
import { getPlaceById } from '~/data/places'
import { buildPlaceholderHotel } from '~/data/sampleHotels'
import { clonePlaceIntoPlan } from '~/utils/stopBuilders'

// 舊行程自動帶入的範例飯店轉虛線佔位卡：座標不變，不再顯示真實飯店名
export function convertSampleHotelsToPlaceholder(plan: PlannerState) {
  const isSample = (id?: string) => !!id && id.startsWith('hotel-sample-')
  const placeholder = buildPlaceholderHotel(plan.cityId)
  if (!placeholder) return
  let touched = false
  for (const day of plan.days || []) {
    day.placeIds = day.placeIds.map((id) => {
      if (isSample(id)) { touched = true; return placeholder.id }
      return id
    })
  }
  if (isSample(plan.hotel?.id)) { plan.hotel = placeholder; touched = true }
  if (plan.hotels?.some((h) => isSample(h.place.id))) {
    plan.hotels = plan.hotels.filter((h) => !isSample(h.place.id))
    touched = true
  }
  if (touched && plan.customPlaces) {
    plan.customPlaces = plan.customPlaces.filter((cp) => !isSample(cp.id))
    if (!plan.customPlaces.some((cp) => cp.id === placeholder.id)) plan.customPlaces.push(placeholder)
  }
}

// 載入舊行程時自動去重：同一個地點 ID 出現第二次（含以上）就複製成獨立自訂地點，避免舊資料繼續互相覆蓋
export function deduplicateSharedPlaceIds(plan: PlannerState): boolean {
  if (!plan || !Array.isArray(plan.days)) return false
  const seenIds = new Set<string>()
  let mutated = false

  const lookupInPlan = (id: string): Place | undefined => {
    if (plan.hotel && plan.hotel.id === id) return plan.hotel
    const matchedStay = plan.hotels?.find((h) => h.place.id === id)
    if (matchedStay) return matchedStay.place
    return plan.customPlaces?.find((p) => p.id === id) || getPlaceById(id)
  }

  for (const day of plan.days) {
    if (!Array.isArray(day.placeIds)) continue
    for (let i = 0; i < day.placeIds.length; i++) {
      const pid = day.placeIds[i]
      if (!pid) continue
      if (seenIds.has(pid)) {
        const src = lookupInPlan(pid)
        if (src) {
          const cloned = clonePlaceIntoPlan(src, plan)
          day.placeIds[i] = cloned.id
          seenIds.add(cloned.id)
          mutated = true
          // 住宿佔位／機場每天同 id，克隆換 id 後「已確認順序」簽名要跟著換，
          // 不然初次生成排好的天會因為簽名對不上又跳建議順序橫幅
          if (Array.isArray(plan.dismissedRouteDays)) {
            const prefix = `d${day.dayNumber}:`
            plan.dismissedRouteDays = plan.dismissedRouteDays.map((sig) =>
              sig.startsWith(prefix)
                ? prefix +
                  sig
                    .slice(prefix.length)
                    .split('>')
                    .map((id) => (id === pid ? cloned.id : id))
                    .join('>')
                : sig,
            )
          }
        }
      } else {
        seenIds.add(pid)
      }
    }
  }
  return mutated
}

/** 載入的行程一律先去重、再把範例飯店換成佔位卡（順序與原頁面相同） */
export function normalizeLoadedPlan(plan: PlannerState) {
  deduplicateSharedPlaceIds(plan)
  convertSampleHotelsToPlaceholder(plan)
}
