// 貼上網路行程：把使用者貼的行程文字交給 Gemini 依天整理成站點清單。
// 文字只在這次請求裡用：不存 KV、不寫 log。回傳一律經 sanitizeRouteTextExtract 驗證。
// 定位不在這裡做（一篇可能二三十站，一次請求查完會超過 Workers 子請求上限），由前端逐站呼叫 /api/geocode。
import { readBody } from 'h3'
import { ROUTE_TEXT_LIMITS, ROUTE_TEXT_OWN_PROMPT, ROUTE_TEXT_PROMPT, sanitizeRouteTextExtract } from '~/utils/routeTextImport'
import { geminiResponseText } from '~/utils/aiJson'
import { enforceRateLimit, reserveAiQuota } from '~/server/utils/rateLimit'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'parse-route-text', 10, 60 * 1000)
  const body = await readBody<{ text?: unknown; mode?: unknown }>(event).catch(() => null)
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  // own：貼自己排好的行程（住宿、航班、交通段都要）；其他值一律當貼別人的攻略
  const mode = body?.mode === 'own' ? 'own' : 'guide'
  if (!text) return { extract: null, source: 'empty' }
  if (text.length > ROUTE_TEXT_LIMITS.maxChars) return { extract: null, source: 'too-long' }

  const cfEnv = (event?.context as any)?.cloudflare?.env || {}
  const apiKey = String(cfEnv.GEMINI_API_KEY || (globalThis as any).process?.env?.GEMINI_API_KEY || '').trim()
  if (!apiKey) return { extract: null, source: 'no-key' }
  if (!(await reserveAiQuota(event, 'parse-route-text'))) return { extract: null, source: 'rate-limited' }
  const model = String(cfEnv.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim()

  let raw: unknown = null
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 45000)
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${mode === 'own' ? ROUTE_TEXT_OWN_PROMPT : ROUTE_TEXT_PROMPT}${text}` }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0 }
        }),
        signal: controller.signal
      }
    ).finally(() => clearTimeout(timer))
    if (!res.ok) {
      await res.text().catch(() => '')
      return { extract: null, source: 'gemini-error', status: res.status }
    }
    const out = geminiResponseText(await res.json()).trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
    raw = JSON.parse(out || 'null')
  } catch {
    return { extract: null, source: 'gemini-error' }
  }

  const extract = sanitizeRouteTextExtract(raw, mode)
  return { extract, source: extract ? 'gemini' : 'nothing' }
})
