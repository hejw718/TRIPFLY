import type { PlannerState } from '~/types/travel'
import { notifyMyTripsChanged } from '~/utils/myTrips'

const PLANNER_PREFIX = 'tripfly_planner_v2_'
const COPIED_MAP_PREFIX = 'sw_share_copy_cloned_'

export interface CloneShareCopyResult {
  tripId: string
  reused: boolean
  plan: PlannerState
}

/**
 * 將限時分享快照複製成使用者自己的獨立行程副本並存入 localStorage：
 * - 同一個 shareId 在本機已複製過且副本仍在時，直接回傳同一份 tripId，重複點擊不產生兩份
 * - 深拷貝並換新 id，確保編輯完全不影響原稿
 */
export function cloneShareCopyToStorage(
  shareId: string,
  snapshotPlan: PlannerState,
  storage?: Pick<Storage, 'getItem' | 'setItem'>
): CloneShareCopyResult {
  const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  const mapKey = `${COPIED_MAP_PREFIX}${shareId}`

  if (store) {
    const existingId = store.getItem(mapKey)
    if (existingId) {
      const existingRaw = store.getItem(`${PLANNER_PREFIX}${existingId}`)
      if (existingRaw) {
        try {
          const parsed = JSON.parse(existingRaw) as PlannerState
          return { tripId: existingId, reused: true, plan: parsed }
        } catch {}
      }
    }
  }

  const tripId = `copy-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  const cloned = JSON.parse(JSON.stringify(snapshotPlan)) as PlannerState
  cloned.id = tripId
  cloned.updatedAt = new Date().toISOString()

  if (store) {
    try {
      store.setItem(`${PLANNER_PREFIX}${tripId}`, JSON.stringify(cloned))
      store.setItem(mapKey, tripId)
    } catch {}
  }
  if (typeof window !== 'undefined') {
    notifyMyTripsChanged()
  }
  return { tripId, reused: false, plan: cloned }
}
