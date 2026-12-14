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

function fetchRoadLine(
  profile: RouteProfile,
  coords: [number, number][]
): Promise<[number, number][] | null> {
  const points = coords.map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join('|')
  const key = `${profile}:${points}`
  const hit = geometryCache.get(key)
  if (hit) return hit
  const promise = (async (): Promise<[number, number][] | null> => {
    try {
      // 直連 OSRM 公開路由（支援 CORS）；站內 /api/route-geometry 在 Cloudflare
      // 抓不到 OSRM 會回空，實測 2026-12-14，故前端直接抓 geometry
      const path = coords.map(([lat, lng]) => `${lng},${lat}`).join(';')
      const res = await $fetch<{
        code?: string
        routes?: Array<{ geometry?: { coordinates?: [number, number][] } }>
      }>(
        `https://router.project-osrm.org/route/v1/${profile}/${path}?overview=simplified&geometries=geojson`,
        { timeout: 4500 }
      )
      const raw = res?.routes?.[0]?.geometry?.coordinates
      if (res?.code === 'Ok' && Array.isArray(raw) && raw.length > 1) {
        return raw.map(([lng, lat]) => [lat, lng] as [number, number])
      }
    } catch {
      // 逾時／失敗退回直線，不擋產圖
    }
    return null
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
