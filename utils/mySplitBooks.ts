// 「我的帳本」與「我是誰」：登入後帳號記住開過的分帳本（換裝置也找得到）和自己是哪位成員。
// 沒登入也能認領，只記在這台裝置（localStorage）。
import { latestOthersAddedAt } from '~/utils/splitSeen'
import { expenseDate, isSplitSettled, settleUp, splitTotalTwd, type SplitBook, type SplitTransfer } from '~/utils/splitBill'

export interface MySplitBook {
  id: string
  editKey: string
  title: string
  /** 我在這本帳裡是哪位成員；沒認領為空 */
  memberId?: string
  updatedAt: string
}

/** 我的帳本列表上每本的狀態（伺服器讀帳本算好；帳本過期或金鑰換了是 null） */
export interface MySplitBookSummary {
  totalTwd: number
  memberCount: number
  expenseCount: number
  /** 第一筆、最後一筆的日期 YYYY-MM-DD（沒有就空字串） */
  firstDate: string
  lastDate: string
  settled: boolean
  /** 我（有認領才有）要給、要收的合計 */
  myPayTwd: number
  myReceiveTwd: number
  /** 最新一筆別人記的帳的時間：跟這台裝置看過的比，判斷「有新帳」 */
  lastOthersAddedAt: string
}

export type MySplitBookWithSummary = MySplitBook & { summary?: MySplitBookSummary | null }

export const MY_SPLIT_BOOKS_LIMIT = 50
export const SPLIT_ME_STORAGE_PREFIX = 'tripfly_split_me_'

/**
 * 新增或更新一本：放到最前面、最多留 50 本。
 * memberId 為 undefined 表示「不動原本的認領」；空字串表示取消認領。
 */
export function upsertMySplitBook(
  list: MySplitBook[],
  input: { id: string; editKey: string; title: string; memberId?: string },
  now = new Date().toISOString(),
): MySplitBook[] {
  const prev = list.find((b) => b.id === input.id)
  const memberId = input.memberId === undefined ? prev?.memberId : input.memberId || undefined
  const next: MySplitBook = { id: input.id, editKey: input.editKey, title: input.title, updatedAt: now }
  if (memberId) next.memberId = memberId
  return [next, ...list.filter((b) => b.id !== input.id)].slice(0, MY_SPLIT_BOOKS_LIMIT)
}

/** 跟清單裡記的一樣就不用再寫一次（只是打開看看） */
export function isSameMySplitBook(prev: MySplitBook | undefined, input: { editKey: string; title: string; memberId?: string }): boolean {
  if (!prev) return false
  if (prev.editKey !== input.editKey || prev.title !== input.title) return false
  return input.memberId === undefined || (prev.memberId || '') === input.memberId
}

/** 我要給誰、誰要給我（從整本的還錢建議挑出跟我有關的） */
export function mySettlement(transfers: SplitTransfer[], meId: string): {
  pay: { name: string; amountTwd: number }[]
  receive: { name: string; amountTwd: number }[]
} {
  return {
    pay: transfers.filter((t) => t.from === meId).map((t) => ({ name: t.toName, amountTwd: t.amountTwd })),
    receive: transfers.filter((t) => t.to === meId).map((t) => ({ name: t.fromName, amountTwd: t.amountTwd })),
  }
}

export function splitBookSummary(book: SplitBook, memberId?: string): MySplitBookSummary {
  const transfers = settleUp(book)
  const dates = book.expenses.map(expenseDate).filter(Boolean).sort()
  const me = memberId && book.members.some((m) => m.id === memberId) ? memberId : ''
  const sum = (list: SplitTransfer[]) => list.reduce((n, t) => n + t.amountTwd, 0)
  return {
    totalTwd: splitTotalTwd(book),
    memberCount: book.members.length,
    expenseCount: book.expenses.length,
    firstDate: dates[0] || '',
    lastDate: dates[dates.length - 1] || '',
    settled: isSplitSettled(book),
    myPayTwd: me ? sum(transfers.filter((t) => t.from === me)) : 0,
    myReceiveTwd: me ? sum(transfers.filter((t) => t.to === me)) : 0,
    lastOthersAddedAt: latestOthersAddedAt(book, me),
  }
}
