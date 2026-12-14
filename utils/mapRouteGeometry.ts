import type { TripExportDay, TripExportModel } from '~/utils/tripExportModel'

export type RouteProfile = 'driving' | 'foot'

export interface DayRouteGeometry {
  /** 實際道路線形（每段一條 [lat,lng][]）；抓不到的段不在這裡 */
  roadLines: [number, number][][]
  /** 抓不到／逾時而退回直線的段（起訖座標） */
  fallbackLines: [number, number][][]
  /** 有大眾運輸段以開車線形近似，或有退回直線：圖上要標「路線示意」 */
  schematic: boolean
}

// 同一份行程預覽卡與離屏產圖卡各一份元件，模組層快取避免重複請求
const geometryCache = new Map<string, Promise<[number, number][] | null>>()

async function fetchJsonWithTimeout(
  url: string,
  ms: number,
  outerSignal?: AbortSignal
): Promise<any | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  const onOuterAbort = () => ctrl.abort()
  outerSignal?.addEventListener('abort', onOuterAbort, { once: true })
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    outerSignal?.removeEventListener('abort', onOuterAbort)
  }
}

function parseOsrmGeometry(data: any): [number, number][] | null {
  const raw = data?.routes?.[0]?.geometry?.coordinates
  if (data?.code === 'Ok' && Array.isArray(raw) && raw.length > 1) {
    return raw.map(([lng, lat]: [number, number]) => [lat, lng] as [number, number])
  }
  return null
}

function fetchRoadLine(
  profile: RouteProfile,
  coords: [number, number][]
): Promise<[number, number][] | null> {
  const points = coords.map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join('|')
  const key = `${profile}:${points}`
  const hit = geometryCache.get(key)
  if (hit) return hit
  const promise = (async (): Promise<[number, number][] | null> => {
    const path = coords.map(([lat, lng]) => `${lng},${lat}`).join(';')
    // 三路並行競速、任一成功就用（2026-12-14 線上驗證單路直連 OSRM 在
    // 瀏覽器抓不到退回直線；站內代理在 Cloudflare 抓 router.project-osrm.org
    // 也回空，代理已改多上游。FOSSGIS routing.openstreetmap.de 有真 foot/car）
    const fossgisProfile = profile === 'foot' ? 'routed-foot' : 'routed-car'
    // Promise.any：任一路先成功就用並 abort 其他路，不等最慢的
    const raceCtrl = new AbortController()
    const attempt = (p: Promise<[number, number][] | null>) =>
      p.then((line) => {
        if (!line) throw new Error('no geometry')
        return line
      })
    const attempts: Array<Promise<[number, number][]>> = [
      // 站內代理（多上游＋KV 快取）
      attempt(
        fetchJsonWithTimeout(
          `/api/route-geometry?profile=${profile}&points=${encodeURIComponent(points)}`,
          8000,
          raceCtrl.signal
        ).then((d) =>
          d?.ok && Array.isArray(d.coords) && d.coords.length > 1
            ? (d.coords as [number, number][])
            : null
        )
      ),
      // FOSSGIS 直連
      attempt(
        fetchJsonWithTimeout(
          `https://routing.openstreetmap.de/${fossgisProfile}/route/v1/driving/${path}?overview=simplified&geometries=geojson`,
          8000,
          raceCtrl.signal
        ).then(parseOsrmGeometry)
      ),
      // OSRM 公開路由直連
      attempt(
        fetchJsonWithTimeout(
          `https://router.project-osrm.org/route/v1/${profile}/${path}?overview=simplified&geometries=geojson`,
          8000,
          raceCtrl.signal
        ).then(parseOsrmGeometry)
      )
    ]
    try {
      return await Promise.any(attempts)
    } catch {
      return null
    } finally {
      raceCtrl.abort()
    }
  })()
  geometryCache.set(key, promise)
  // 失敗不長留快取，之後重開彈窗可再試
  promise.then((line) => {
    if (!line) geometryCache.delete(key)
  })
  return promise
}

function validCoord(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) > 0.01 &&
    Math.abs(lng) > 0.01 &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  )
}

/**
 * 抓一天的實際道路線形：連續同 profile 的段合併成一次請求
 * （步行 foot；計程車／自駕 driving；大眾運輸以 driving 近似並標示意）。
 */
export async function fetchDayRouteGeometry(
  day: TripExportDay,
  model: TripExportModel
): Promise<DayRouteGeometry> {
  const stops = day.exportStops.filter((s) => validCoord(s.place.lat, s.place.lng))
  const result: DayRouteGeometry = { roadLines: [], fallbackLines: [], schematic: false }
  if (stops.length < 2) return result

  interface Run {
    profile: RouteProfile
    coords: [number, number][]
  }
  const runs: Run[] = []
  for (let i = 0; i < stops.length - 1; i++) {
    const mode = stops[i].segmentToNext?.displayMode || model.transportMode
    const profile: RouteProfile = mode === 'walk' ? 'foot' : 'driving'
    if (mode === 'transit') result.schematic = true
    const from: [number, number] = [stops[i].place.lat, stops[i].place.lng]
    const to: [number, number] = [stops[i + 1].place.lat, stops[i + 1].place.lng]
    const last = runs[runs.length - 1]
    if (last && last.profile === profile && last.coords.length < 25) {
      last.coords.push(to)
    } else {
      runs.push({ profile, coords: [from, to] })
    }
  }

  const lines = await Promise.all(runs.map((run) => fetchRoadLine(run.profile, run.coords)))
  lines.forEach((line, i) => {
    if (line) {
      result.roadLines.push(line)
    } else {
      result.schematic = true
      result.fallbackLines.push(runs[i].coords)
    }
  })
  return result
}
