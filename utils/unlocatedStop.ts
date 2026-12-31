import type { Place } from '~/types/travel'
import { calculateDistanceKm, UNLOCATED_SUMMARY_RE } from '~/utils/routeMath'

// 規則放在 routeMath（路程估算也要用），這裡轉出去給規劃器、出門手冊
export { UNLOCATED_SUMMARY_RE }

/**
 * 這站還沒有真的座標：簡介標記暫設，或跟前一站座標重疊（暫套前一站座標；
 * 跟估算層判斷「尚未定位」路段同一個 10 公尺門檻）。規劃器、出門手冊共用。
 */
export function isUnlocatedStopAt(places: Place[], idx: number): boolean {
  const place = places[idx]
  if (!place) return false
  if (UNLOCATED_SUMMARY_RE.test(place.summary || '')) return true
  const prev = idx > 0 ? places[idx - 1] : undefined
  if (!prev || prev.id === place.id) return false
  return calculateDistanceKm(prev.lat, prev.lng, place.lat, place.lng) < 0.01
}

/**
 * 這天第一個沒定位的站（佔位飯店暫用市中心是刻意的估算起點，不算）；沒有回傳 -1。
 * 從這站起，進站那段路程是 0 分，之後的時間都只是大概：規劃器、出門手冊都標「約」。
 */
export function firstUnlocatedStopIndex(places: Place[], isPlaceholder: (p: Place) => boolean): number {
  return places.findIndex((p, i) => !isPlaceholder(p) && isUnlocatedStopAt(places, i))
}
