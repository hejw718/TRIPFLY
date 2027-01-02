import type { PlaceTicketInfo, PlannerState } from '~/types/travel'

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

/**
 * 固定站（機場、住宿）的身分：同一間住宿每天的站 id 可能不同（載入時會複製成各自的站），
 * 所以用呼叫端給的 key（例如名稱＋座標）比對；不是固定站回傳 null。
 */
export type BaseKey = (id: string) => string | null

/**
 * 一天頭尾的固定站（機場、住宿）各有幾站；中間才是可以整段搬走的行程內容。
 * 只有一站固定站時算在開頭（一般天的骨架就是「住宿 → 景點…」）。
 */
export function dayBaseSpan(placeIds: string[], baseKey: BaseKey): { lead: number; trail: number } {
  const isBase = (id: string) => baseKey(id) !== null
  let lead = 0
  while (lead < placeIds.length && isBase(placeIds[lead])) lead++
  let trail = 0
  while (trail < placeIds.length - lead && isBase(placeIds[placeIds.length - 1 - trail])) trail++
  return { lead, trail }
}

/** 早上從哪出發、晚上睡哪（沒有收尾住宿＝睡出發那間）；當地路線沒有固定站就是空字串 */
function dayLodging(placeIds: string[], baseKey: BaseKey) {
  const { lead, trail } = dayBaseSpan(placeIds, baseKey)
  const leadKeys = placeIds.slice(0, lead).map((id) => baseKey(id)!)
  const night = trail ? baseKey(placeIds[placeIds.length - 1])! : leadKeys[leadKeys.length - 1] || ''
  return { leadKey: leadKeys.join('>'), night, lead, trail }
}

/**
 * 兩天能不能整天對調：早上出發的固定站一樣、晚上住同一間，而且至少一天有行程內容。
 * 抵達日、回程日、換住宿日的頭尾跟一般天不同，自然不會被選進來；住不同區的天也不行（換過去會跨區通勤）。
 */
export function canSwapDayContents(a: PlannerDay, b: PlannerDay, baseKey: BaseKey): boolean {
  if (a === b) return false
  const la = dayLodging(a.placeIds, baseKey)
  const lb = dayLodging(b.placeIds, baseKey)
  if (la.leadKey !== lb.leadKey || la.night !== lb.night) return false
  return a.placeIds.length - la.lead - la.trail + (b.placeIds.length - lb.lead - lb.trail) > 0
}

/**
 * 整天對調時，這天的行程內容（不含頭尾固定站）有沒有已購票或預約時段：日期跟著變，要提醒改預約。
 * 指定開始時間不算：自動排行程本來就會幫夜景、樂園等站定時間，算進來每次都會提醒、變成雜訊。
 */
export function dayContentHasBookings(day: PlannerDay, baseKey: BaseKey): boolean {
  const { lead, trail } = dayBaseSpan(day.placeIds, baseKey)
  const end = day.placeIds.length - trail
  for (let i = lead; i < end; i++) {
    const t = day.tickets?.[i]
    if (t && (t.purchased || t.entryTime)) return true
  }
  return false
}

type StopSource = { fromA: boolean; idx: number }

/**
 * 整天對調：兩天的頭尾固定站留在原位，中間的行程內容整段交換。
 * 跟著內容走的：逐站資料（名稱、備註、停留、指定時間、餐別、票券）、內容之間的交通段、
 * 當天標題、出發時間、三餐、集合、交通套票、這天的移動方式。
 * 固定站與內容交界的交通段（例如住宿 → 第一站）換了鄰居，丟掉讓它重算。
 * 會直接修改 a、b；回傳兩天各自每一格的來源，讓呼叫端搬鎖定。不能換時回傳 null。
 */
export function swapDayContents(
  a: PlannerDay,
  b: PlannerDay,
  baseKey: BaseKey
): { aSources: StopSource[]; bSources: StopSource[] } | null {
  if (!canSwapDayContents(a, b, baseKey)) return null
  const sa = dayBaseSpan(a.placeIds, baseKey)
  const sb = dayBaseSpan(b.placeIds, baseKey)
  const range = (fromA: boolean, start: number, end: number): StopSource[] =>
    Array.from({ length: Math.max(0, end - start) }, (_, k) => ({ fromA, idx: start + k }))
  const aLen = a.placeIds.length
  const bLen = b.placeIds.length
  const aSources = [...range(true, 0, sa.lead), ...range(false, sb.lead, bLen - sb.trail), ...range(true, aLen - sa.trail, aLen)]
  const bSources = [...range(false, 0, sb.lead), ...range(true, sa.lead, aLen - sa.trail), ...range(false, bLen - sb.trail, bLen)]
  const oldA = JSON.parse(JSON.stringify(a)) as PlannerDay
  const oldB = JSON.parse(JSON.stringify(b)) as PlannerDay

  const build = (target: PlannerDay, sources: StopSource[]) => {
    const src = (s: StopSource) => (s.fromA ? oldA : oldB)
    const pick = <T>(key: 'stopNameOverrides' | 'stopNotes' | 'stayOverrides' | 'stopStartOverrides' | 'stopMealOverrides' | 'tickets') => {
      const next: Record<number, T> = {}
      sources.forEach((s, i) => {
        const v = (src(s)[key] as Record<number, T> | undefined)?.[s.idx]
        if (v !== undefined) next[i] = v
      })
      return Object.keys(next).length > 0 ? next : undefined
    }
    const pickSegments = <T>(key: 'segmentOverrides' | 'segmentPasses') => {
      const next: Record<number, T> = {}
      for (let i = 0; i + 1 < sources.length; i++) {
        const x = sources[i]
        const y = sources[i + 1]
        if (x.fromA !== y.fromA || y.idx !== x.idx + 1) continue
        const v = (src(x)[key] as Record<number, T> | undefined)?.[x.idx]
        if (v !== undefined) next[i] = v
      }
      return Object.keys(next).length > 0 ? next : undefined
    }
    target.placeIds = sources.map((s) => src(s).placeIds[s.idx])
    target.stopNameOverrides = pick('stopNameOverrides')
    target.stopNotes = pick('stopNotes')
    target.stayOverrides = pick('stayOverrides')
    target.stopStartOverrides = pick('stopStartOverrides')
    target.stopMealOverrides = pick('stopMealOverrides')
    target.tickets = pick<PlaceTicketInfo>('tickets')
    markMovedBookings(target, sources, (s) => src(s).dayNumber)
    target.segmentOverrides = pickSegments('segmentOverrides')
    target.segmentPasses = pickSegments('segmentPasses')
  }
  build(a, aSources)
  build(b, bSources)
  // 跟著內容走的整天設定（dayNumber 留在原位）
  for (const key of ['title', 'startTime', 'passIds', 'meals', 'meetup', 'transportMode'] as const) {
    ;(a as unknown as Record<string, unknown>)[key] = oldB[key]
    ;(b as unknown as Record<string, unknown>)[key] = oldA[key]
  }
  // 預設標題「第 N 天…」的天數跟著位置改，不然第 2 天會寫「第 3 天」
  a.title = renumberDayTitle(a.title, a.dayNumber)
  b.title = renumberDayTitle(b.title, b.dayNumber)
  return { aSources, bSources }
}

/**
 * 已購票／有預約時段的站換到別天：記下原本是第幾天，規劃器在那站提醒「記得改預約日期」，
 * 使用者按「已改好」才清掉。連換兩次記最早那天；換回原本那天就不用提醒。
 */
function markMovedBookings(target: PlannerDay, sources: StopSource[], dayOf: (s: StopSource) => number) {
  if (!target.tickets) return
  sources.forEach((s, i) => {
    const t = target.tickets?.[i]
    if (!t || !(t.purchased || t.entryTime)) return
    const from = dayOf(s)
    if (from === target.dayNumber) return
    const original = t.movedFromDay ?? from
    if (original === target.dayNumber) delete t.movedFromDay
    else t.movedFromDay = original
  })
}

const DEFAULT_TITLE_RE = /^第\s*\d+\s*天/

function renumberDayTitle(title: string, dayNumber: number): string {
  return typeof title === 'string' ? title.replace(DEFAULT_TITLE_RE, `第 ${dayNumber} 天`) : title
}

/** 對調後把兩天的鎖定站 index 換到新位置（純函式） */
export function swapLockedIndices(
  aLocked: number[],
  bLocked: number[],
  sources: { aSources: StopSource[]; bSources: StopSource[] }
): { a: number[]; b: number[] } {
  const map = (list: StopSource[]) =>
    list.flatMap((s, i) => ((s.fromA ? aLocked : bLocked).includes(s.idx) ? [i] : []))
  return { a: map(sources.aSources), b: map(sources.bSources) }
}

/**
 * 「已確認就照這樣排」的順路簽名（d天數:站序）：對調後內容換到另一天，
 * 原本確認過的那天要換成新天數＋新站序，不然對調完又跳順路建議。
 */
export function swapDismissedRouteSigs(
  list: string[] | undefined,
  before: { a: string; b: string },
  after: { a: string; b: string }
): string[] | undefined {
  if (!list?.length) return list
  const hadA = list.includes(before.a)
  const hadB = list.includes(before.b)
  if (!hadA && !hadB) return list
  const rest = list.filter((s) => s !== before.a && s !== before.b)
  return [...rest, ...(hadB ? [after.a] : []), ...(hadA ? [after.b] : [])]
}

/**
 * 填入一間飯店時，哪幾天的佔位卡該換成它。
 *
 * 原本是「套用全部天數」就換掉每一天的佔位卡，不看入住範圍。
 * 多間飯店時第一間會吃光所有佔位卡，第二間進來已經沒得換——
 * 實際症狀是「只上傳頭尾飯店，中間那幾天也變成頭尾的飯店」，
 * 即使訂房截圖上的日期是對的、state.hotels 也記對了。
 *
 * 入住區間用閉區間：退房當天早上人還在飯店，那天的時間軸也要有它。
 * 截圖沒寫日期時呼叫端會給 checkIn=1、checkOut=天數，等於整趟，行為跟以前一樣。
 */
export function hotelDayNumbers(
  dayNumbers: number[],
  checkInDay: number,
  checkOutDay: number,
): number[] {
  return dayNumbers.filter((d) => d >= checkInDay && d <= checkOutDay)
}

/**
 * 替換單一天的住宿佔位卡時，依入住／退房交接決定要換哪幾個位置：
 * - 退房當天（dayNumber === checkOutDay）：只換開頭（早上從這間退房出發），不蓋掉晚上要住的下一間。
 * - 非第 1 天的入住當天（dayNumber === checkInDay && dayNumber > 1）：只換後面（晚上入住這間），
 *   不蓋掉早上從前一間出發的佔位卡。
 * - 中間完整住的幾天與第 1 天入住：頭尾佔位卡都屬於這間，全部替換。
 */
export function replaceHotelPlaceholdersOnDay(
  placeIds: string[],
  dayNumber: number,
  checkInDay: number,
  checkOutDay: number,
  isPlaceholder: (id: string) => boolean,
  hotelId: string,
): string[] {
  if (dayNumber < checkInDay || dayNumber > checkOutDay) return placeIds
  const onlyMorning = dayNumber === checkOutDay
  const onlyEvening = dayNumber === checkInDay && dayNumber > 1
  return placeIds.map((id, idx) => {
    if (!isPlaceholder(id)) return id
    if (onlyMorning && idx !== 0) return id
    if (onlyEvening && idx === 0) return id
    return hotelId
  })
}
