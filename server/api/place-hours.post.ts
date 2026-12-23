// 自訂／AI 城市地點營業時間：Gemini flash-lite 查詢，結果快取 KV。
// 內建景點用人工資料不走這裡。社群驗證過的快取不被 AI 重查覆蓋。
// 顯示端必須標「營業時間參考，出發前建議確認」。
import { cleanOpenHours, isKoreanMonthlyClosedStore, MONTHLY_CLOSED_NOTE } from '~/utils/openHours'
import { enforceRateLimit, reserveAiQuota } from '~/server/utils/rateLimit'

export interface PlaceHoursRecord {
  openHours: string
  source: 'ai' | 'community'
  updatedAt: string
}

export function placeHoursKey(name: string, lat?: number, lng?: number) {
  const norm = name.trim().toLowerCase().replace(/[\s・·\-_()（）]+/g, '')
  const coord = lat != null && lng != null ? `:${lat.toFixed(3)},${lng.toFixed(3)}` : ''
  return `place-hours:v2:${norm}${coord}`
}

export function formatHoursText(h: {
  open?: string
  close?: string
  closedDays?: string[]
  is24h?: boolean
  closedPermanently?: boolean
}): string {
  if (h.closedPermanently) return '已歇業'
  if (h.is24h) return '24 小時營業'
  if (!h.open || !h.close) return ''
  const closed = (h.closedDays || []).filter(Boolean)
  const suffix = closed.length ? `，週${closed.join('、週')}公休` : ''
  return `${h.open}–${h.close}${suffix}`
}

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'place-hours', 120, 60 * 1000)
  const body = await readBody<{ name?: string; cityName?: string; country?: string; lat?: number; lng?: number }>(event).catch(() => null)
  const name = String(body?.name || '').trim().slice(0, 80)
  if (!name) return { openHours: '', source: 'empty' }

  const cfEnv = (event?.context as any)?.cloudflare?.env || {}
  const kv = cfEnv.TRIPS_KV
  const cacheKey = placeHoursKey(name, body?.lat, body?.lng)

  if (kv) {
    try {
      const cached = (await kv.get(cacheKey, 'json')) as PlaceHoursRecord | null
      if (cached?.openHours) return { openHours: cleanOpenHours(cached.openHours), source: cached.source }
    } catch { /* 往下查 */ }
  }

  const apiKey = cfEnv.GEMINI_API_KEY
  if (!apiKey) return { openHours: '', source: 'no-key' }
  if (!(await reserveAiQuota(event, 'place-hours'))) return { openHours: '', source: 'rate-limited' }
  const model = cfEnv.GEMINI_MODEL || 'gemini-3.5-flash-lite'
  const placeDesc = [name, body?.cityName, body?.country].filter(Boolean).join('，')
  const prompt = `查詢這個地點的營業時間：「${placeDesc}」。只回 JSON，不要其他文字：{"open":"HH:MM","close":"HH:MM","closedDays":["二"],"is24h":false,"closedPermanently":false,"known":true}。closedDays 用一二三四五六日表示每週固定公休日。重要：韓國大型超市／百貨（樂天超市 Lotte Mart、emart、Homeplus、樂天百貨、新世界百貨、現代百貨等）是每月固定日期公休、不是每週公休，closedDays 必須回空陣列，不要把每月公休推論成星期幾公休。一般地點不確定每週公休日也不要猜，closedDays 回空陣列。24 小時營業 is24h=true。已歇業 closedPermanently=true。不確定就 known=false，不要編造。`

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        // 金鑰放 header，不放網址（網址容易被記進 log）
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0 }
        })
      }
    )
    if (!res.ok) return { openHours: '', source: 'gemini-error' }
    const data: any = await res.json()
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
    const parsed = JSON.parse(text)
    if (!parsed?.known) return { openHours: '', source: 'unknown' }
    // 韓國超市／百貨每月公休：就算 AI 回了 closedDays 也不採信，改標每月公休提示
    const monthlyClosed = isKoreanMonthlyClosedStore(name)
    const base = formatHoursText(monthlyClosed ? { ...parsed, closedDays: [] } : parsed)
    const openHours = monthlyClosed && base && !base.includes(MONTHLY_CLOSED_NOTE)
      ? `${base}（${MONTHLY_CLOSED_NOTE}）`
      : base
    if (!openHours) return { openHours: '', source: 'unknown' }
    if (kv) {
      const record: PlaceHoursRecord = { openHours, source: 'ai', updatedAt: new Date().toISOString() }
      await kv.put(cacheKey, JSON.stringify(record)).catch(() => {})
    }
    return { openHours, source: 'ai' }
  } catch {
    return { openHours: '', source: 'error' }
  }
})
