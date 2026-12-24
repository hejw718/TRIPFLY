// 記帳通知：這台裝置記得每本帳上次看過哪些帳目，再打開時提醒「阿花新增了 2 筆」。
// 只提醒別人新增的（自己記的不算）；改帳、刪帳不提醒。純計算，存取 localStorage 在 SplitBillPanel。
import type { SplitBook, SplitExpense } from '~/utils/splitBill'

export const SPLIT_SEEN_PREFIX = 'tripfly_split_seen_'

export interface SplitSeen {
  /** 看過的帳目 id */
  ids: string[]
  /** 看過的最新一筆記帳時間（我的帳本列表用來判斷「有新帳」） */
  at: string
}

/** 最新一筆「別人」記的帳是什麼時候（沒有回空字串）；meId 空＝不分誰 */
export function latestOthersAddedAt(book: Pick<SplitBook, 'expenses'>, meId = ''): string {
  return book.expenses.reduce((max, e) => (e.addedBy && e.addedBy === meId ? max : e.createdAt > max ? e.createdAt : max), '')
}

/** 現在的帳都算看過了 */
export function markSplitSeen(book: Pick<SplitBook, 'expenses'>): SplitSeen {
  return { ids: book.expenses.map((e) => e.id), at: book.expenses.reduce((max, e) => (e.createdAt > max ? e.createdAt : max), '') }
}

/** 上次之後別人新增的帳；第一次打開（沒紀錄）不提醒 */
export function unseenExpenses(book: Pick<SplitBook, 'expenses'>, seen: SplitSeen | null, meId = ''): SplitExpense[] {
  if (!seen) return []
  const ids = new Set(seen.ids)
  return book.expenses.filter((e) => !ids.has(e.id) && !(meId && e.addedBy === meId))
}

/** 「阿花新增了 2 筆、小明新增了 1 筆」；不知道誰記的算「有人」 */
export function unseenNotice(book: Pick<SplitBook, 'members'>, list: Pick<SplitExpense, 'addedBy'>[]): string {
  const counts = new Map<string, number>()
  for (const e of list) {
    const name = book.members.find((m) => m.id === e.addedBy)?.name || '有人'
    counts.set(name, (counts.get(name) || 0) + 1)
  }
  return [...counts].map(([name, n]) => `${name}新增了 ${n} 筆`).join('、')
}

export function parseSplitSeen(raw: string | null): SplitSeen | null {
  try {
    const v = JSON.parse(raw || 'null') as Partial<SplitSeen> | null
    return v && Array.isArray(v.ids) ? { ids: v.ids.filter((x): x is string => typeof x === 'string'), at: typeof v.at === 'string' ? v.at : '' } : null
  } catch {
    return null
  }
}
