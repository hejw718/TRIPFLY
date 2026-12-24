// 收據辨識：要帶分帳金鑰（有帳本連結的人才能用，避免被拿去刷 AI 額度）。
// 照片只在這次請求裡用，不存；只回品名（中文＋原文）、金額、總額。
// 一次可以好幾張照片：辨識自己分出是同一張長收據的幾段、還是不同收據，回傳每張收據一份。
import { readBody } from 'h3'
import { parseImageDataUrl } from '~/utils/bookingImport'
import { RECEIPT_EXTRACT_PROMPT, RECEIPT_MAX_PHOTOS, sanitizeReceiptExtracts } from '~/utils/receiptImport'
import { enforceRateLimit } from '~/server/utils/rateLimit'
import { geminiJsonFromImages } from '~/server/utils/geminiImage'
import { requireSplitEditor, splitKeyFrom } from '~/server/utils/splitBookStore'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  enforceRateLimit(event, 'parse-receipt', 10, 60 * 1000)
  await requireSplitEditor(event, String(getRouterParam(event, 'id') || ''), splitKeyFrom(event))
  const body = await readBody<{ images?: unknown[] }>(event).catch(() => null)
  const list = Array.isArray(body?.images) ? body!.images : []
  if (!list.length) return { extracts: [], source: 'bad-image' }
  if (list.length > RECEIPT_MAX_PHOTOS) return { extracts: [], source: 'too-many' }
  const images = list.map(parseImageDataUrl)
  if (images.some((x) => !x)) return { extracts: [], source: 'bad-image' }
  const result = await geminiJsonFromImages(event, images as { mimeType: string; data: string }[], RECEIPT_EXTRACT_PROMPT, 'parse-receipt')
  if (!result.ok) return { extracts: [], source: result.source }
  return { extracts: sanitizeReceiptExtracts(result.raw), source: 'gemini' }
})
