import type { Place } from '~/types/travel'
import { calculateDistanceKm } from '~/utils/routeMath'

/** 簡介裡標記「還沒定位」的寫法（匯入、手動新增的站） */
export const UNLOCATED_SUMMARY_RE = /座標暫設|尚未定位|還沒定位/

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
