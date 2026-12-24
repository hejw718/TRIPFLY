// 訂位截圖匯入：把機票／訂房確認截圖交給 Gemini 讀出航班與住宿。
// 截圖只在這次請求裡用來辨識：不存 KV、不寫 log。回傳一律經 sanitizeBookingExtract 驗證，
// 只留格式正確的欄位，且不含姓名、訂位代號等個資（提示也要求模型不要回）。
import { readBody } from 'h3'
import { BOOKING_EXTRACT_PROMPT, parseImageDataUrl, sanitizeBookingExtract } from '~/utils/bookingImport'
import { enforceRateLimit } from '~/server/utils/rateLimit'
import { geminiJsonFromImages } from '~/server/utils/geminiImage'

const MAX_IMAGES = 3

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'parse-booking', 10, 60 * 1000)
  const body = await readBody<{ images?: unknown[] }>(event).catch(() => null)
  const list = Array.isArray(body?.images) ? body!.images : []
  if (!list.length) return { extract: null, source: 'empty' }
  if (list.length > MAX_IMAGES) return { extract: null, source: 'too-many' }
  const images = list.map(parseImageDataUrl)
  if (images.some((x) => !x)) return { extract: null, source: 'bad-image' }

  const result = await geminiJsonFromImages(event, images as { mimeType: string; data: string }[], BOOKING_EXTRACT_PROMPT, 'parse-booking')
  if (!result.ok) return { extract: null, source: result.source, status: result.status }
  return { extract: sanitizeBookingExtract(result.raw), source: 'gemini' }
})
