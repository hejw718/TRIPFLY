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

/**
 * 由重排前後的 id 順序算出 newOrderOldIndices（給 remapDayRecords 用）。
 * 同一個 id 出現多次時依序對應；兩邊站點組成不同（不是單純換順序）就回傳 null。
 */
export function orderFromIds(oldIds: string[], newIds: string[]): number[] | null {
  if (oldIds.length !== newIds.length) return null
  const used = new Set<number>()
  const order: number[] = []
  for (const id of newIds) {
    const at = oldIds.findIndex((oldId, i) => oldId === id && !used.has(i))
    if (at < 0) return null
    used.add(at)
    order.push(at)
  }
  return order
}

/** 反轉一個純換順序的 newOrderOldIndices，用來還原重排；含新站（-1）或不是完整排列就回傳 null */
export function invertOrder(newOrderOldIndices: number[]): number[] | null {
  const n = newOrderOldIndices.length
  const inverse = new Array<number>(n).fill(-1)
  for (let newIdx = 0; newIdx < n; newIdx++) {
    const oldIdx = newOrderOldIndices[newIdx]
    if (oldIdx < 0 || oldIdx >= n || inverse[oldIdx] !== -1) return null
    inverse[oldIdx] = newIdx
  }
  return inverse
}

/** 在 insertAt 插入一個新站時的 newOrderOldIndices */
export function insertOrder(oldLen: number, insertAt: number): number[] {
  const at = Math.max(0, Math.min(insertAt, oldLen))
  const order = Array.from({ length: oldLen }, (_, i) => i)
  order.splice(at, 0, -1)
  return order
}

/** 刪掉 idx 這一站時的 newOrderOldIndices */
export function removeOrder(oldLen: number, idx: number): number[] {
  return Array.from({ length: oldLen }, (_, i) => i).filter((i) => i !== idx)
}

/**
 * 把 from 的第 idx 站移到 to 的 insertAt。兩天的逐站資料都重新對位；
 * 跟著站走的是名稱、備註、停留、票券。指定開始時間與餐別是依原本那天的時間排的，不帶過去。
 * 回傳兩天各自的 newOrderOldIndices，讓呼叫端同步鎖定與延誤。
 */
export function moveStopBetweenDays(
  from: PlannerDay,
  idx: number,
  to: PlannerDay,
  insertAt: number
): { fromOrder: number[]; toOrder: number[]; insertedAt: number } | null {
  if (from === to || idx < 0 || idx >= from.placeIds.length) return null
  const carried = {
    name: from.stopNameOverrides?.[idx],
    note: from.stopNotes?.[idx],
    stay: from.stayOverrides?.[idx],
    ticket: from.tickets?.[idx]
  }
  const fromLen = from.placeIds.length
  const [placeId] = from.placeIds.splice(idx, 1)
  const fromOrder = removeOrder(fromLen, idx)
  remapDayRecords(from, fromOrder)

  const toLen = to.placeIds.length
  const at = Math.max(0, Math.min(insertAt, toLen))
  to.placeIds.splice(at, 0, placeId)
  const toOrder = insertOrder(toLen, at)
  remapDayRecords(to, toOrder)
  if (carried.name !== undefined) to.stopNameOverrides = { ...to.stopNameOverrides, [at]: carried.name }
  if (carried.note !== undefined) to.stopNotes = { ...to.stopNotes, [at]: carried.note }
  if (carried.stay !== undefined) to.stayOverrides = { ...to.stayOverrides, [at]: carried.stay }
  if (carried.ticket !== undefined) to.tickets = { ...to.tickets, [at]: carried.ticket }
  return { fromOrder, toOrder, insertedAt: at }
}
