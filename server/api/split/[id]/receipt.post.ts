// 收據辨識：要帶分帳金鑰（有帳本連結的人才能用，避免被拿去刷 AI 額度）。
// 照片只在這次請求裡用，不存；只回品名（中文＋原文）、金額、總額。
import { readBody } from 'h3'
import { parseImageDataUrl } from '~/utils/bookingImport'
import { RECEIPT_EXTRACT_PROMPT, sanitizeReceiptExtract } from '~/utils/receiptImport'
import { enforceRateLimit } from '~/server/utils/rateLimit'
import { geminiJsonFromImages } from '~/server/utils/geminiImage'
import { requireSplitEditor, splitKeyFrom } from '~/server/utils/splitBookStore'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  enforceRateLimit(event, 'parse-receipt', 10, 60 * 1000)
  await requireSplitEditor(event, String(getRouterParam(event, 'id') || ''), splitKeyFrom(event))
  const body = await readBody<{ image?: unknown }>(event).catch(() => null)
  const image = parseImageDataUrl(body?.image)
  if (!image) return { extract: null, source: 'bad-image' }
  const result = await geminiJsonFromImages(event, [image], RECEIPT_EXTRACT_PROMPT, 'parse-receipt')
  if (!result.ok) return { extract: null, source: result.source }
  return { extract: sanitizeReceiptExtract(result.raw), source: 'gemini' }
})
