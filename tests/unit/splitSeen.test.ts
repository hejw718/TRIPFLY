import { describe, expect, it } from 'vitest'
import { applySplitAction, newSplitBookWithMembers, type SplitBook } from '~/utils/splitBill'
import { splitBookSummary } from '~/utils/mySplitBooks'
import { latestOthersAddedAt, markSplitSeen, parseSplitSeen, unseenExpenses, unseenNotice } from '~/utils/splitSeen'

function apply(book: SplitBook, action: Record<string, unknown>): SplitBook {
  const r = applySplitAction(book, action)
  if (!r.ok) throw new Error(r.message)
  return r.book
}
function trip() {
  const book = newSplitBookWithMembers({ title: 't', members: ['小明', '阿花', '大雄'] })
  const id = (n: string) => book.members.find((m) => m.name === n)!.id
  const add = (b: SplitBook, by: string | undefined, title: string) =>
    apply(b, { action: 'addExpense', title, amount: 100, currency: 'TWD', paidBy: id('小明'), among: [id('小明'), id('阿花')], addedBy: by && id(by) })
  return { book, id, add }
}

describe('記帳人', () => {
  it('新增時記下是誰記的；改帳不換人；不存在的人不記', () => {
    const { book, id, add } = trip()
    let b = add(book, '阿花', '炸雞')
    expect(b.expenses[0].addedBy).toBe(id('阿花'))
    b = apply(b, { action: 'updateExpense', expenseId: b.expenses[0].id, amount: 200, currency: 'TWD', paidBy: id('小明'), among: [id('小明')], addedBy: id('大雄') })
    expect(b.expenses[0].addedBy).toBe(id('阿花'))
    expect(apply(book, { action: 'addExpense', amount: 1, currency: 'TWD', paidBy: id('小明'), among: [id('小明')], addedBy: 'm-ghost' }).expenses[0].addedBy).toBeUndefined()
  })
})

describe('記帳通知', () => {
  it('上次之後別人新增的才提醒；自己記的、第一次打開都不提醒', () => {
    const { book, id, add } = trip()
    let b = add(book, '小明', '早餐')
    const seen = markSplitSeen(b)
    expect(unseenExpenses(b, null, id('大雄'))).toEqual([])
    b = add(b, '阿花', '炸雞')
    b = add(b, '阿花', '啤酒')
    b = add(b, '大雄', '咖啡')
    b = add(b, undefined, '計程車')
    const fresh = unseenExpenses(b, seen, id('大雄'))
    expect(fresh.map((e) => e.title)).toEqual(['炸雞', '啤酒', '計程車'])
    expect(unseenNotice(b, fresh)).toBe('阿花新增了 2 筆、有人新增了 1 筆')
    expect(unseenExpenses(b, markSplitSeen(b), id('大雄'))).toEqual([])
  })

  it('我的帳本「有新帳」：只看別人記的最新時間', () => {
    const { book, id } = trip()
    const b: SplitBook = { ...book, expenses: [
      { id: 'e-aaaa1', title: '', amount: 1, currency: 'TWD', paidBy: id('小明'), among: [id('小明')], addedBy: id('阿花'), createdAt: '2026-12-20T00:00:00.000Z' },
      { id: 'e-aaaa2', title: '', amount: 1, currency: 'TWD', paidBy: id('小明'), among: [id('小明')], addedBy: id('大雄'), createdAt: '2026-12-22T00:00:00.000Z' },
    ] }
    expect(latestOthersAddedAt(b, id('大雄'))).toBe('2026-12-20T00:00:00.000Z')
    expect(latestOthersAddedAt(b)).toBe('2026-12-22T00:00:00.000Z')
    expect(splitBookSummary(b, id('大雄')).lastOthersAddedAt).toBe('2026-12-20T00:00:00.000Z')
  })

  it('讀 localStorage 的紀錄：壞資料當沒有', () => {
    expect(parseSplitSeen(null)).toBeNull()
    expect(parseSplitSeen('{bad')).toBeNull()
    expect(parseSplitSeen('{"ids":["e-1",3],"at":"x"}')).toEqual({ ids: ['e-1'], at: 'x' })
  })
})
