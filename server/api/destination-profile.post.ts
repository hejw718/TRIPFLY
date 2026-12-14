// 內建目的地名單查不到時（例如「希臘」），請 Gemini 查時區、主要國際機場、國家與幣別。
// 回傳一律經 sanitizeDestinationLookup 驗證：時區要是有效 IANA、機場代碼要是 3 碼，
// 不合格就回 null，前端維持「待確認」，不會套錯。結果快取在 TRIPS_KV，同目的地下次直接用。
import { readBody } from 'h3'
import { isKnownDestination, sanitizeDestinationLookup } from '~/utils/destination'
import { enforceRateLimit, reserveAiQuota } from '~/server/utils/rateLimit'

function normalizeKey(raw: string) {
  return raw.trim().toLowerCase().replace(/[\s・·\-_]+/g, '')
}

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'destination-profile', 30, 60 * 1000)
  const body = await readBody<{ destination?: string }>(event).catch(() => null)
  const destination = String(body?.destination || '').trim().slice(0, 40)
  if (!destination) return { lookup: null, source: 'empty' }
  // 名單本來就查得到的不用問 AI
  if (isKnownDestination(destination)) return { lookup: null, source: 'known' }

  const cfEnv = (event?.context as any)?.cloudflare?.env || {}
  const kv = cfEnv.TRIPS_KV
  const cacheKey = `destination-profile:v1:${normalizeKey(destination)}`
  if (kv) {
    try {
      const cached = await kv.get(cacheKey, 'json')
      const lookup = cached ? sanitizeDestinationLookup(cached, destination) : null
      if (lookup) return { lookup, source: 'cache' }
    } catch {
      // 快取讀失敗就往下查
    }
  }

  const apiKey = String(cfEnv.GEMINI_API_KEY || (globalThis as any).process?.env?.GEMINI_API_KEY || '').trim()
  if (!apiKey) return { lookup: null, source: 'no-key' }
  if (!(await reserveAiQuota(event, 'destination-profile'))) return { lookup: null, source: 'rate-limited' }
  const model = String(cfEnv.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim()

  const prompt = `台灣旅客要去「${destination}」旅行。請回傳這個目的地的基本資料，只回 JSON 物件，不要其他文字：
{"label":"目的地的繁體中文名稱（國家或城市）","country":"所屬國家的繁體中文名稱","iana":"IANA 時區，例如 Europe/Athens","airportCode":"台灣旅客最常抵達的主要國際機場 IATA 三碼","airportName":"該機場的繁體中文名稱","currencyCode":"ISO 4217 幣別代碼","currencyLabel":"幣別的繁體中文名稱，例如 歐元","rateToTwd":1 單位當地幣約等於多少新台幣（數字）}
如果「${destination}」不是真實存在的國家或城市，回 {"label":""}。不確定的欄位填空字串，不要編造。`

  let raw: unknown = null
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15000)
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
      return { lookup: null, source: 'gemini-error', status: res.status }
    }
    const data: any = await res.json()
    raw = JSON.parse(data?.candidates?.[0]?.content?.parts?.[0]?.text || 'null')
  } catch {
    return { lookup: null, source: 'gemini-error' }
  }

  const lookup = sanitizeDestinationLookup(raw, destination)
  if (!lookup) return { lookup: null, source: 'not-found' }
  if (kv) {
    try {
      await kv.put(cacheKey, JSON.stringify(lookup))
    } catch {
      // 快取寫失敗不影響回傳
    }
  }
  return { lookup, source: 'gemini' }
})
