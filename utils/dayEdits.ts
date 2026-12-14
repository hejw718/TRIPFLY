import type { PlannerState } from '~/types/travel'

type PlannerDay = PlannerState['days'][number]

/**
 * 站點重排／換站／刪站時，把「以站點索引為鍵」的逐站資料搬到新位置。
 *
 * newOrderOldIndices[新位置] = 舊位置；-1 代表這一格是新放進來的站（不帶任何舊資料）。
 * - 逐站資料（自訂名稱、備註、停留、指定時間、餐別、票券）跟著站走；換掉／刪掉的站資料丟棄。
 * - 交通段資料（段覆寫、段套票）以「段」為鍵：只有新順序中仍相鄰且同向的舊段才保留，
 *   刪站合併掉的段、重排後不再相鄰的段直接丟棄，不套到新鄰居身上。
 *
 * 會直接修改 day。鎖定站與手動延誤存在規劃器狀態裡，由呼叫端另外處理（見 remapIndexList）。
 */
export function remapDayRecords(day: PlannerDay, newOrderOldIndices: number[]): void {
  const remap = <T>(rec?: Record<number, T>): Record<number, T> | undefined => {
    if (!rec) return undefined
    const next: Record<number, T> = {}
    newOrderOldIndices.forEach((oldIdx, newIdx) => {
      if (oldIdx >= 0 && rec[oldIdx] !== undefined) next[newIdx] = rec[oldIdx]
    })
    return Object.keys(next).length > 0 ? next : undefined
  }
  day.stopNameOverrides = remap(day.stopNameOverrides)
  day.stopNotes = remap(day.stopNotes)
  day.stayOverrides = remap(day.stayOverrides)
  day.stopStartOverrides = remap(day.stopStartOverrides)
  day.stopMealOverrides = remap(day.stopMealOverrides)
  day.tickets = remap(day.tickets)

  const remapSegments = <T>(rec?: Record<number, T>): Record<number, T> | undefined => {
    if (!rec) return undefined
    const next: Record<number, T> = {}
    for (let i = 0; i + 1 < newOrderOldIndices.length; i++) {
      const a = newOrderOldIndices[i]
      const b = newOrderOldIndices[i + 1]
      if (a >= 0 && b === a + 1 && rec[a] !== undefined) next[i] = rec[a]
    }
    return Object.keys(next).length > 0 ? next : undefined
  }
  day.segmentOverrides = remapSegments(day.segmentOverrides)
  day.segmentPasses = remapSegments(day.segmentPasses)
}

/** 舊位置 → 新位置對照；換掉／刪掉的站不在表內 */
export function oldToNewIndexMap(newOrderOldIndices: number[]): Map<number, number> {
  const map = new Map<number, number>()
  newOrderOldIndices.forEach((oldIdx, newIdx) => {
    if (oldIdx >= 0) map.set(oldIdx, newIdx)
  })
  return map
}

/**
 * 依新的 id 順序重排 slot：同一個 id 出現多次（例如起終點同一間飯店）時依序對應，
 * 不會把兩筆搞混；對不上的 id 就放棄重排、維持原順序。
 */
export function reorderSlotsByIds<T extends { id: string }>(slots: T[], orderedIds: string[]): T[] {
  const remaining = [...slots]
  const result: T[] = []
  for (const id of orderedIds) {
    const at = remaining.findIndex((slot) => slot.id === id)
    if (at < 0) return slots
    result.push(remaining.splice(at, 1)[0])
  }
  return remaining.length === 0 ? result : slots
}
