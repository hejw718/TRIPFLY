// 圖片交給 Gemini 讀成 JSON（訂位截圖、收據共用）：圖片只在這次請求裡用，不存 KV、不寫 log。
import type { H3Event } from 'h3'
import { geminiResponseText } from '~/utils/aiJson'
import { reserveAiQuota } from '~/server/utils/rateLimit'

export type GeminiImageResult =
  | { ok: true; raw: unknown }
  | { ok: false; source: 'no-key' | 'rate-limited' | 'gemini-error'; status?: number }

export async function geminiJsonFromImages(
  event: H3Event,
  images: { mimeType: string; data: string }[],
  prompt: string,
  quotaBucket: string,
): Promise<GeminiImageResult> {
  const cfEnv = (event?.context as any)?.cloudflare?.env || {}
  const apiKey = String(cfEnv.GEMINI_API_KEY || (globalThis as any).process?.env?.GEMINI_API_KEY || '').trim()
  if (!apiKey) return { ok: false, source: 'no-key' }
  if (!(await reserveAiQuota(event, quotaBucket))) return { ok: false, source: 'rate-limited' }
  const model = String(cfEnv.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim()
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
              ...images.map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.data } })),
              { text: prompt }
            ]
          }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0 }
        }),
        signal: controller.signal
      }
    ).finally(() => clearTimeout(timer))
    if (!res.ok) {
      await res.text().catch(() => '')
      return { ok: false, source: 'gemini-error', status: res.status }
    }
    const text = geminiResponseText(await res.json()).trim().replace(/^```(?:json)?\s*|\s*```$/g, '')
    return { ok: true, raw: JSON.parse(text || 'null') }
  } catch {
    return { ok: false, source: 'gemini-error' }
  }
}
