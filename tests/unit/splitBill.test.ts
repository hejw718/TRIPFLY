import { describe, expect, it } from 'vitest'
import {
  applySplitAction,
  emptySplitBook,
  isSplitSettled,
  sanitizeSplitBook,
  settleUp,
  splitBalances,
  splitTotalTwd,
  type SplitBook,
} from '~/utils/splitBill'

function apply(book: SplitBook, action: Record<string, unknown>): SplitBook {
  const r = applySplitAction(book, action)
  if (!r.ok) throw new Error(r.message)
  return r.book
}

function withMembers(names: string[], init = {}) {
  let book = emptySplitBook(init)
  for (const name of names) book = apply(book, { action: 'addMember', name })
  const id = (name: string) => book.members.find((m) => m.name === name)!.id
  return { book, id }
}

describe('成員', () => {
  it('加人、改名，同名擋下，空白擋下', () => {
    const { book, id } = withMembers(['小明', '阿花'])
    expect(book.members.map((m) => m.name)).toEqual(['小明', '阿花'])
    expect(applySplitAction(book, { action: 'addMember', name: '小明' })).toMatchObject({ ok: false })
    expect(applySplitAction(book, { action: 'addMember', name: '   ' })).toMatchObject({ ok: false })
    const renamed = apply(book, { action: 'renameMember', memberId: id('阿花'), name: '花花' })
    expect(renamed.members[1].name).toBe('花花')
  })
  it('有帳目的人不能刪，沒帳目的可以', () => {
    const { book, id } = withMembers(['A', 'B', 'C'])
    const b2 = apply(book, { action: 'addExpense', amount: 300, currency: 'TWD', paidBy: id('A'), among: [id('A'), id('B')] })
    expect(applySplitAction(b2, { action: 'removeMember', memberId: id('B') })).toMatchObject({ ok: false, status: 409 })
    expect(apply(b2, { action: 'removeMember', memberId: id('C') }).members.map((m) => m.name)).toEqual(['A', 'B'])
  })
})

describe('帳目與結算', () => {
  it('平均分、跨幣別換台幣，結算最少筆數', () => {
    const { book, id } = withMembers(['A', 'B', 'C'], { localCode: 'KRW', localLabel: '韓幣', rateToTwd: 0.0235 })
    let b = apply(book, { action: 'addExpense', title: '烤肉', amount: 90000, currency: 'local', paidBy: id('A'), among: [id('A'), id('B'), id('C')] })
    b = apply(b, { action: 'addExpense', title: '計程車', amount: 300, currency: 'TWD', paidBy: id('B'), among: [id('A'), id('B'), id('C')] })
    // 烤肉 ₩90,000 ≈ NT$2,115，每人 705；計程車 300，每人 100
    expect(splitTotalTwd(b)).toBe(2415)
    const bal = Object.fromEntries(splitBalances(b).map((x) => [x.name, x.netTwd]))
    expect(bal).toEqual({ A: 1310, B: -505, C: -805 })
    expect(settleUp(b).map((t) => [t.fromName, t.toName, t.amountTwd])).toEqual([
      ['C', 'A', 805],
      ['B', 'A', 505],
    ])
  })
  it('改帳目、刪帳目；找不到的帳回 404', () => {
    const { book, id } = withMembers(['A', 'B'])
    let b = apply(book, { action: 'addExpense', amount: 100, currency: 'TWD', paidBy: id('A'), among: [id('B')] })
    const eid = b.expenses[0].id
    b = apply(b, { action: 'updateExpense', expenseId: eid, amount: 200, currency: 'TWD', paidBy: id('A'), among: [id('B')] })
    expect(b.expenses[0]).toMatchObject({ id: eid, amount: 200 })
    expect(settleUp(b)).toEqual([expect.objectContaining({ fromName: 'B', toName: 'A', amountTwd: 200 })])
    b = apply(b, { action: 'removeExpense', expenseId: eid })
    expect(b.expenses).toEqual([])
    expect(applySplitAction(b, { action: 'updateExpense', expenseId: eid, amount: 1, currency: 'TWD', paidBy: id('A'), among: [id('A')] })).toMatchObject({ ok: false, status: 404 })
  })
  it('金額、付款人、分給誰不對都擋下', () => {
    const { book, id } = withMembers(['A'])
    expect(applySplitAction(book, { action: 'addExpense', amount: 0, currency: 'TWD', paidBy: id('A'), among: [id('A')] })).toMatchObject({ ok: false })
    expect(applySplitAction(book, { action: 'addExpense', amount: 10, currency: 'TWD', paidBy: 'm-nobody1', among: [id('A')] })).toMatchObject({ ok: false })
    expect(applySplitAction(book, { action: 'addExpense', amount: 10, currency: 'TWD', paidBy: id('A'), among: [] })).toMatchObject({ ok: false })
  })
  it('台幣帳本不能記當地幣、改匯率無效', () => {
    const { book, id } = withMembers(['A'])
    const b = apply(book, { action: 'addExpense', amount: 10, currency: 'local', paidBy: id('A'), among: [id('A')] })
    expect(b.expenses[0].currency).toBe('TWD')
    expect(apply(b, { action: 'setInfo', rateToTwd: 5 }).rateToTwd).toBe(1)
  })
  it('改匯率結算跟著變；匯率不合理擋下', () => {
    const { book, id } = withMembers(['A', 'B'], { localCode: 'JPY', rateToTwd: 0.21 })
    let b = apply(book, { action: 'addExpense', amount: 1000, currency: 'local', paidBy: id('A'), among: [id('B')] })
    expect(settleUp(b)[0].amountTwd).toBe(210)
    b = apply(b, { action: 'setInfo', rateToTwd: 0.2 })
    expect(settleUp(b)[0].amountTwd).toBe(200)
    expect(applySplitAction(b, { action: 'setInfo', rateToTwd: -1 })).toMatchObject({ ok: false })
  })
})

describe('sanitizeSplitBook', () => {
  it('壞資料丟掉：指到不存在成員的帳、怪 id、XSS 字元', () => {
    const book = sanitizeSplitBook({
      title: '<b>釜山</b>',
      localCode: 'KRW',
      rateToTwd: 0.0235,
      members: [{ id: 'm-abcd1', name: '小明' }, { id: 'bad id', name: 'x' }, { id: 'm-abcd1', name: '重複' }],
      expenses: [
        { id: 'e-abcd1', amount: 100, currency: 'local', paidBy: 'm-abcd1', among: ['m-abcd1', 'm-ghost'] },
        { id: 'e-abcd2', amount: 100, currency: 'TWD', paidBy: 'm-ghost', among: ['m-abcd1'] },
      ],
    })
    expect(book.title).toBe('b 釜山 /b')
    expect(book.members).toEqual([{ id: 'm-abcd1', name: '小明' }])
    expect(book.expenses).toHaveLength(1)
    expect(book.expenses[0].among).toEqual(['m-abcd1'])
    expect(sanitizeSplitBook(null).title).toBe('旅行分帳')
  })
})

describe('分攤進位：各人加總要等於總花費', () => {
  function evenBook(people: number, amount: number) {
    const ids = 'abcdefghij'.slice(0, people).split('').map((m) => `m-${m}0000`)
    return sanitizeSplitBook({
      title: 't',
      localCode: 'TWD',
      localLabel: 'TWD',
      rateToTwd: 1,
      members: ids.map((id, i) => ({ id, name: `P${i}` })),
      expenses: [
        {
          id: 'e-x10000',
          title: 't',
          amount,
          currency: 'TWD',
          paidBy: ids[0],
          among: ids,
          createdAt: '2027-01-01T00:00:00Z',
        },
      ],
      repayments: [],
    })
  }

  // 各自 Math.round 的話 3 人平分 1000 會變成 333×3＝999，
  // 但結算圖片上的總花費寫 1000，整組旅伴都看得到對不起來。
  it.each([
    [3, 1000],
    [3, 100],
    [6, 1000],
    [7, 1000],
    [9, 100],
    [3, 1],
    [2, 999],
  ])('%i 人平分 %i 元：分攤與已付加總都等於總額，net 加總為 0', (people, amount) => {
    const book = evenBook(people, amount)
    const balances = splitBalances(book)
    const total = splitTotalTwd(book)
    expect(balances.reduce((sum, b) => sum + b.shareTwd, 0)).toBe(total)
    expect(balances.reduce((sum, b) => sum + b.paidTwd, 0)).toBe(total)
    expect(balances.reduce((sum, b) => sum + b.netTwd, 0)).toBe(0)
  })

  it('差額補在餘數最大的人身上，不會有人被多扣超過 1 元', () => {
    const balances = splitBalances(evenBook(3, 1000))
    expect(balances.map((b) => b.shareTwd).sort((a, b) => b - a)).toEqual([334, 333, 333])
  })
})

describe('已結清的帳本鎖住匯率', () => {
  function settledBook() {
    let book = emptySplitBook({ title: '東京', localCode: 'JPY', localLabel: '日圓', rateToTwd: 0.21 })
    for (const name of ['小明', '阿花', '大雄']) {
      const r = applySplitAction(book, { action: 'addMember', name })
      if (!r.ok) throw new Error(r.message)
      book = r.book
    }
    const [a, b, c] = book.members.map((m) => m.id)
    const add = applySplitAction(book, {
      action: 'addExpense',
      amount: 10000,
      currency: 'local',
      paidBy: a,
      among: [a, b, c],
    })
    if (!add.ok) throw new Error(add.message)
    book = add.book
    for (const from of [b, c]) {
      const r = applySplitAction(book, { action: 'repay', from, to: a, amountTwd: 700 })
      if (!r.ok) throw new Error(r.message)
      book = r.book
    }
    return book
  }

  // 花費會照新匯率重算，還款卻已經是固定的台幣數字，
  // 兩邊一錯開，明明還完的帳又冒出「還要再給 133」。
  it('結清之後改匯率會被擋下來', () => {
    const book = settledBook()
    expect(isSplitSettled(book)).toBe(true)
    const r = applySplitAction(book, { action: 'setInfo', rateToTwd: 0.25 })
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.status).toBe(409)
    expect(r.message).toContain('結清')
  })

  it('填一樣的匯率不算改動，不會被擋', () => {
    const r = applySplitAction(settledBook(), { action: 'setInfo', rateToTwd: 0.21 })
    expect(r.ok).toBe(true)
  })

  it('取消一筆已還之後就能改匯率了', () => {
    let book = settledBook()
    const undo = applySplitAction(book, { action: 'undoRepay', repayId: book.repayments[0].id })
    expect(undo.ok).toBe(true)
    if (!undo.ok) return
    book = undo.book
    expect(isSplitSettled(book)).toBe(false)
    const r = applySplitAction(book, { action: 'setInfo', rateToTwd: 0.25 })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.book.rateToTwd).toBe(0.25)
  })

  it('還沒結清的帳本照常改匯率，標題也不受影響', () => {
    const book = emptySplitBook({ title: '東京', localCode: 'JPY', localLabel: '日圓', rateToTwd: 0.21 })
    const r = applySplitAction(book, { action: 'setInfo', rateToTwd: 0.25, title: '東京跨年' })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.book.rateToTwd).toBe(0.25)
    expect(r.book.title).toBe('東京跨年')
  })
})
