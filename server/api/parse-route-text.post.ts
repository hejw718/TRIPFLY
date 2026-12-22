// 貼上網路行程：把使用者貼的行程文字交給 Gemini 依天整理成站點清單。
// 文字只在這次請求裡用：不存 KV、不寫 log。回傳一律經 sanitizeRouteTextExtract 驗證。
// 定位不在這裡做（一篇可能二三十站，一次請求查完會超過 Workers 子請求上限），由前端逐站呼叫 /api/geocode。
import { readBody } from 'h3'
import { ROUTE_TEXT_LIMITS, ROUTE_TEXT_OWN_PROMPT, ROUTE_TEXT_PROMPT, sanitizeRouteTextExtract } from '~/utils/routeTextImport'
import { geminiResponseText, withOneRetry } from '~/utils/aiJson'
import { enforceRateLimit, releaseAiQuota, reserveAiQuotaDetailed } from '~/server/utils/rateLimit'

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
  const quota = await reserveAiQuotaDetailed(event, 'parse-route-text')
  if (!quota.ok) return { extract: null, source: 'rate-limited', retryAfterSec: quota.retryAfterSec }
  const model = String(cfEnv.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim()
  const prompt = `${mode === 'own' ? ROUTE_TEXT_OWN_PROMPT : ROUTE_TEXT_PROMPT}${text}`

  // 暫時性失敗（逾時、Gemini 429/5xx、回傳格式壞掉）自動重試一次；
  // 重試共用同一次額度登記，不多扣。4xx（key 或請求本身的問題）重試沒用，直接報錯。
  const attempt = async (): Promise<
    { ok: true; value: unknown } | { ok: false; retryable: boolean; status?: number }
  > => {
    try {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 45000)
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0 }
          }),
          signal: controller.signal
        }
      ).finally(() => clearTimeout(timer))
      if (!res.ok) {
        await res.text().catch(() => '')
        return { ok: false, retryable: res.status === 429 || res.status >= 500, status: res.status }
      }
      const out = geminiResponseText(await res.json()).trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
      return { ok: true, value: JSON.parse(out || 'null') }
    } catch {
      // 連線錯誤、逾時、JSON 解析失敗都可能是暫時的
      return { ok: false, retryable: true }
    }
  }

  const result = await withOneRetry(attempt)
  if (!result.ok) {
    // AI 那邊失敗不是使用者的錯：退回每 IP 每小時額度（全站每天計數保留，成本防護不動）
    await releaseAiQuota(event, 'parse-route-text')
    return { extract: null, source: 'gemini-error', ...(result.status ? { status: result.status } : {}) }
  }

  const extract = sanitizeRouteTextExtract(result.value, mode)
  return { extract, source: extract ? 'gemini' : 'nothing' }
})
