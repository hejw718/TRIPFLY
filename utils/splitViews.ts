// 分帳本的檢視：帳目按日期分組、某個人的明細（買了哪些、每項分多少）。只做計算，畫面在 SplitBillPanel。
import { formatTripDayDate } from '~/utils/routeMath'
import { expenseShares, expenseTwd, type SplitBook, type SplitExpense } from '~/utils/splitBill'

export function localYmd(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 這筆算哪一天：有填日期用日期，舊帳用記帳時間（這台裝置的時區） */
export function expenseDate(e: Pick<SplitExpense, 'date' | 'createdAt'>): string {
  if (e.date) return e.date
  const t = Date.parse(e.createdAt)
  return Number.isFinite(t) && t > 0 ? localYmd(new Date(t)) : ''
}

/** 「9/9（二）」；沒日期顯示「沒有日期」 */
export function splitDateLabel(ymd: string): string {
  const m = ymd.match(/^\d{4}-(\d{2})-(\d{2})$/)
  const info = m ? formatTripDayDate(ymd, 1) : null
  return m && info ? `${Number(m[1])}/${Number(m[2])}（${info.weekdayChar}）` : '沒有日期'
}

export interface ExpenseDayGroup {
  date: string
  label: string
  /** 同一天裡新的在上面 */
  expenses: SplitExpense[]
  totalTwd: number
}

/** 帳目按日期分組：新的日期在上面，沒日期的放最後 */
export function groupExpensesByDate(book: SplitBook): ExpenseDayGroup[] {
  const map = new Map<string, SplitExpense[]>()
  book.expenses.forEach((e) => {
    const key = expenseDate(e)
    map.set(key, [...(map.get(key) || []), e])
  })
  return [...map.entries()]
    .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : b.localeCompare(a)))
    .map(([date, list]) => ({
      date,
      label: splitDateLabel(date),
      expenses: [...list].reverse(),
      totalTwd: Math.round(list.reduce((sum, e) => sum + expenseTwd(book, e), 0)),
    }))
}

export interface MemberDetailLine {
  expense: SplitExpense
  date: string
  /** 這筆是他付的 */
  paid: boolean
  /** 他在這筆分到多少（這筆的幣別） */
  shareLocal: number
  shareTwd: number
  /** 逐項的帳：他有份的品項和他那一份（已含稅／服務費／折扣的比例） */
  items: { name: string; original?: string; mineLocal: number; sharedWith: number }[]
}

export interface MemberDetail {
  paidTwd: number
  shareTwd: number
  netTwd: number
  lines: MemberDetailLine[]
}

/** 某個人的明細：跟他有關的每一筆（他付的、或他有分到的），新的在上面 */
export function memberDetail(book: SplitBook, memberId: string): MemberDetail {
  let paidTwd = 0
  let shareTwd = 0
  const lines: MemberDetailLine[] = []
  // 新記的在前面，再按日期排（同一天維持新的在上面，跟帳目列表一致）
  for (const e of [...book.expenses].reverse()) {
    const rate = e.currency === 'local' ? book.rateToTwd : 1
    const shareLocal = expenseShares(e).get(memberId) || 0
    const paid = e.paidBy === memberId
    if (!paid && !shareLocal) continue
    if (paid) paidTwd += e.amount * rate
    shareTwd += shareLocal * rate
    const itemsSum = (e.items || []).reduce((sum, it) => sum + it.amount, 0)
    const factor = itemsSum > 0 ? e.amount / itemsSum : 1
    lines.push({
      expense: e,
      date: expenseDate(e),
      paid,
      shareLocal,
      shareTwd: shareLocal * rate,
      items: (e.items || [])
        .filter((it) => it.among.includes(memberId))
        .map((it) => ({ name: it.name, original: it.original, mineLocal: (it.amount / it.among.length) * factor, sharedWith: it.among.length })),
    })
  }
  lines.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  return { paidTwd: Math.round(paidTwd), shareTwd: Math.round(shareTwd), netTwd: Math.round(paidTwd - shareTwd), lines }
}
