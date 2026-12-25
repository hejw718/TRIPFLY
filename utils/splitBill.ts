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
export const SPLIT_MAX_REPAYMENTS = 200
export const SPLIT_MAX_SHARE = 99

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
  /** 不平均分：每個人幾份（沒寫的算 1 份）；沒有＝平均分。有逐項時不用 */
  shares?: Record<string, number>
  /** 收據逐項：有的話照每項的人分，稅／服務費／折扣（總額和各項合計的差）按各人小計比例攤 */
  items?: SplitItem[]
  /** 誰記的（記帳的人有認領身分才有）：旅伴打開時提醒「阿花新增了 2 筆」 */
  addedBy?: string
  /** 消費日期 YYYY-MM-DD（收據上的日期或記帳當天；舊帳沒有就看 createdAt） */
  date?: string
  createdAt: string
}

/** 照結算建議轉帳後按「已還」記下來（台幣）：from 還給 to，只影響誰欠誰，不算花費 */
export interface SplitRepayment {
  id: string
  from: string
  to: string
  amountTwd: number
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
  repayments: SplitRepayment[]
  updatedAt: string
}

const cleanText = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : ''

const ID_RE = /^[a-z]{1,4}-[a-z0-9]{4,24}$/

export function newSplitId(prefix: 'm' | 'e' | 'r'): string {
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

/** 份數整理：只留分到的人、1～99 的整數，沒寫的補 1；大家都 1 份就是平均分（回 undefined） */
function cleanShares(v: unknown, among: string[]): Record<string, number> | undefined {
  if (!v || typeof v !== 'object') return undefined
  const raw = v as Record<string, unknown>
  const out: Record<string, number> = {}
  for (const m of among) {
    const n = Math.round(Number(raw[m] ?? 1))
    out[m] = Number.isFinite(n) ? Math.min(SPLIT_MAX_SHARE, Math.max(1, n)) : 1
  }
  return among.some((m) => out[m] !== 1) ? out : undefined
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
    repayments: [],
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
      const shares = items ? undefined : cleanShares(x.shares, among)
      if (shares) expense.shares = shares
      if (typeof x.addedBy === 'string' && memberIds.has(x.addedBy)) expense.addedBy = x.addedBy
      const date = cleanDate(x.date)
      if (date) expense.date = date
      return expense
    })
    .filter((e): e is SplitExpense => Boolean(e))
    .slice(0, SPLIT_MAX_EXPENSES)
  book.repayments = (Array.isArray(r.repayments) ? r.repayments : [])
    .map((p) => {
      const x = (p || {}) as Record<string, unknown>
      const id = typeof x.id === 'string' && ID_RE.test(x.id) ? x.id : ''
      const from = typeof x.from === 'string' && memberIds.has(x.from) ? x.from : ''
      const to = typeof x.to === 'string' && memberIds.has(x.to) ? x.to : ''
      const amount = cleanAmount(x.amountTwd)
      if (!id || !from || !to || from === to || amount === null) return null
      return { id, from, to, amountTwd: Math.round(amount), createdAt: typeof x.createdAt === 'string' ? x.createdAt.slice(0, 30) : new Date(0).toISOString() }
    })
    .filter((p): p is SplitRepayment => Boolean(p && p.amountTwd > 0))
    .slice(-SPLIT_MAX_REPAYMENTS)
  if (typeof r.updatedAt === 'string') book.updatedAt = r.updatedAt.slice(0, 30)
  return book
}

export type SplitItemInput = { name: string; original?: string; amount: number | string; among: string[] }

export type SplitAction =
  | { action: 'setInfo'; title?: string; rateToTwd?: number }
  | { action: 'addMember'; name: string }
  | { action: 'renameMember'; memberId: string; name: string }
  | { action: 'removeMember'; memberId: string }
  | { action: 'addExpense'; title?: string; amount: number | string; currency: 'local' | 'TWD'; paidBy: string; among: string[]; items?: SplitItemInput[]; shares?: Record<string, number>; date?: string; addedBy?: string }
  | { action: 'updateExpense'; expenseId: string; title?: string; amount: number | string; currency: 'local' | 'TWD'; paidBy: string; among: string[]; items?: SplitItemInput[]; shares?: Record<string, number>; date?: string; addedBy?: string }
  | { action: 'removeExpense'; expenseId: string }
  | { action: 'repay'; from: string; to: string; amountTwd: number }
  | { action: 'undoRepay'; repayId: string }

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
    const shares = items ? undefined : cleanShares(a.shares, among)
    if (shares) expense.shares = shares
    if (typeof a.addedBy === 'string' && memberIds.has(a.addedBy)) expense.addedBy = a.addedBy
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
        // 已經結清的帳本不讓改匯率：花費會照新匯率重算，還款已經是台幣數字不變，
        // 兩邊一錯開，大家就又互相欠錢了。錢已經付了，結清就是結清。
        if (rate !== book.rateToTwd && book.localCode !== 'TWD' && isSplitSettled(book)) {
          return fail('這本帳已經結清了，改匯率會讓大家又互相欠錢。真的要改，先到結算那裡把一筆「已還」取消。', 409)
        }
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
      if (book.expenses.some((e) => e.paidBy === id || e.among.includes(id as string)) || book.repayments.some((p) => p.from === id || p.to === id)) {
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
      // 改帳不換記帳人（提醒只看新增的）
      const prev = book.expenses[idx]
      book.expenses[idx] = { ...e, id: prev.id, createdAt: prev.createdAt }
      if (prev.addedBy) book.expenses[idx].addedBy = prev.addedBy
      else delete book.expenses[idx].addedBy
      break
    }
    case 'removeExpense': {
      book.expenses = book.expenses.filter((x) => x.id !== a.expenseId)
      break
    }
    case 'repay': {
      const from = typeof a.from === 'string' && memberIds.has(a.from) ? a.from : ''
      const to = typeof a.to === 'string' && memberIds.has(a.to) ? a.to : ''
      const amount = cleanAmount(a.amountTwd)
      if (!from || !to || from === to) return fail('找不到這兩個人，可能被刪掉了。', 404)
      if (amount === null || Math.round(amount) < 1) return fail('金額要大於 0。')
      if (book.repayments.length >= SPLIT_MAX_REPAYMENTS) return fail(`最多記 ${SPLIT_MAX_REPAYMENTS} 筆還款。`)
      book.repayments.push({ id: newSplitId('r'), from, to, amountTwd: Math.round(amount), createdAt: new Date().toISOString() })
      break
    }
    case 'undoRepay': {
      book.repayments = book.repayments.filter((p) => p.id !== a.repayId)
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
 * 沒逐項：平均分（有份數就照份數）。有逐項：每項照那幾個人平分，總額跟各項合計的差（稅、服務費、折扣）按各人小計比例攤。
 */
export function expenseShares(e: Pick<SplitExpense, 'amount' | 'among' | 'items' | 'shares'>): Map<string, number> {
  const out = new Map<string, number>()
  const itemsSum = (e.items || []).reduce((sum, it) => sum + it.amount, 0)
  if (!e.items?.length || itemsSum <= 0) {
    // 平均分，或照份數分（沒寫的算 1 份）
    const weight = (m: string) => e.shares?.[m] ?? 1
    const totalWeight = e.among.reduce((sum, m) => sum + weight(m), 0)
    for (const m of e.among) out.set(m, (out.get(m) || 0) + (e.amount * weight(m)) / totalWeight)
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

/**
 * 小數金額分配成整數，合計完全等於 round(總額)：最大餘額法。
 * 各自 Math.round 的話，3 人平分 1000 會變成 333×3 = 999，
 * 而結算圖片上的總花費寫 1000——整組旅伴都會看到對不起來。
 * 金額都是非負數，所以要補的餘數一定落在 0〜n。
 */
function allocateRounded(exact: number[]): number[] {
  const target = Math.round(exact.reduce((sum, v) => sum + v, 0))
  const out = exact.map((v) => Math.floor(v))
  let rest = target - out.reduce((sum, v) => sum + v, 0)
  const byFrac = exact.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((x, y) => y.frac - x.frac)
  for (let k = 0; k < byFrac.length && rest > 0; k++, rest--) out[byFrac[k].i] += 1
  return out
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
  // 已還的錢只影響誰欠誰：還錢的人少欠、收錢的人少收
  const repaid = new Map<string, number>()
  for (const r of book.repayments) {
    repaid.set(r.from, (repaid.get(r.from) || 0) + r.amountTwd)
    repaid.set(r.to, (repaid.get(r.to) || 0) - r.amountTwd)
  }
  // 先算精確值再一起分配，不要各自 round（見 allocateRounded）。
  // 還款本來就是整數，一筆還款對 from 加、對 to 減，全員加總恆為 0。
  const ids = book.members.map((m) => m.id)
  const paidTwd = allocateRounded(ids.map((id) => paid.get(id) || 0))
  const shareTwd = allocateRounded(ids.map((id) => share.get(id) || 0))
  return book.members.map((m, i) => ({
    memberId: m.id,
    name: m.name,
    paidTwd: paidTwd[i],
    shareTwd: shareTwd[i],
    netTwd: paidTwd[i] - shareTwd[i] + Math.round(repaid.get(m.id) || 0)
  }))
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

/** 已結清：有記帳、而且照建議都還完了（或本來就打平） */
export function isSplitSettled(book: SplitBook): boolean {
  return book.expenses.length > 0 && settleUp(book).length === 0
}

export function localYmd(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 這筆算哪一天：有填日期用日期，舊帳用記帳時間（這台裝置的時區） */
export function expenseDate(e: Pick<SplitExpense, 'date' | 'createdAt'>): string {
  if (e.date) return e.date
  const t = Date.parse(e.createdAt)
  return Number.isFinite(t) && t > 0 ? localYmd(new Date(t)) : ''
}

/** 「小明 阿花,大雄」→ 名字清單（去重、最多 20 人）；建帳本的輸入框共用 */
export function parseMemberNames(text: string): string[] {
  return [...new Set(text.split(/[\s,，、]+/).map((n) => cleanText(n, SPLIT_NAME_MAX)).filter(Boolean))].slice(0, SPLIT_MAX_MEMBERS)
}

/** 開新帳本（獨立開或從行程開）：基本資料＋一開始就加入的人 */
export function newSplitBookWithMembers(body: Record<string, unknown>): SplitBook {
  let book = emptySplitBook(body as never)
  for (const name of Array.isArray(body.members) ? body.members.slice(0, SPLIT_MAX_MEMBERS) : []) {
    const r = applySplitAction(book, { action: 'addMember', name })
    if (r.ok) book = r.book
  }
  return book
}
