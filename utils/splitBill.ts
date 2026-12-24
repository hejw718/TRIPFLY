// 分帳本：前後端共用的資料整理、動作套用與結算。
// 分帳本是獨立的一份資料（不用先排行程），存在 server/utils/splitBookStore.ts；
// 行程可以掛一本（只存帳本代碼＋金鑰在行程旁，共編的人才拿得到）。
// 金額：每筆可記當地幣或台幣，結算一律換台幣（匯率存在帳本裡，誰都能改）。

import { cleanDate } from '~/utils/bookingImport'

export const SPLIT_MAX_MEMBERS = 20
export const SPLIT_MAX_EXPENSES = 500
export const SPLIT_NAME_MAX = 12
export const SPLIT_TITLE_MAX = 40
export const SPLIT_ITEM_MAX = 40
export const SPLIT_AMOUNT_MAX = 1_000_000_000
export const SPLIT_MAX_ITEMS = 60

/** 收據逐項：每一項是誰的（多人＝那幾個人平分這一項） */
export interface SplitItem {
  /** 中文品名 */
  name: string
  /** 收據上的原文（看得懂外文的人對得上） */
  original?: string
  amount: number
  among: string[]
}

export interface SplitMember {
  id: string
  name: string
}

export interface SplitExpense {
  id: string
  /** 買了什麼（選填，空白顯示「一筆花費」） */
  title: string
  amount: number
  /** 這筆用的幣別：當地幣或台幣 */
  currency: 'local' | 'TWD'
  paidBy: string
  /** 分給哪些人（平均分）；有逐項時是各項的人合起來 */
  among: string[]
  /** 收據逐項：有的話照每項的人分，稅／服務費／折扣（總額和各項合計的差）按各人小計比例攤 */
  items?: SplitItem[]
  /** 消費日期 YYYY-MM-DD（收據上的日期或記帳當天；舊帳沒有就看 createdAt） */
  date?: string
  createdAt: string
}

export interface SplitBook {
  title: string
  /** 當地幣別；台幣行程就是 TWD（只用一種幣別） */
  localCode: string
  localLabel: string
  /** 1 當地幣 = ? 台幣 */
  rateToTwd: number
  members: SplitMember[]
  expenses: SplitExpense[]
  updatedAt: string
}

const cleanText = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : ''

const ID_RE = /^[a-z]{1,4}-[a-z0-9]{4,24}$/

export function newSplitId(prefix: 'm' | 'e'): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

function cleanAmount(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v.replace(/,/g, '')) : Number(v)
  if (!Number.isFinite(n) || n <= 0 || n > SPLIT_AMOUNT_MAX) return null
  return Math.round(n * 100) / 100
}

function cleanRate(v: unknown): number | null {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 && n < 1000 ? n : null
}

/** 逐項整理：壞的項目、指到不存在成員的人丟掉；整理完沒有就回 undefined */
function cleanItems(v: unknown, memberIds: Set<string>): SplitItem[] | undefined {
  if (!Array.isArray(v)) return undefined
  const items = v
    .map((it) => {
      const x = (it || {}) as Record<string, unknown>
      const amount = cleanAmount(x.amount)
      const among = [...new Set((Array.isArray(x.among) ? x.among : []).filter((m): m is string => typeof m === 'string' && memberIds.has(m)))]
      if (amount === null || !among.length) return null
      const item: SplitItem = { name: cleanText(x.name, SPLIT_ITEM_MAX) || '品項', amount, among }
      const original = cleanText(x.original, SPLIT_ITEM_MAX)
      if (original && original !== item.name) item.original = original
      return item
    })
    .filter((it): it is SplitItem => Boolean(it))
    .slice(0, SPLIT_MAX_ITEMS)
  return items.length ? items : undefined
}

const itemsAmong = (items: SplitItem[]) => [...new Set(items.flatMap((it) => it.among))]

export function emptySplitBook(init: { title?: string; localCode?: string; localLabel?: string; rateToTwd?: number } = {}): SplitBook {
  const code = /^[A-Z]{3}$/.test(init.localCode || '') ? init.localCode! : 'TWD'
  return {
    title: cleanText(init.title, SPLIT_TITLE_MAX) || '旅行分帳',
    localCode: code,
    localLabel: cleanText(init.localLabel, 10) || (code === 'TWD' ? '台幣' : code),
    rateToTwd: code === 'TWD' ? 1 : cleanRate(init.rateToTwd) ?? 1,
    members: [],
    expenses: [],
    updatedAt: new Date().toISOString(),
  }
}

/** 讀進來的資料一律整理過：壞的成員、帳目丟掉，帳目指到不存在的成員也丟掉 */
export function sanitizeSplitBook(raw: unknown): SplitBook {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const book = emptySplitBook({
    title: r.title as string,
    localCode: r.localCode as string,
    localLabel: r.localLabel as string,
    rateToTwd: r.rateToTwd as number,
  })
  const seen = new Set<string>()
  book.members = (Array.isArray(r.members) ? r.members : [])
    .map((m) => {
      const x = (m || {}) as Record<string, unknown>
      const id = typeof x.id === 'string' && ID_RE.test(x.id) ? x.id : ''
      const name = cleanText(x.name, SPLIT_NAME_MAX)
      if (!id || !name || seen.has(id)) return null
      seen.add(id)
      return { id, name }
    })
    .filter((m): m is SplitMember => Boolean(m))
    .slice(0, SPLIT_MAX_MEMBERS)
  const memberIds = new Set(book.members.map((m) => m.id))
  book.expenses = (Array.isArray(r.expenses) ? r.expenses : [])
    .map((e) => {
      const x = (e || {}) as Record<string, unknown>
      const id = typeof x.id === 'string' && ID_RE.test(x.id) ? x.id : ''
      const amount = cleanAmount(x.amount)
      const paidBy = typeof x.paidBy === 'string' && memberIds.has(x.paidBy) ? x.paidBy : ''
      const items = cleanItems(x.items, memberIds)
      const among = items ? itemsAmong(items) : [...new Set((Array.isArray(x.among) ? x.among : []).filter((m): m is string => typeof m === 'string' && memberIds.has(m)))]
      if (!id || amount === null || !paidBy || among.length === 0) return null
      const expense: SplitExpense = {
        id,
        title: cleanText(x.title, SPLIT_ITEM_MAX),
        amount,
        currency: x.currency === 'local' && book.localCode !== 'TWD' ? 'local' : 'TWD',
        paidBy,
        among,
        createdAt: typeof x.createdAt === 'string' ? x.createdAt.slice(0, 30) : new Date(0).toISOString(),
      }
      if (items) expense.items = items
      const date = cleanDate(x.date)
      if (date) expense.date = date
      return expense
    })
    .filter((e): e is SplitExpense => Boolean(e))
    .slice(0, SPLIT_MAX_EXPENSES)
  if (typeof r.updatedAt === 'string') book.updatedAt = r.updatedAt.slice(0, 30)
  return book
}

export type SplitItemInput = { name: string; original?: string; amount: number | string; among: string[] }

export type SplitAction =
  | { action: 'setInfo'; title?: string; rateToTwd?: number }
  | { action: 'addMember'; name: string }
  | { action: 'renameMember'; memberId: string; name: string }
  | { action: 'removeMember'; memberId: string }
  | { action: 'addExpense'; title?: string; amount: number | string; currency: 'local' | 'TWD'; paidBy: string; among: string[]; items?: SplitItemInput[]; date?: string }
  | { action: 'updateExpense'; expenseId: string; title?: string; amount: number | string; currency: 'local' | 'TWD'; paidBy: string; among: string[]; items?: SplitItemInput[]; date?: string }
  | { action: 'removeExpense'; expenseId: string }

export type SplitActionResult = { ok: true; book: SplitBook } | { ok: false; status: number; message: string }

const fail = (message: string, status = 400): SplitActionResult => ({ ok: false, status, message })

/** 套一個動作（伺服器每次讀最新、套動作、寫回；整份回傳讓畫面直接換掉） */
export function applySplitAction(current: SplitBook, raw: unknown): SplitActionResult {
  const a = (raw || {}) as Record<string, unknown>
  const book: SplitBook = JSON.parse(JSON.stringify(current))
  const memberIds = new Set(book.members.map((m) => m.id))
  const expenseFrom = (): SplitExpense | SplitActionResult => {
    const amount = cleanAmount(a.amount)
    if (amount === null) return fail('金額要填大於 0 的數字。')
    const paidBy = typeof a.paidBy === 'string' && memberIds.has(a.paidBy) ? a.paidBy : ''
    if (!paidBy) return fail('選一下是誰付的。')
    const items = cleanItems(a.items, memberIds)
    if (Array.isArray(a.items) && a.items.length && !items) return fail('每一項都要有金額，也要選是誰的。')
    const among = items ? itemsAmong(items) : [...new Set((Array.isArray(a.among) ? a.among : []).filter((m): m is string => typeof m === 'string' && memberIds.has(m)))]
    if (!among.length) return fail('至少選一個人來分。')
    const expense: SplitExpense = {
      id: newSplitId('e'),
      title: cleanText(a.title, SPLIT_ITEM_MAX),
      amount,
      currency: a.currency === 'local' && book.localCode !== 'TWD' ? 'local' : 'TWD',
      paidBy,
      among,
      createdAt: new Date().toISOString(),
    }
    if (items) expense.items = items
    const date = cleanDate(a.date)
    if (date) expense.date = date
    return expense
  }

  switch (a.action) {
    case 'setInfo': {
      if (a.title !== undefined) book.title = cleanText(a.title, SPLIT_TITLE_MAX) || book.title
      if (a.rateToTwd !== undefined) {
        const rate = cleanRate(a.rateToTwd)
        if (rate === null) return fail('匯率要填大於 0 的數字。')
        if (book.localCode !== 'TWD') book.rateToTwd = rate
      }
      break
    }
    case 'addMember': {
      const name = cleanText(a.name, SPLIT_NAME_MAX)
      if (!name) return fail('名字不能空白。')
      if (book.members.length >= SPLIT_MAX_MEMBERS) return fail(`最多 ${SPLIT_MAX_MEMBERS} 個人。`)
      if (book.members.some((m) => m.name === name)) return fail(`已經有「${name}」了。`)
      book.members.push({ id: newSplitId('m'), name })
      break
    }
    case 'renameMember': {
      const m = book.members.find((x) => x.id === a.memberId)
      const name = cleanText(a.name, SPLIT_NAME_MAX)
      if (!m) return fail('找不到這個人，可能被刪掉了。', 404)
      if (!name) return fail('名字不能空白。')
      if (book.members.some((x) => x.id !== m.id && x.name === name)) return fail(`已經有「${name}」了。`)
      m.name = name
      break
    }
    case 'removeMember': {
      const id = a.memberId
      if (book.expenses.some((e) => e.paidBy === id || e.among.includes(id as string))) {
        return fail('這個人已經有帳目，先把相關的帳刪掉或改掉。', 409)
      }
      book.members = book.members.filter((m) => m.id !== id)
      break
    }
    case 'addExpense': {
      if (book.expenses.length >= SPLIT_MAX_EXPENSES) return fail(`最多 ${SPLIT_MAX_EXPENSES} 筆。`)
      const e = expenseFrom()
      if ('ok' in e) return e
      book.expenses.push(e)
      break
    }
    case 'updateExpense': {
      const idx = book.expenses.findIndex((x) => x.id === a.expenseId)
      if (idx < 0) return fail('這筆帳可能被別人刪掉了。', 404)
      const e = expenseFrom()
      if ('ok' in e) return e
      book.expenses[idx] = { ...e, id: book.expenses[idx].id, createdAt: book.expenses[idx].createdAt }
      break
    }
    case 'removeExpense': {
      book.expenses = book.expenses.filter((x) => x.id !== a.expenseId)
      break
    }
    default:
      return fail('不認得的動作。')
  }
  book.updatedAt = new Date().toISOString()
  return { ok: true, book: sanitizeSplitBook(book) }
}

/** 這筆換成台幣 */
export function expenseTwd(book: SplitBook, e: SplitExpense): number {
  return e.currency === 'local' ? e.amount * book.rateToTwd : e.amount
}

/**
 * 這筆每個人該分多少（跟這筆同幣別）。
 * 沒逐項：平均分。有逐項：每項照那幾個人平分，總額跟各項合計的差（稅、服務費、折扣）按各人小計比例攤。
 */
export function expenseShares(e: Pick<SplitExpense, 'amount' | 'among' | 'items'>): Map<string, number> {
  const out = new Map<string, number>()
  const itemsSum = (e.items || []).reduce((sum, it) => sum + it.amount, 0)
  if (!e.items?.length || itemsSum <= 0) {
    for (const m of e.among) out.set(m, (out.get(m) || 0) + e.amount / e.among.length)
    return out
  }
  const factor = e.amount / itemsSum
  for (const it of e.items) {
    for (const m of it.among) out.set(m, (out.get(m) || 0) + (it.amount / it.among.length) * factor)
  }
  return out
}

/** 各項合計（沒逐項回 0） */
export function itemsSubtotal(items: Pick<SplitItem, 'amount'>[] | undefined): number {
  return Math.round((items || []).reduce((sum, it) => sum + it.amount, 0) * 100) / 100
}

export interface SplitBalance {
  memberId: string
  name: string
  paidTwd: number
  shareTwd: number
  /** 正數＝別人要還他；負數＝他要付別人 */
  netTwd: number
}

/** 每個人付了多少、該分攤多少（台幣，四捨五入到元） */
export function splitBalances(book: SplitBook): SplitBalance[] {
  const paid = new Map<string, number>()
  const share = new Map<string, number>()
  for (const e of book.expenses) {
    const rate = e.currency === 'local' ? book.rateToTwd : 1
    paid.set(e.paidBy, (paid.get(e.paidBy) || 0) + e.amount * rate)
    for (const [m, v] of expenseShares(e)) share.set(m, (share.get(m) || 0) + v * rate)
  }
  return book.members.map((m) => {
    const p = paid.get(m.id) || 0
    const s = share.get(m.id) || 0
    return { memberId: m.id, name: m.name, paidTwd: Math.round(p), shareTwd: Math.round(s), netTwd: Math.round(p - s) }
  })
}

export interface SplitTransfer {
  from: string
  to: string
  fromName: string
  toName: string
  amountTwd: number
}

/** 結算：最少筆數的「誰給誰多少」（欠最多的先還給被欠最多的）；1 元以下的零頭不列 */
export function settleUp(book: SplitBook): SplitTransfer[] {
  const balances = splitBalances(book)
  const debtors = balances.filter((b) => b.netTwd < 0).map((b) => ({ ...b, left: -b.netTwd })).sort((x, y) => y.left - x.left)
  const creditors = balances.filter((b) => b.netTwd > 0).map((b) => ({ ...b, left: b.netTwd })).sort((x, y) => y.left - x.left)
  const out: SplitTransfer[] = []
  let i = 0
  let j = 0
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].left, creditors[j].left)
    if (amount >= 1) {
      out.push({ from: debtors[i].memberId, to: creditors[j].memberId, fromName: debtors[i].name, toName: creditors[j].name, amountTwd: amount })
    }
    debtors[i].left -= amount
    creditors[j].left -= amount
    if (debtors[i].left < 1) i++
    if (creditors[j].left < 1) j++
  }
  return out
}

/** 整本總花費（台幣） */
export function splitTotalTwd(book: SplitBook): number {
  return Math.round(book.expenses.reduce((sum, e) => sum + expenseTwd(book, e), 0))
}
