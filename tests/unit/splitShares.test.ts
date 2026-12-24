import { describe, expect, it } from 'vitest'
import { applySplitAction, expenseShares, newSplitBookWithMembers, sanitizeSplitBook, settleUp, splitBalances, type SplitBook } from '~/utils/splitBill'
import { memberDetail } from '~/utils/splitViews'

function apply(book: SplitBook, action: Record<string, unknown>): SplitBook {
  const r = applySplitAction(book, action)
  if (!r.ok) throw new Error(r.message)
  return r.book
}
function trip() {
  const book = newSplitBookWithMembers({ title: '京都', members: ['小明', '阿花', '大雄'] })
  const id = (n: string) => book.members.find((m) => m.name === n)!.id
  return { book, id }
}

describe('不平均分（份數）', () => {
  it('房間 3 晚、3 晚、1 晚：照 3:3:1 分', () => {
    const { book, id } = trip()
    const b = apply(book, { action: 'addExpense', title: '民宿', amount: 7000, currency: 'TWD', paidBy: id('小明'), among: [id('小明'), id('阿花'), id('大雄')], shares: { [id('小明')]: 3, [id('阿花')]: 3, [id('大雄')]: 1 } })
    const s = expenseShares(b.expenses[0])
    expect([s.get(id('小明')), s.get(id('阿花')), s.get(id('大雄'))]).toEqual([3000, 3000, 1000])
    expect(splitBalances(b).map((x) => x.shareTwd)).toEqual([3000, 3000, 1000])
    expect(settleUp(b).map((t) => [t.fromName, t.amountTwd])).toEqual([['阿花', 3000], ['大雄', 1000]])
    expect(memberDetail(b, id('大雄')).shareTwd).toBe(1000)
  })

  it('大家都 1 份就當平均分，不存份數；沒寫的人補 1 份', () => {
    const { book, id } = trip()
    const even = apply(book, { action: 'addExpense', amount: 300, currency: 'TWD', paidBy: id('小明'), among: [id('小明'), id('阿花')], shares: { [id('小明')]: 1, [id('阿花')]: 1 } })
    expect(even.expenses[0].shares).toBeUndefined()
    const partial = apply(book, { action: 'addExpense', amount: 300, currency: 'TWD', paidBy: id('小明'), among: [id('小明'), id('阿花')], shares: { [id('小明')]: 2 } })
    expect(partial.expenses[0].shares).toEqual({ [id('小明')]: 2, [id('阿花')]: 1 })
  })

  it('份數整理：不在分的人丟掉、限制 1～99 的整數；有逐項就不用份數', () => {
    const { book, id } = trip()
    const b = apply(book, { action: 'addExpense', amount: 100, currency: 'TWD', paidBy: id('小明'), among: [id('小明'), id('阿花')], shares: { [id('小明')]: 2.6, [id('阿花')]: 500, [id('大雄')]: 4 } })
    expect(b.expenses[0].shares).toEqual({ [id('小明')]: 3, [id('阿花')]: 99 })
    const withItems = apply(book, { action: 'addExpense', amount: 100, currency: 'TWD', paidBy: id('小明'), among: [id('小明')], items: [{ name: 'a', amount: 100, among: [id('小明')] }], shares: { [id('小明')]: 2 } })
    expect(withItems.expenses[0].shares).toBeUndefined()
    expect(sanitizeSplitBook({ ...b, expenses: [{ ...b.expenses[0], shares: 'x' }] }).expenses[0].shares).toBeUndefined()
  })
})
