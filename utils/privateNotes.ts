// 私人備註（費用、誰訂的、訂單編號…）：只給擁有者與共編者。
// 雲端存在行程紀錄的獨立欄位，讀取時有共編金鑰才放回 plan；
// 分享網址、公開頁、唯讀手冊、OG 圖一律拿不到。前後端共用這裡的整理規則。
import type { PlannerState, TripPrivateNotes, TripTodoItem } from '~/types/travel'
import { sanitizeHotelBookings } from '~/utils/hotelBooking'

export const PRIVATE_NOTE_MAX_CHARS = 4000
export const TODO_MAX_ITEMS = 100
export const TODO_MAX_CHARS = 120

/** 讀雲端行程時帶共編金鑰的標頭（有金鑰才拿得到私人備註） */
export const TRIP_EDIT_KEY_HEADER = 'x-trip-edit-key'

/** 讀雲端行程要帶的標頭：有金鑰才帶 */
export function tripReadHeaders(editKey?: string | null): Record<string, string> | undefined {
  return editKey ? { [TRIP_EDIT_KEY_HEADER]: editKey } : undefined
}

/**
 * 整理成可存的格式；不是物件回 undefined（＝這次沒送，雲端保留原本的）。
 * 備註和代辦都空回 {}，代表使用者清空了，要存成空的。
 */
export function sanitizePrivateNotes(raw: unknown): TripPrivateNotes | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>
  const out: TripPrivateNotes = {}
  if (typeof r.note === 'string') {
    const note = r.note.replace(/\r\n?/g, '\n').slice(0, PRIVATE_NOTE_MAX_CHARS)
    if (note.trim()) out.note = note
  }
  const todos = sanitizeTodos(r.todos)
  if (todos.length) out.todos = todos
  if (r.stopNotes && typeof r.stopNotes === 'object' && !Array.isArray(r.stopNotes)) {
    const stopNotes: Record<string, string> = {}
    for (const [k, v] of Object.entries(r.stopNotes as Record<string, unknown>).slice(0, 200)) {
      if (typeof v === 'string' && v.trim()) stopNotes[k.slice(0, 120)] = v.replace(/\r\n?/g, '\n').slice(0, 500)
    }
    if (Object.keys(stopNotes).length) out.stopNotes = stopNotes
  }
  const hotelBookings = sanitizeHotelBookings(r.hotelBookings)
  if (Object.keys(hotelBookings).length) out.hotelBookings = hotelBookings
  if ((out.note || out.todos || out.stopNotes || out.hotelBookings) && typeof r.updatedAt === 'string' && !Number.isNaN(Date.parse(r.updatedAt))) {
    out.updatedAt = new Date(r.updatedAt).toISOString()
  }
  return out
}

/** 代辦整理：去掉空白與重複 id，文字截到上限，最多 TODO_MAX_ITEMS 項 */
export function sanitizeTodos(raw: unknown): TripTodoItem[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: TripTodoItem[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const t = item as Record<string, unknown>
    const text = typeof t.text === 'string' ? t.text.replace(/\s+/g, ' ').trim().slice(0, TODO_MAX_CHARS) : ''
    if (!text) continue
    let id = typeof t.id === 'string' ? t.id.trim().slice(0, 40) : ''
    if (!id || seen.has(id)) id = newTodoId(seen)
    seen.add(id)
    out.push({ id, text, done: t.done === true })
    if (out.length >= TODO_MAX_ITEMS) break
  }
  return out
}

function newTodoId(taken?: Set<string>): string {
  for (;;) {
    const id = 'todo-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
    if (!taken?.has(id)) return id
  }
}

const normalizeTodoText = (text: string) => text.replace(/\s+/g, '').toLowerCase()

export type AddTodoResult =
  | { ok: true; todos: TripTodoItem[] }
  | { ok: false; reason: 'empty' | 'duplicate' | 'full'; todos: TripTodoItem[] }

/** 加一項：空白、已經有一樣的（忽略空白與大小寫）、滿了都不加，回傳原因讓畫面提示 */
export function addTodo(todos: TripTodoItem[], rawText: string): AddTodoResult {
  const text = rawText.replace(/\s+/g, ' ').trim().slice(0, TODO_MAX_CHARS)
  if (!text) return { ok: false, reason: 'empty', todos }
  if (todos.some((t) => normalizeTodoText(t.text) === normalizeTodoText(text))) return { ok: false, reason: 'duplicate', todos }
  if (todos.length >= TODO_MAX_ITEMS) return { ok: false, reason: 'full', todos }
  return { ok: true, todos: [...todos, { id: newTodoId(new Set(todos.map((t) => t.id))), text, done: false }] }
}

/** 套用範本：已經有的跳過，按幾次都不會重複；回傳實際加了幾項 */
export function applyTodoTemplate(todos: TripTodoItem[], items: string[]): { todos: TripTodoItem[]; added: number } {
  let next = todos
  let added = 0
  for (const text of items) {
    const r = addTodo(next, text)
    if (r.ok) { next = r.todos; added++ }
  }
  return { todos: next, added }
}

/** 出發前準備範本：通用項目，日本／韓國各多一項入境手續 */
export function prepTodoTemplate(country?: string | null): string[] {
  const items = [
    '確認護照效期（回國日還有 6 個月以上）',
    '訂好機票、住宿，確認訂單',
    '買旅遊保險',
    '準備網路（eSIM／漫遊／Wi-Fi 機）',
    '信用卡開通海外交易、準備少量當地現金',
    '交通票券與預約門票買好',
    '充電器、行動電源、轉接頭',
    '常備藥品',
  ]
  if (country === '日本') items.splice(1, 0, '填寫 Visit Japan Web（入境與海關）')
  if (country === '韓國') items.splice(1, 0, '確認入境規定（K-ETA、電子入境卡）')
  return items
}

/** 拿掉私人備註（要給沒有編輯權的人、放進分享網址、公開前都先過這個） */
export function withoutPrivateNotes<T extends Partial<PlannerState>>(plan: T): Omit<T, 'privateNotes'> {
  if (!plan || typeof plan !== 'object' || !('privateNotes' in plan)) return plan
  const { privateNotes: _private, ...rest } = plan
  return rest
}

/** 把行程拆成「大家都能看的 plan」和「私人備註」 */
export function splitPrivateNotes(plan: PlannerState): { plan: PlannerState; privateNotes: TripPrivateNotes | undefined } {
  return {
    plan: withoutPrivateNotes(plan) as PlannerState,
    privateNotes: sanitizePrivateNotes(plan.privateNotes),
  }
}

export function hasPrivateNote(notes?: TripPrivateNotes): boolean {
  return Boolean(
    notes?.note?.trim() ||
      notes?.todos?.length ||
      Object.keys(notes?.stopNotes || {}).length ||
      Object.keys(notes?.hotelBookings || {}).length,
  )
}
