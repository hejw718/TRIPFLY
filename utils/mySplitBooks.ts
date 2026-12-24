// 「我的帳本」與「我是誰」：登入後帳號記住開過的分帳本（換裝置也找得到）和自己是哪位成員。
// 沒登入也能認領，只記在這台裝置（localStorage）。
import type { SplitTransfer } from '~/utils/splitBill'

export interface MySplitBook {
  id: string
  editKey: string
  title: string
  /** 我在這本帳裡是哪位成員；沒認領為空 */
  memberId?: string
  updatedAt: string
}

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
