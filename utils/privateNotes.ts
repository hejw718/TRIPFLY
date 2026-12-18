// 私人備註（費用、誰訂的、訂單編號…）：只給擁有者與共編者。
// 雲端存在行程紀錄的獨立欄位，讀取時有共編金鑰才放回 plan；
// 分享網址、公開頁、唯讀手冊、OG 圖一律拿不到。前後端共用這裡的整理規則。
import type { PlannerState, TripPrivateNotes } from '~/types/travel'

export const PRIVATE_NOTE_MAX_CHARS = 4000

/** 讀雲端行程時帶共編金鑰的標頭（有金鑰才拿得到私人備註） */
export const TRIP_EDIT_KEY_HEADER = 'x-trip-edit-key'

/** 讀雲端行程要帶的標頭：有金鑰才帶 */
export function tripReadHeaders(editKey?: string | null): Record<string, string> | undefined {
  return editKey ? { [TRIP_EDIT_KEY_HEADER]: editKey } : undefined
}

/**
 * 整理成可存的格式；不是物件回 undefined（＝這次沒送，雲端保留原本的）。
 * 空白備註回 {}，代表使用者清空了，要存成空的。
 */
export function sanitizePrivateNotes(raw: unknown): TripPrivateNotes | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>
  const out: TripPrivateNotes = {}
  if (typeof r.note === 'string') {
    const note = r.note.replace(/\r\n?/g, '\n').slice(0, PRIVATE_NOTE_MAX_CHARS)
    if (note.trim()) out.note = note
  }
  if (out.note && typeof r.updatedAt === 'string' && !Number.isNaN(Date.parse(r.updatedAt))) {
    out.updatedAt = new Date(r.updatedAt).toISOString()
  }
  return out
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
  return Boolean(notes?.note?.trim())
}
