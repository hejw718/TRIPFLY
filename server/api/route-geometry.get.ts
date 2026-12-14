import { enforceRateLimit } from '~/server/utils/rateLimit'
interface RouteGeometryCacheEntry {
  coords: [number, number][] // [lat, lng] 陣列供 Leaflet 直接繪製真實道路線
  distanceKm: number
  durationMinutes?: number
  source: 'osrm'
  updatedAt: string
}

const STORAGE_PREFIX = 'route-geo:'

async function readCacheItem(key: string): Promise<RouteGeometryCacheEntry | null> {
  try {
    const storage = useStorage('data')
    return (await storage.getItem<RouteGeometryCacheEntry>(`${STORAGE_PREFIX}${key}`)) || null
  } catch {
    return null
  }
}

async function saveCache(key: string, entry: RouteGeometryCacheEntry) {
  try {
    const storage = useStorage('data')
    await storage.setItem(`${STORAGE_PREFIX}${key}`, entry)
  } catch {
    // 略過快取寫入失敗
  }
}

// 免費免 Key 真實道路幾何路線 API（透過 OSRM 取得沿著真實街道彎曲的座標點 ＋ 永久本地快取）
export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'route-geometry', 120, 60 * 1000)
  const query = getQuery(event)
  const pointsStr = String(query.points || '').trim() // 格式："lat,lng|lat,lng|..."
  // 步行段用 foot，其餘 driving（大眾運輸由前端以 driving 近似並標示意）
  const profile = query.profile === 'foot' ? 'foot' : 'driving'

  const parsedPoints = pointsStr
    .split('|')
    .map((pair) => pair.split(',').map(Number))
    .filter(
      (pair) =>
        pair.length === 2 &&
        Number.isFinite(pair[0]) &&
        Number.isFinite(pair[1]) &&
        Math.abs(pair[0]) <= 90 &&
        Math.abs(pair[1]) <= 180
    )
    .slice(0, 25)

  if (parsedPoints.length < 2) {
    return { ok: false, coords: [] }
  }

  const cacheKey =
    `${profile}:` +
    parsedPoints.map(([lat, lng]) => `${lat.toFixed(4)},${lng.toFixed(4)}`).join('|')

  const cached = await readCacheItem(cacheKey)
  if (cached) {
    return { ok: true, cached: true, ...cached }
  }

  // OSRM 座標格式為 lng,lat;lng,lat
  const osrmPath = parsedPoints.map(([lat, lng]) => `${lng},${lat}`).join(';')
  // 多上游依序試：FOSSGIS（真 foot/car profile）→ OSRM 公開路由。
  // 2026-12-14 實測 Cloudflare 抓 router.project-osrm.org 回空，單上游不可靠。
  const fossgisProfile = profile === 'foot' ? 'routed-foot' : 'routed-car'
  const upstreams = [
    `https://routing.openstreetmap.de/${fossgisProfile}/route/v1/driving/${osrmPath}?overview=simplified&geometries=geojson`,
    `https://router.project-osrm.org/route/v1/${profile}/${osrmPath}?overview=simplified&geometries=geojson`
  ]

  for (const osrmUrl of upstreams) {
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 6000)
      const res = await fetch(osrmUrl, {
        signal: ctrl.signal,
        headers: { 'User-Agent': 'SmoothWay/1.0 (https://tripfly.pages.dev)' }
      }).finally(() => clearTimeout(timer))
      if (!res.ok) continue
      const data: any = await res.json()
      const route = data?.routes?.[0]
      const rawCoords = route?.geometry?.coordinates
      if (data?.code === 'Ok' && Array.isArray(rawCoords) && rawCoords.length > 1) {
        const leafletCoords: [number, number][] = rawCoords.map(([lng, lat]: [number, number]) => [
          Number(lat.toFixed(5)),
          Number(lng.toFixed(5))
        ])
        const entry: RouteGeometryCacheEntry = {
          coords: leafletCoords,
          distanceKm: Number(((route?.distance || 0) / 1000).toFixed(1)),
          durationMinutes: route?.duration ? Math.round(route.duration / 60) : undefined,
          source: 'osrm',
          updatedAt: new Date().toISOString()
        }
        await saveCache(cacheKey, entry)
        return { ok: true, cached: false, ...entry }
      }
    } catch {
      // 試下一個上游；全失敗前端退回虛線直線＋示意標籤
    }
  }

  return { ok: false, coords: [] }
})
