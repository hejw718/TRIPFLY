import { describe, expect, it } from 'vitest'
import {
  applySplitAction,
  emptySplitBook,
  isSplitSettled,
  newSplitBookWithMembers,
  parseMemberNames,
  sanitizeSplitBook,
  settleUp,
  splitBalances,
  splitTotalTwd,
  type SplitBook,
} from '~/utils/splitBill'
import { splitBookSummary } from '~/utils/mySplitBooks'
import { wishNicknames } from '~/utils/tripWishes'
import { splitDateRangeLabel } from '~/utils/splitViews'

function apply(book: SplitBook, action: Record<string, unknown>): SplitBook {
  const r = applySplitAction(book, action)
  if (!r.ok) throw new Error(r.message)
  return r.book
}

function trip() {
  let book = newSplitBookWithMembers({ title: '釜山', members: ['小明', '阿花', '大雄'] })
  const id = (name: string) => book.members.find((m) => m.name === name)!.id
  book = apply(book, { action: 'addExpense', title: '烤肉', amount: 3000, currency: 'TWD', paidBy: id('小明'), among: [id('小明'), id('阿花'), id('大雄')], date: '2026-12-20' })
  book = apply(book, { action: 'addExpense', title: '計程車', amount: 600, currency: 'TWD', paidBy: id('阿花'), among: [id('阿花'), id('大雄')], date: '2026-12-22' })
  return { book, id }
}

describe('已還與已結清', () => {
  it('照建議標記已還後就結清；花費、各人該分的不變', () => {
    const { book, id } = trip()
    const transfers = settleUp(book)
    expect(transfers.length).toBeGreaterThan(0)
    expect(isSplitSettled(book)).toBe(false)
    let paid = book
    for (const t of transfers) paid = apply(paid, { action: 'repay', from: t.from, to: t.to, amountTwd: t.amountTwd })
    expect(settleUp(paid)).toEqual([])
    expect(isSplitSettled(paid)).toBe(true)
    expect(splitTotalTwd(paid)).toBe(splitTotalTwd(book))
    const before = splitBalances(book).find((b) => b.memberId === id('大雄'))!
    const after = splitBalances(paid).find((b) => b.memberId === id('大雄'))!
    expect([after.paidTwd, after.shareTwd]).toEqual([before.paidTwd, before.shareTwd])
    expect(after.netTwd).toBe(0)
  })

  it('還一部分只扣那一部分；復原就回到原本', () => {
    const { book, id } = trip()
    const t = settleUp(book).find((x) => x.from === id('大雄'))!
    const part = apply(book, { action: 'repay', from: t.from, to: t.to, amountTwd: 100 })
    expect(settleUp(part).find((x) => x.from === id('大雄') && x.to === t.to)!.amountTwd).toBe(t.amountTwd - 100)
    const undone = apply(part, { action: 'undoRepay', repayId: part.repayments[0].id })
    expect(settleUp(undone)).toEqual(settleUp(book))
  })

  it('結清後再記一筆，只算新的差額', () => {
    const { book, id } = trip()
    let paid = book
    for (const t of settleUp(book)) paid = apply(paid, { action: 'repay', from: t.from, to: t.to, amountTwd: t.amountTwd })
    const more = apply(paid, { action: 'addExpense', amount: 200, currency: 'TWD', paidBy: id('小明'), among: [id('小明'), id('阿花')] })
    expect(settleUp(more)).toEqual([{ from: id('阿花'), to: id('小明'), fromName: '阿花', toName: '小明', amountTwd: 100 }])
  })

  it('擋下自己還自己、金額不對；有還款紀錄的人不能刪', () => {
    const { book, id } = trip()
    expect(applySplitAction(book, { action: 'repay', from: id('小明'), to: id('小明'), amountTwd: 10 })).toMatchObject({ ok: false })
    expect(applySplitAction(book, { action: 'repay', from: id('小明'), to: id('阿花'), amountTwd: 0 })).toMatchObject({ ok: false })
    let b = apply(book, { action: 'addMember', name: '靜香' })
    const s = b.members.find((m) => m.name === '靜香')!.id
    b = apply(b, { action: 'repay', from: s, to: id('小明'), amountTwd: 50 })
    expect(applySplitAction(b, { action: 'removeMember', memberId: s })).toMatchObject({ ok: false, status: 409 })
  })

  it('讀進來的還款紀錄會整理：指到不存在的人、壞金額丟掉；舊帳本沒有這欄也能讀', () => {
    const { book, id } = trip()
    const raw = { ...book, repayments: [
      { id: 'r-abcd1', from: id('大雄'), to: id('小明'), amountTwd: 99.6, createdAt: 'x' },
      { id: 'r-abcd2', from: 'm-ghost', to: id('小明'), amountTwd: 10 },
      { id: 'r-abcd3', from: id('大雄'), to: id('小明'), amountTwd: -5 },
    ] }
    expect(sanitizeSplitBook(raw).repayments.map((r) => [r.id, r.amountTwd])).toEqual([['r-abcd1', 100]])
    const { repayments: _, ...old } = book
    expect(sanitizeSplitBook(old).repayments).toEqual([])
  })
})

describe('我的帳本摘要', () => {
  it('列出日期範圍、人數、我要給多少；結清後標成已結清', () => {
    const { book, id } = trip()
    const s = splitBookSummary(book, id('大雄'))
    expect(s).toMatchObject({ memberCount: 3, expenseCount: 2, firstDate: '2026-12-20', lastDate: '2026-12-22', settled: false, myReceiveTwd: 0 })
    expect(s.myPayTwd).toBe(1300)
    let paid = book
    for (const t of settleUp(book)) paid = apply(paid, { action: 'repay', from: t.from, to: t.to, amountTwd: t.amountTwd })
    expect(splitBookSummary(paid, id('大雄'))).toMatchObject({ settled: true, myPayTwd: 0 })
    expect(splitBookSummary(emptySplitBook()).settled).toBe(false)
  })
  it('認領的人已經被刪掉就當沒認領', () => {
    const { book } = trip()
    expect(splitBookSummary(book, 'm-gone')).toMatchObject({ myPayTwd: 0, myReceiveTwd: 0 })
  })
  it('日期範圍文字', () => {
    expect(splitDateRangeLabel('', '')).toBe('')
    expect(splitDateRangeLabel('2026-12-20', '2026-12-20')).toMatch(/^12\/20（.）$/)
    expect(splitDateRangeLabel('2026-12-20', '2026-12-22')).toBe('12/20–12/22')
  })
})

describe('開帳本帶入成員', () => {
  it('名字輸入框：空白、逗號、頓號都能分，重複的去掉', () => {
    expect(parseMemberNames('小明 阿花,大雄、小明，  ')).toEqual(['小明', '阿花', '大雄'])
  })
  it('許願池暱稱：先留的在前、去重、不含預設的「旅伴」', () => {
    expect(wishNicknames([
      { by: '阿花', createdAt: '2026-12-02' },
      { by: '旅伴', createdAt: '2026-12-01' },
      { by: '小明', createdAt: '2026-12-01' },
      { by: '阿花', createdAt: '2026-12-03' },
    ])).toEqual(['小明', '阿花'])
  })
  it('建帳本時一次加入，壞名字跳過', () => {
    const book = newSplitBookWithMembers({ title: 't', members: ['小明', '', '小明', '阿花'] })
    expect(book.members.map((m) => m.name)).toEqual(['小明', '阿花'])
  })
})
