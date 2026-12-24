import { describe, expect, it } from 'vitest'
import { applySplitAction, emptySplitBook, expenseShares, sanitizeSplitBook, settleUp, splitBalances, type SplitBook } from '~/utils/splitBill'
import { appendReceiptItems, receiptTitle, sanitizeReceiptExtract } from '~/utils/receiptImport'

function bookWith3(): { book: SplitBook; a: string; b: string; c: string } {
  let book = emptySplitBook({ title: '首爾', localCode: 'KRW', localLabel: '韓元', rateToTwd: 0.025 })
  for (const name of ['小明', '阿花', '大雄']) {
    const r = applySplitAction(book, { action: 'addMember', name })
    if (!r.ok) throw new Error(r.message)
    book = r.book
  }
  const [a, b, c] = book.members.map((m) => m.id)
  return { book, a, b, c }
}

describe('逐項分帳', () => {
  it('每項照點的人分，服務費按小計比例攤', () => {
    const { book, a, b, c } = bookWith3()
    // 各項合計 30,000，收據總額 33,000（+10% 服務費）
    const r = applySplitAction(book, {
      action: 'addExpense', amount: 33000, currency: 'local', paidBy: a, among: [],
      items: [
        { name: '烤五花', original: '삼겹살', amount: 18000, among: [a, b, c] },
        { name: '燒酒', original: '소주', amount: 6000, among: [a, b] },
        { name: '冷麵', original: '냉면', amount: 6000, among: [c] },
      ],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const e = r.book.expenses[0]
    expect(e.among.sort()).toEqual([a, b, c].sort())
    expect(e.items?.[1]).toMatchObject({ name: '燒酒', original: '소주' })
    const shares = expenseShares(e)
    // 小明 6000+3000=9000 → ×1.1 = 9900；大雄 6000+6000=12000 → 13200
    expect(Math.round(shares.get(a)!)).toBe(9900)
    expect(Math.round(shares.get(b)!)).toBe(9900)
    expect(Math.round(shares.get(c)!)).toBe(13200)
    const bal = splitBalances(r.book)
    expect(bal.find((x) => x.memberId === c)?.shareTwd).toBe(330)
    expect(settleUp(r.book).map((t) => t.amountTwd).sort()).toEqual([248, 330])
  })

  it('折扣（總額比合計少）按比例扣', () => {
    const { book, a, b } = bookWith3()
    const r = applySplitAction(book, {
      action: 'addExpense', amount: 900, currency: 'local', paidBy: a, among: [],
      items: [{ name: 'A', amount: 600, among: [a] }, { name: 'B', amount: 400, among: [b] }],
    })
    if (!r.ok) throw new Error(r.message)
    const shares = expenseShares(r.book.expenses[0])
    expect(shares.get(a)).toBeCloseTo(540)
    expect(shares.get(b)).toBeCloseTo(360)
  })

  it('有項目沒選人就擋下來', () => {
    const { book, a } = bookWith3()
    const r = applySplitAction(book, { action: 'addExpense', amount: 100, currency: 'local', paidBy: a, among: [a], items: [{ name: 'X', amount: 100, among: [] }] })
    expect(r.ok).toBe(false)
  })

  it('舊帳（沒逐項）照平均分；刪掉的成員從項目裡清掉', () => {
    const { book, a, b } = bookWith3()
    const raw = { ...book, expenses: [{ id: 'e-abcd1234', title: '', amount: 300, currency: 'TWD', paidBy: a, among: [a, b], createdAt: '' },
      { id: 'e-abcd5678', title: '', amount: 100, currency: 'TWD', paidBy: a, among: [a], items: [{ name: 'Y', amount: 100, among: ['m-ghost1234'] }, { name: 'Z', amount: 50, among: [b] }] }] }
    const clean = sanitizeSplitBook(raw)
    expect(expenseShares(clean.expenses[0]).get(b)).toBe(150)
    expect(clean.expenses[1].items).toHaveLength(1)
    expect(clean.expenses[1].among).toEqual([b])
  })

  it('有逐項的人不能被刪', () => {
    const { book, a, c } = bookWith3()
    const r = applySplitAction(book, { action: 'addExpense', amount: 100, currency: 'TWD', paidBy: a, among: [], items: [{ name: 'X', amount: 100, among: [c] }] })
    if (!r.ok) throw new Error(r.message)
    expect(applySplitAction(r.book, { action: 'removeMember', memberId: c }).ok).toBe(false)
  })
})

describe('sanitizeReceiptExtract', () => {
  it('只留品名、原文、金額、總額、幣別', () => {
    const out = sanitizeReceiptExtract({
      currency: 'krw',
      items: [
        { name: '辣炒年糕', original: '떡볶이', amount: '₩8,000' },
        { name: '', original: 'Cola', amount: 2000 },
        { name: '壞的', amount: -5 },
        { name: '<script>', amount: 1000, card: '1234' },
      ],
      total: '10,000',
      phone: '02-1234-5678',
    })
    expect(out).toEqual({
      currency: 'KRW',
      total: 10000,
      items: [
        { name: '辣炒年糕', original: '떡볶이', amount: 8000 },
        { name: 'Cola', amount: 2000 },
        { name: 'script', amount: 1000 },
      ],
    })
  })
  it('亂七八糟的回應不會壞', () => {
    expect(sanitizeReceiptExtract(null)).toEqual({ items: [] })
    expect(sanitizeReceiptExtract({ items: 'x', total: 'abc', currency: 'yen!' })).toEqual({ items: [] })
  })
})

describe('appendReceiptItems（長收據分段拍）', () => {
  const it3 = (n: string, a: number) => ({ name: n, original: n, amount: a })
  it('重疊的行不重複', () => {
    const a = [it3('A', 1), it3('B', 2), it3('C', 3)]
    const b = [it3('B', 2), it3('C', 3), it3('D', 4)]
    expect(appendReceiptItems(a, b).map((x) => x.name)).toEqual(['A', 'B', 'C', 'D'])
  })
  it('沒重疊就直接接', () => {
    expect(appendReceiptItems([it3('A', 1)], [it3('B', 2)]).map((x) => x.name)).toEqual(['A', 'B'])
  })
  it('同名不同價不算重疊', () => {
    expect(appendReceiptItems([it3('A', 1)], [it3('A', 2)])).toHaveLength(2)
  })
})

describe('receiptTitle', () => {
  it('一項用品名，多項加「等 N 項」', () => {
    expect(receiptTitle([{ name: '燒酒' }])).toBe('燒酒')
    expect(receiptTitle([{ name: '燒酒' }, { name: '冷麵' }])).toBe('燒酒等 2 項')
    expect(receiptTitle([])).toBe('')
  })
})
