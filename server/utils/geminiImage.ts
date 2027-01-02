// 圖片交給 Gemini 讀成 JSON（訂位截圖、收據共用）：圖片只在這次請求裡用，不存 KV、不寫 log。
import type { H3Event } from 'h3'
import { geminiResponseText, stripCodeFence } from '~/utils/aiJson'
import { releaseAiQuota, reserveAiQuota } from '~/server/utils/rateLimit'

export type GeminiImageResult =
  | { ok: true; raw: unknown }
  | { ok: false; source: 'no-key' | 'rate-limited' | 'gemini-error'; status?: number }

export const GEMINI_IMAGE_FALLBACK_MODELS = ['gemini-2.5-flash-lite', 'gemini-2.5-flash'] as const

export async function geminiJsonFromImages(
  event: H3Event,
  images: { mimeType: string; data: string }[],
  prompt: string,
  quotaBucket: string,
  options?: { retryDelayMs?: number },
): Promise<GeminiImageResult> {
  const cfEnv = (event?.context as any)?.cloudflare?.env || {}
  const apiKey = String(cfEnv.GEMINI_API_KEY || (globalThis as any).process?.env?.GEMINI_API_KEY || '').trim()
  if (!apiKey) return { ok: false, source: 'no-key' }
  if (!(await reserveAiQuota(event, quotaBucket))) return { ok: false, source: 'rate-limited' }
  const primaryModel = String(cfEnv.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim()
  // 主模型偶發 503 過載或 429／逾時／回傳壞 JSON 時，自動切備援模型重試（同 city-places.post.ts）
  const candidateModels = [...new Set([primaryModel, ...GEMINI_IMAGE_FALLBACK_MODELS])]
  const retryDelayMs = options?.retryDelayMs ?? 400
  let lastStatus: number | undefined

  const payload = JSON.stringify({
    contents: [{
      parts: [
        ...images.map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.data } })),
        { text: prompt }
      ]
    }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0 }
  })

  for (let i = 0; i < candidateModels.length; i++) {
    const model = candidateModels[i]
    if (i > 0 && retryDelayMs > 0) await new Promise((r) => setTimeout(r, retryDelayMs))
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), i === 0 ? 25000 : 20000)
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: payload,
          signal: controller.signal
        }
      )
      if (!res.ok) {
        await res.text().catch(() => '')
        lastStatus = res.status
        // 400/401/403 屬設定或請求本身問題，換模型沒用
        if (res.status === 400 || res.status === 401 || res.status === 403) break
        continue
      }
      const text = stripCodeFence(geminiResponseText(await res.json()))
      return { ok: true, raw: JSON.parse(text || 'null') }
    } catch {
      // 逾時、網路錯誤或 JSON 解析失敗，改試下一個備援模型
    } finally {
      clearTimeout(timer)
    }
  }

  // AI 那邊全部失敗不是使用者的錯：退回每 IP 每小時額度（全站每天計數保留）
  await releaseAiQuota(event, quotaBucket)
  return { ok: false, source: 'gemini-error', ...(lastStatus ? { status: lastStatus } : {}) }
}
