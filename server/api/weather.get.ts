import { enforceRateLimit } from '~/server/utils/rateLimit'
import { compactForecastPoints, type ForecastPoint } from '~/utils/dayWeather'

// 天氣預報（挪威氣象局 MET Norway Locationforecast 2.0，免費可商用，CC BY 4.0 要標出處）。
// 隱私：只送城市層級座標（四捨五入到 0.1 度，約 10 公里），不送行程內容或使用者資料。
// 條款要求帶可識別的 User-Agent、別太常打：同一格座標在每個執行個體記憶體快取 1 小時，不寫 KV。
// https://docs.api.met.no/doc/TermsOfService
const CACHE_MS = 60 * 60 * 1000
const cache = new Map<string, { at: number; points: ForecastPoint[] }>()

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'weather', 30, 60 * 1000)
  const query = getQuery(event)
  const lat = Number(query.lat)
  const lng = Number(query.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return { ok: false, points: [] }
  }
  const rLat = lat.toFixed(1)
  const rLng = lng.toFixed(1)
  const key = `${rLat},${rLng}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_MS) return { ok: true, points: hit.points }

  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 6000)
    const res = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${rLat}&lon=${rLng}`, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'SmoothWay/1.0 (https://tripfly.pages.dev)' },
    }).finally(() => clearTimeout(timer))
    if (!res.ok) return { ok: false, points: [] }
    const points = compactForecastPoints(await res.json())
    if (cache.size > 500) cache.clear()
    cache.set(key, { at: Date.now(), points })
    return { ok: true, points }
  } catch {
    return { ok: false, points: [] }
  }
})
