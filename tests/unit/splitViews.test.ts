import { describe, expect, it } from 'vitest'
import { applySplitAction, emptySplitBook, type SplitBook } from '~/utils/splitBill'
import { expenseDate } from '~/utils/splitBill'
import { groupExpensesByDate, memberDetail, splitDateLabel } from '~/utils/splitViews'

function setup() {
  let book: SplitBook = emptySplitBook({ title: 't', localCode: 'KRW', localLabel: '韓元', rateToTwd: 0.025 })
  for (const name of ['小明', '阿花', '大雄']) {
    const r = applySplitAction(book, { action: 'addMember', name })
    if (!r.ok) throw new Error(r.message)
    book = r.book
  }
  const [a, b, c] = book.members.map((m) => m.id)
  const add = (x: Record<string, unknown>) => {
    const r = applySplitAction(book, { action: 'addExpense', currency: 'local', paidBy: a, among: [a, b, c], ...x })
    if (!r.ok) throw new Error(r.message)
    book = r.book
  }
  add({ title: '晚餐', amount: 30000, date: '2026-09-09' })
  add({ title: '購物', amount: 33000, date: '2026-09-10', items: [
    { name: '精華', amount: 20000, among: [b] },
    { name: '面膜', amount: 10000, among: [b, c] },
  ] })
  add({ title: '計程車', amount: 9000, date: '2026-09-09', paidBy: c })
  return { book, a, b, c }
}

describe('日期', () => {
  it('壞日期不收；舊帳用記帳時間', () => {
    const { book, a } = setup()
    const r = applySplitAction(book, { action: 'addExpense', amount: 1, currency: 'TWD', paidBy: a, among: [a], date: '2026-02-30' })
    if (!r.ok) throw new Error(r.message)
    expect(r.book.expenses.at(-1)?.date).toBeUndefined()
    expect(expenseDate({ createdAt: '2026-09-09T04:00:00.000Z' })).toMatch(/^2026-09-0[89]$/)
    expect(splitDateLabel('2026-09-09')).toBe('9/9（三）')
    expect(splitDateLabel('')).toBe('沒有日期')
  })
  it('按日期分組：新的日期在上面，同一天新的在上面', () => {
    const { book } = setup()
    const groups = groupExpensesByDate(book)
    expect(groups.map((g) => g.date)).toEqual(['2026-09-10', '2026-09-09'])
    expect(groups[1].expenses.map((e) => e.title)).toEqual(['計程車', '晚餐'])
    expect(groups[1].totalTwd).toBe(975)
  })
})

describe('memberDetail', () => {
  it('列出他有份的帳、逐項的品項和他那一份（含服務費比例）', () => {
    const { book, b } = setup()
    const d = memberDetail(book, b)
    expect(d.lines.map((l) => l.expense.title)).toEqual(['購物', '計程車', '晚餐'])
    const shop = d.lines[0]
    // 合計 30000、實付 33000 → ×1.1：精華 22000、面膜一半 5500
    expect(shop.items.map((it) => [it.name, Math.round(it.mineLocal), it.sharedWith])).toEqual([['精華', 22000, 1], ['面膜', 5500, 2]])
    expect(Math.round(shop.shareLocal)).toBe(27500)
    expect(d.paidTwd).toBe(0)
    expect(d.shareTwd).toBe(Math.round((27500 + 3000 + 10000) * 0.025))
  })
  it('付錢的人沒分到也列出來', () => {
    const { book, a } = setup()
    const shop = memberDetail(book, a).lines.find((l) => l.expense.title === '購物')!
    expect(shop.paid).toBe(true)
    expect(shop.shareLocal).toBe(0)
  })
})
