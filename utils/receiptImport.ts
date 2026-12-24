// 收據辨識：把收據照片交給 Gemini 讀出每一項（品名翻成繁體中文、保留原文）與總額。
// 照片只在那次請求裡用來辨識，不存；回傳一律經 sanitizeReceiptExtract 整理，只留品名、金額。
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
  return out
}

/** 給 Gemini 的指示：只要品項和金額，不要個資 */
export const RECEIPT_EXTRACT_PROMPT = `這是台灣旅客在國外（或台灣）拿到的收據照片，可能是日文、韓文、英文或其他語言。請讀出每一個購買品項，只回 JSON 物件，不要其他文字：
{"currency":"收據幣別 ISO 4217 三碼，例如 JPY、KRW；看不出來就留空字串","items":[{"name":"品名翻成台灣常用的繁體中文，簡短好懂，例如 辣炒年糕、生啤酒","original":"收據上的原文品名","amount":"這一項的金額（數量×單價後的小計，數字，不要貨幣符號）"}],"total":"實際付款總額（含稅、服務費、折扣後的最後金額，數字）"}
規則：
- 稅金、服務費、折扣、找零、付款方式、小計這類不是商品的行不要放進 items，只反映在 total。
- 同一品項買多份就寫一行，金額用小計。
- 不要回傳店家電話、地址、統編、卡號、會員編號、收銀員姓名等任何個人或付款資料。
- 看不清楚的字照最可能的意思翻，不要編造不存在的品項。`
