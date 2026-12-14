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
  const osrmUrl = `https://router.project-osrm.org/route/v1/${profile}/${osrmPath}?overview=simplified&geometries=geojson`

  try {
    const res = await $fetch<{
      code?: string
      routes?: Array<{
        distance?: number
        duration?: number
        geometry?: { coordinates?: [number, number][] }
      }>
    }>(osrmUrl, {
      timeout: 5000
    })

    const route = res?.routes?.[0]
    const rawCoords = route?.geometry?.coordinates
    if (res?.code === 'Ok' && Array.isArray(rawCoords) && rawCoords.length > 1) {
      // GeoJSON 是 [lng, lat]，轉回 Leaflet 使用的 [lat, lng]
      const leafletCoords: [number, number][] = rawCoords.map(([lng, lat]) => [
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
    // 跨海渡輪（例如小豆島）或外部服務暫時無回應時，前端自動降級為虛線連線
  }

  return { ok: false, coords: [] }
})
