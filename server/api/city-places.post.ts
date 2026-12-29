// 自訂城市自動景點：Gemini 負責「挑」知名景點與餐廳，
// 地圖 API 負責驗證座標，查不到或離城市太遠的直接丟掉，不讓編造的位置進去。
// 結果快取在 TRIPS_KV，同城市下次直接用。沒設 GEMINI_API_KEY 時回空清單，
// 前端維持空白行程，不會壞。
import { enforceRateLimit, reserveAiQuota } from '~/server/utils/rateLimit'
import { geminiResponseText, parseAiJsonArray } from '~/utils/aiJson'
interface AiPlaceDraft {
  name: string
  localName: string
  kind: 'sight' | 'restaurant'
  stayMinutes: number
  mealTags?: string[]
  summary: string
  lat?: number
  lng?: number
}

function normalizeKey(raw: string) {
  return raw.trim().toLowerCase().replace(/[\s・·\-_]+/g, '')
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(lat2 - lat1)
  const dLng = rad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

async function geocodeOne(query: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = new URL('https://nominatim.openstreetmap.org/search')
    url.searchParams.set('format', 'json')
    url.searchParams.set('limit', '1')
    url.searchParams.set('q', query)
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SmoothWay/1.0 (tripfly.pages.dev)' }
    })
    if (!res.ok) return null
    const data = (await res.json()) as Array<{ lat: string; lon: string }>
    if (!data.length) return null
    return { lat: Number(data[0].lat), lng: Number(data[0].lon) }
  } catch {
    return null
  }
}

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'city-places', 20, 60 * 1000)
  const body = await readBody<{ destination?: string }>(event).catch(() => null)
  const destination = String(body?.destination || '').trim().slice(0, 40)
  if (!destination) return { places: [], source: 'empty' }

  const cfEnv = (event?.context as any)?.cloudflare?.env || {}
  const kv = cfEnv.TRIPS_KV
  const cacheKey = `city-places:v7:${normalizeKey(destination)}`

  if (kv) {
    try {
      const cached = await kv.get(cacheKey, 'json')
      if (cached?.places?.length) return { places: cached.places, source: 'cache' }
    } catch {
      // 快取讀失敗就往下生成
    }
  }

  const apiKey = String(cfEnv.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim()
  if (!apiKey) return { places: [], source: 'no-key' }
  if (!(await reserveAiQuota(event, 'city-places'))) return { places: [], source: 'rate-limited' }
  const primaryModel = String(cfEnv.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim()
  // 主模型偶發 503 過載或 429／逾時時，自動切備援模型重試，避免自訂國家產出 0 站空白行程
  const candidateModels = [...new Set([primaryModel, 'gemini-2.5-flash-lite', 'gemini-2.5-flash'])]

  const prompt = `你是旅遊編輯。請列出「${destination}」最值得去的景點與知名餐廳，給第一次去的台灣旅客。
要求：
- 景點 18 個、餐廳 12 家，都是真實存在且知名的，不要編造。景點要涵蓋市區小站與郊區大景點，停留時間照實估（主題樂園 300–420 分鐘、大景點 180–300 分鐘、市區小站 30–90 分鐘）。
- 景點一定要包含這個城市最具代表性的經典地標（城堡、展望塔、代表性神社寺廟等，第一次去必看的那幾個）。
- 不要列車站、機場、巴士總站這類交通站當景點（除非本身就是知名觀光地）。
- 餐廳要是當地有名、遊客會專程去的店，不要泛稱商圈。
- 只回 JSON 陣列，不要其他文字。每筆格式：
{"name":"繁體中文名稱","localName":"當地語言或英文名稱","kind":"sight 或 restaurant","stayMinutes":建議停留分鐘數,"openHours":"營業時間 HH:MM-HH:MM，不確定填空字串","mealTags":["早餐","午餐","晚餐"]（餐廳才填）,"summary":"一句話介紹","tips":"實用提醒如需先訂位/排隊久/只收現金，沒有填空字串","bookingUrl":"官方訂位網址，不確定填空字串，不要編造","lat":緯度,"lng":經度}`

  let drafts: AiPlaceDraft[] = []
  let truncated = false
  let lastError: Record<string, any> = { places: [], source: 'gemini-error' }

  for (let i = 0; i < candidateModels.length; i++) {
    const model = candidateModels[i]
    if (i > 0) await new Promise((r) => setTimeout(r, 400))
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), i === 0 ? 20000 : 18000)
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            // 30 筆中文資料很長，放寬輸出上限，避免回到一半被截斷
            generationConfig: { responseMimeType: 'application/json', temperature: 0.4, maxOutputTokens: 16384 }
          }),
          signal: controller.signal
        }
      )
      if (!res.ok) {
        await res.text().catch(() => '')
        lastError = { places: [], source: 'gemini-error', status: res.status }
        // 400/401/403 屬設定或權限錯誤，不必重試其他模型
        if (res.status === 400 || res.status === 401 || res.status === 403) break
        continue
      }
      const data: any = await res.json()
      const parsed = parseAiJsonArray(geminiResponseText(data))
      if (!parsed || !parsed.items.length) {
        lastError = {
          places: [],
          source: 'gemini-parse-error',
          finishReason: String(data?.candidates?.[0]?.finishReason || data?.promptFeedback?.blockReason || '')
        }
        continue
      }
      drafts = parsed.items as AiPlaceDraft[]
      truncated = parsed.truncated
      break
    } catch (err: any) {
      lastError = { places: [], source: err?.name === 'AbortError' ? 'gemini-timeout' : 'gemini-fetch-error' }
    } finally {
      clearTimeout(timer)
    }
  }
  if (!drafts.length) return lastError

  // 座標由 Gemini 直接給（逐一查地圖太慢），用全體中位數當城市中心驗證：
  // 離中心超過 100km 的視為給錯座標丟掉；沒給座標的才查地圖補
  const withCoord = drafts.filter(
    (d) => Number.isFinite(d?.lat) && Number.isFinite(d?.lng) && Math.abs(d.lat!) <= 90 && Math.abs(d.lng!) <= 180
  )
  const median = (xs: number[]) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)]
  const center = withCoord.length
    ? { lat: median(withCoord.map((d) => d.lat!)), lng: median(withCoord.map((d) => d.lng!)) }
    : await geocodeOne(destination)
  const places: any[] = []
  for (const draft of drafts.slice(0, 32)) {
    if (!draft?.name) continue
    let coord =
      Number.isFinite(draft.lat) && Number.isFinite(draft.lng)
        ? { lat: draft.lat!, lng: draft.lng! }
        : null
    if (!coord && draft.localName) {
      coord = await geocodeOne(`${draft.localName} ${destination}`)
    }
    if (!coord) continue
    if (center && distanceKm(center.lat, center.lng, coord.lat, coord.lng) > 100) continue
    // AI 偶爾給兩站同一組座標，排進行程會變成 0 分 0km 段＋未定位警告；
    // 與已接受站座標幾乎重疊（30 公尺內）的後到站直接丟掉
    if (places.some((p) => distanceKm(p.lat, p.lng, coord!.lat, coord!.lng) < 0.03)) continue
    places.push({
      id: `ai-${normalizeKey(destination)}-${places.length + 1}`,
      name: String(draft.name).slice(0, 40),
      localName: draft.localName ? String(draft.localName).slice(0, 60) : undefined,
      aiUnverified: true,
      category: draft.kind === 'restaurant' ? '知名餐廳' : '景點',
      lat: coord.lat,
      lng: coord.lng,
      stayMinutes: Math.max(30, Math.min(420, Number(draft.stayMinutes) || 90)),
      openHours: /^\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}$/.test(String((draft as any).openHours || '')) ? String((draft as any).openHours) : '',
      summary: String(draft.summary || '').slice(0, 120),
      tags: Array.isArray(draft.mealTags) ? draft.mealTags.slice(0, 3) : [],
      tips: String((draft as any).tips || '').slice(0, 120),
      bookingUrl: /^https:\/\/[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(String((draft as any).bookingUrl || '')) ? String((draft as any).bookingUrl) : ''
    })
  }

  if (kv && places.length >= 4) {
    try {
      await kv.put(cacheKey, JSON.stringify({ places, updatedAt: new Date().toISOString() }))
    } catch {
      // 快取寫失敗不影響回傳
    }
  }
  return { places, source: places.length ? 'gemini' : 'empty', ...(truncated ? { truncated: true } : {}) }
})
