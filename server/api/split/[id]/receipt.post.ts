// 收據辨識：要帶分帳金鑰（有帳本連結的人才能用，避免被拿去刷 AI 額度）。
// 照片只在這次請求裡用，不存；只回品名（中文＋原文）、金額、總額。
import { readBody } from 'h3'
import { parseImageDataUrl } from '~/utils/bookingImport'
import { RECEIPT_EXTRACT_PROMPT, sanitizeReceiptExtract } from '~/utils/receiptImport'
import { enforceRateLimit } from '~/server/utils/rateLimit'
import { geminiJsonFromImages } from '~/server/utils/geminiImage'
import { requireSplitEditor, splitKeyFrom } from '~/server/utils/splitBookStore'

const MAX_IMAGES = 4

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  enforceRateLimit(event, 'parse-receipt', 10, 60 * 1000)
  await requireSplitEditor(event, String(getRouterParam(event, 'id') || ''), splitKeyFrom(event))
  // 長收據可以分段拍，一次最多 4 張當同一張收據
  const body = await readBody<{ images?: unknown[] }>(event).catch(() => null)
  const list = Array.isArray(body?.images) ? body!.images : []
  if (!list.length) return { extract: null, source: 'bad-image' }
  if (list.length > MAX_IMAGES) return { extract: null, source: 'too-many' }
  const images = list.map(parseImageDataUrl)
  if (images.some((x) => !x)) return { extract: null, source: 'bad-image' }
  const result = await geminiJsonFromImages(event, images as { mimeType: string; data: string }[], RECEIPT_EXTRACT_PROMPT, 'parse-receipt')
  if (!result.ok) return { extract: null, source: result.source }
  return { extract: sanitizeReceiptExtract(result.raw), source: 'gemini' }
})
