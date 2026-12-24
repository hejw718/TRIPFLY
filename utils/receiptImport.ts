// 收據辨識：把收據照片交給 Gemini 讀出每一項（品名翻成繁體中文、保留原文）與總額。
// 照片只在那次請求裡用來辨識，不存；回傳一律經 sanitizeReceiptExtract 整理，只留品名、金額。
import { cleanDate } from '~/utils/bookingImport'
import { SPLIT_AMOUNT_MAX, SPLIT_ITEM_MAX, SPLIT_MAX_ITEMS } from '~/utils/splitBill'

export interface ReceiptItem {
  name: string
  original?: string
  amount: number
}

export interface ReceiptExtract {
  /** 收據幣別三碼（看得出來才有） */
  currency?: string
  items: ReceiptItem[]
  /** 實付總額（含稅、服務費、折扣後）；讀不到為 undefined */
  total?: number
  /** 收據日期 YYYY-MM-DD */
  date?: string
}

const text = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : ''

function amountOf(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v.replace(/[^\d.\-]/g, '')) : Number(v)
  if (!Number.isFinite(n) || n <= 0 || n > SPLIT_AMOUNT_MAX) return null
  return Math.round(n * 100) / 100
}

export function sanitizeReceiptExtract(raw: unknown): ReceiptExtract {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const items = (Array.isArray(r.items) ? r.items : [])
    .map((it) => {
      const x = (it || {}) as Record<string, unknown>
      const amount = amountOf(x.amount)
      const original = text(x.original, SPLIT_ITEM_MAX)
      const name = text(x.name, SPLIT_ITEM_MAX) || original
      if (amount === null || !name) return null
      const item: ReceiptItem = { name, amount }
      if (original && original !== name) item.original = original
      return item
    })
    .filter((it): it is ReceiptItem => Boolean(it))
    .slice(0, SPLIT_MAX_ITEMS)
  const out: ReceiptExtract = { items }
  const total = amountOf(r.total)
  if (total !== null) out.total = total
  const currency = typeof r.currency === 'string' ? r.currency.trim().toUpperCase() : ''
  if (/^[A-Z]{3}$/.test(currency)) out.currency = currency
  const date = cleanDate(r.date)
  if (date) out.date = date
  return out
}

/** 一次可以選好幾張照片：辨識會自己分出幾張收據 */
export const RECEIPT_MAX_PHOTOS = 8

/**
 * 整理辨識結果：{"receipts":[…]}，每張收據一份；沒有品項的丟掉。
 * 舊格式（直接一份收據）也收。
 */
export function sanitizeReceiptExtracts(raw: unknown): ReceiptExtract[] {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const list = Array.isArray(r.receipts) ? r.receipts : Array.isArray(raw) ? raw : [raw]
  return list.slice(0, RECEIPT_MAX_PHOTOS).map(sanitizeReceiptExtract).filter((x) => x.items.length > 0)
}

export interface ReceiptCurrencyFit {
  extract: ReceiptExtract
  /** 這筆要用帳本的哪個幣別；undefined＝看不出來，維持表單目前的選擇 */
  currency?: 'local' | 'TWD'
  /** 換成台幣時用的幣別和匯率（畫面上可以改匯率重算） */
  fx?: { label: string; rateToTwd: number }
  /** 查不到匯率時的提醒；沒事是空字串 */
  note: string
}

/** 收據金額照匯率換成台幣（整數，至少 1） */
export function convertReceiptToTwd(ex: ReceiptExtract, rateToTwd: number): ReceiptExtract {
  const toTwd = (n: number) => Math.max(1, Math.round(n * rateToTwd))
  return {
    ...ex,
    currency: 'TWD',
    items: ex.items.map((it) => ({ ...it, amount: toTwd(it.amount) })),
    total: ex.total === undefined ? undefined : toTwd(ex.total),
  }
}

/**
 * 收據幣別對到帳本：帳本只記「當地幣＋台幣」。收據是第三種幣別（例如台幣帳本拍到韓幣收據）時，
 * 用內建約略匯率換成台幣（畫面上可改匯率）；查不到匯率就不換、只提醒確認，不能把韓幣金額直接當台幣記。
 */
export function fitReceiptCurrency(
  ex: ReceiptExtract,
  localCode: string,
  rates: Array<{ code: string; label: string; rateToTwd: number }>,
): ReceiptCurrencyFit {
  const code = ex.currency
  if (!code) return { extract: ex, note: '' }
  if (code === 'TWD') return { extract: ex, currency: 'TWD', note: '' }
  if (code === localCode) return { extract: ex, currency: 'local', note: '' }
  const known = rates.find((r) => r.code === code)
  if (!known || !(known.rateToTwd > 0)) {
    return { extract: ex, note: `這張收據看起來是 ${code}，帳本沒有這個幣別，金額沒有換算，記之前確認一下。` }
  }
  return {
    extract: convertReceiptToTwd(ex, known.rateToTwd),
    currency: 'TWD',
    fx: { label: known.label, rateToTwd: known.rateToTwd },
    note: '',
  }
}

/** 收據帶出的帳目名稱：「烤五花肉等 3 項」 */
export function receiptTitle(items: { name: string }[]): string {
  if (!items.length) return ''
  return items.length > 1 ? `${items[0].name}等 ${items.length} 項` : items[0].name
}

/** 給 Gemini 的指示：只要品項和金額，不要個資 */
export const RECEIPT_EXTRACT_PROMPT = `這是台灣旅客在國外（或台灣）拿到的收據照片，可能是日文、韓文、英文或其他語言。照片可能不只一張，也可能一張照片裡有好幾張收據，請先分出有幾張收據：
- 同一張長收據分段拍的（同一家店、同一筆交易、內容上下接續，常常只有最後一段有總額）合併成一份，照順序接起來，上下重疊拍到的同一行只算一次。
- 不同店、或同一家店但不同筆交易（各自有自己的總額、時間或交易序號）分開，各算一份。
- 照照片順序排。
請讀出每一張收據的每一個購買品項，只回 JSON 物件，不要其他文字：
{"receipts":[收據物件, …]}
每個收據物件的格式：
{"currency":"收據幣別 ISO 4217 三碼，例如 JPY、KRW；看不出來就留空字串","items":[{"name":"品名翻成台灣常用的繁體中文，簡短好懂（20 字內）；品牌名用台灣常見寫法或保留英文，例如 Torriden 玻尿酸精華、生啤酒","original":"收據上的原文品名","amount":"這一項實際要付的金額：以收據最右邊的「金額」欄為準（常常已經是店內特價後的價格，不要用單價×數量重算），再扣掉屬於這項的折價券或優惠（例如金額欄 15,700、它的折價券 -780，就填 14920）；數字，不要貨幣符號"}],"date":"收據上的消費日期 YYYY-MM-DD；看不到就留空字串","total":"收據上印的實際付款金額，數字：真正刷卡或付現的那個數字（例如「승인금액」「クレジット」「お支払」「合計」），已經含服務費、扣掉折扣和即時退稅；照收據印的填，不要自己加減。「免税額」「Tax exemption」只是說明省了多少稅，不要拿來扣。這張收據沒拍到總額就留空字串"}
規則：
- 照片可能是斜的或彎的，右邊金額欄看起來會跟左邊品名差半行到一行。請先看懂這張收據的排版再對應：各店不同，條碼（JAN／商品編號）可能在品名上面也可能在下面，數量×單價可能另起一行；同一家店的每一項排版都一樣，用這個規律把金額、折價券對到正確的品項（折價券通常緊接在它的品項後面）。
- 收據的品名常被截斷，同一個品名出現好幾次是不同商品，每一項都要列出來，不要合併。
- 條碼、商品編號、單價欄、數量欄、「1+1」「2+1」這類促銷標示都不是品項。
- 已經扣進某一項的折價券不要再另外列；稅金、服務費、整張收據的折扣、找零、付款方式、小計這類行不要放進 items，只反映在 total。
- 很多收據會列「應稅合計／稅額」（例如 과세 합계、부가세、消費税、VAT），如果品項金額已經含稅（應稅合計＋稅額＝品項合計），稅額只是明細，不要再加進 total。
- 金額是 0 的贈品不要列。
- 同一品項買多份就寫一行，金額用小計。
- 不要回傳店家電話、地址、統編、卡號、授權碼、會員編號、收銀員姓名等任何個人或付款資料。
- 看不清楚的字照最可能的意思翻，不要編造不存在的品項。`
