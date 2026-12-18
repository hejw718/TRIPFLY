// 訂位截圖匯入：把機票／訂房確認截圖交給 Gemini 讀出航班與住宿。
// 截圖只在這次請求裡用來辨識：不存 KV、不寫 log。回傳一律經 sanitizeBookingExtract 驗證，
// 只留格式正確的欄位，且不含姓名、訂位代號等個資（提示也要求模型不要回）。
import { readBody } from 'h3'
import { BOOKING_EXTRACT_PROMPT, parseImageDataUrl, sanitizeBookingExtract } from '~/utils/bookingImport'
import { geminiResponseText } from '~/utils/aiJson'
import { enforceRateLimit, reserveAiQuota } from '~/server/utils/rateLimit'

const MAX_IMAGES = 3

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'parse-booking', 10, 60 * 1000)
  const body = await readBody<{ images?: unknown[] }>(event).catch(() => null)
  const list = Array.isArray(body?.images) ? body!.images : []
  if (!list.length) return { extract: null, source: 'empty' }
  if (list.length > MAX_IMAGES) return { extract: null, source: 'too-many' }
  const images = list.map(parseImageDataUrl)
  if (images.some((x) => !x)) return { extract: null, source: 'bad-image' }

  const cfEnv = (event?.context as any)?.cloudflare?.env || {}
  const apiKey = String(cfEnv.GEMINI_API_KEY || (globalThis as any).process?.env?.GEMINI_API_KEY || '').trim()
  if (!apiKey) return { extract: null, source: 'no-key' }
  if (!(await reserveAiQuota(event, 'parse-booking'))) return { extract: null, source: 'rate-limited' }
  const model = String(cfEnv.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim()

  let raw: unknown = null
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 30000)
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{
            parts: [
              ...images.map((img) => ({ inlineData: { mimeType: img!.mimeType, data: img!.data } })),
              { text: BOOKING_EXTRACT_PROMPT }
            ]
          }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0 }
        }),
        signal: controller.signal
      }
    ).finally(() => clearTimeout(timer))
    if (!res.ok) {
      await res.text().catch(() => '')
      return { extract: null, source: 'gemini-error', status: res.status }
    }
    const text = geminiResponseText(await res.json()).trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
    raw = JSON.parse(text || 'null')
  } catch {
    return { extract: null, source: 'gemini-error' }
  }

  return { extract: sanitizeBookingExtract(raw), source: 'gemini' }
})
