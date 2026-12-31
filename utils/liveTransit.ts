// 即時路況（/api/transit-route）的純函式：查詢 key、每段實際查詢的方式、結果合理性、待查路段分組。
// 從 pages/planner/[id].vue 拆出。
import type { Place, PlannerState, SegmentOverride } from '~/types/travel'
import { calculateDistanceKm, UNLOCATED_SUMMARY_RE } from '~/utils/routeMath'

export interface LiveTransitStep {
  type: 'subway' | 'bus' | 'rail' | 'walk'
  lineName: string
  fromStop?: string
  toStop?: string
  stopCount?: number
  exitNo?: string
  headsign?: string
  minutes?: number
}

export interface LiveTransitResult {
  minutes: number
  distanceKm: number
  summaryLabel: string
  steps: LiveTransitStep[]
  provider: 'google_routes' | 'odsay' | 'kakao_navi'
  taxiFareKrw?: number
  tollFareKrw?: number
  cached?: boolean
}

export type DayTransportMode = PlannerState['transportMode']
export type LiveQueryMode = 'transit' | 'car'

export interface PendingLiveSegment {
  key: string
  fromLat: number
  fromLng: number
  toLat: number
  toLng: number
}

/** 這段實際生效的交通方式：單段覆寫（開車／計程車／大眾運輸）優先，沒覆寫跟隨全天；步行另外處理 */
export function effectiveSegmentMode(
  override: SegmentOverride | undefined,
  dayMode: DayTransportMode,
): DayTransportMode {
  return override?.mode === 'car' || override?.mode === 'taxi' || override?.mode === 'transit'
    ? override.mode
    : dayMode
}

// 即時路況 API 只分大眾運輸／開車兩種；計程車走一般道路，一律以開車查與存。
// 送出查詢與讀取結果都經過這裡，key 才對得上。
export function liveQueryMode(mode: DayTransportMode): LiveQueryMode {
  return mode === 'transit' ? 'transit' : 'car'
}

export function buildLiveSegmentKey(
  from: Pick<Place, 'lat' | 'lng'>,
  to: Pick<Place, 'lat' | 'lng'>,
  mode: LiveQueryMode,
): string {
  return `${mode}:${from.lat.toFixed(4)},${from.lng.toFixed(4)}->${to.lat.toFixed(4)},${to.lng.toFixed(4)}`
}

// 即時路況結果合理性：stale／錯誤快取（例如 626 公里 60 分鐘）不採用，
// 退回估算並在下次抓取時重算，不讓壞數字卡在畫面上。
export function isSaneLiveResult(
  mode: LiveQueryMode,
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  result: LiveTransitResult | undefined,
): result is LiveTransitResult {
  if (!result) return false
  if (!Number.isFinite(result.minutes) || result.minutes <= 0) return false
  if (!Number.isFinite(result.distanceKm) || result.distanceKm <= 0) return false
  const straightKm = calculateDistanceKm(fromLat, fromLng, toLat, toLng)
  if (straightKm < 0.05) return true
  if (result.distanceKm < straightKm * 0.5 || result.distanceKm > straightKm * 3 + 5) {
    return false
  }
  const impliedSpeedKmh = straightKm / (result.minutes / 60)
  return impliedSpeedKmh <= (mode === 'car' ? 130 : 320)
}

/**
 * 當天還沒查過的路段，依查詢方式分組（API 一次只吃一種 mode）。
 * 同一點（座標差 < 0.0001）、步行段、有站還沒定位（座標是借來的）不查；已在快取裡的不重查。
 */
export function collectPendingLiveSegments(
  places: Array<(Pick<Place, 'lat' | 'lng'> & Partial<Pick<Place, 'summary'>>) | undefined>,
  segmentOverrides: Record<number, SegmentOverride> | undefined,
  dayMode: DayTransportMode,
  known: Record<string, unknown>,
): Record<LiveQueryMode, PendingLiveSegment[]> {
  const pending: Record<LiveQueryMode, PendingLiveSegment[]> = { transit: [], car: [] }
  for (let i = 0; i < places.length - 1; i++) {
    const a = places[i]
    const b = places[i + 1]
    if (!a || !b) continue
    if (Math.abs(a.lat - b.lat) < 0.0001 && Math.abs(a.lng - b.lng) < 0.0001) continue
    if (UNLOCATED_SUMMARY_RE.test(a.summary || '') || UNLOCATED_SUMMARY_RE.test(b.summary || '')) continue
    const segOv = segmentOverrides?.[i]
    if (segOv?.mode === 'walk') continue
    const mode = liveQueryMode(effectiveSegmentMode(segOv, dayMode))
    const key = buildLiveSegmentKey(a, b, mode)
    if (known[key]) continue
    pending[mode].push({ key, fromLat: a.lat, fromLng: a.lng, toLat: b.lat, toLng: b.lng })
  }
  return pending
}
