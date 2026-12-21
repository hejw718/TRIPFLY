// 規劃頁的即時路況：當天站點或交通方式一變，500ms 防抖後向 /api/transit-route 查還沒查過的路段，
// 合理的結果存進快取；伺服器沒設定 API 金鑰就停用，之後只用內建實測表與估算。
// 從 pages/planner/[id].vue 拆出；交通段顯示（getSegmentBetween）仍在頁面，透過 liveResultFor 讀快取。
import { ref, watch, type Ref } from 'vue'
import type { Place, PlannerDayData, PlannerState, SegmentOverride } from '~/types/travel'
import {
  buildLiveSegmentKey,
  collectPendingLiveSegments,
  effectiveSegmentMode,
  isSaneLiveResult,
  liveQueryMode,
  type LiveQueryMode,
  type LiveTransitResult,
  type PendingLiveSegment,
} from '~/utils/liveTransit'

export type { LiveTransitResult, LiveTransitStep } from '~/utils/liveTransit'

export interface TransitRouteResponse {
  configured: boolean
  results?: Record<string, LiveTransitResult>
}

export interface PlannerLiveTransitOptions {
  state: Ref<PlannerState>
  currentDay: Readonly<Ref<PlannerDayData | undefined>>
  currentDayPlaces: Readonly<Ref<Place[]>>
  /** 測試注入；預設 POST /api/transit-route */
  fetchRoutes?: (body: { mode: LiveQueryMode; segments: PendingLiveSegment[] }) => Promise<TransitRouteResponse>
  /** 測試用：預設只在瀏覽器查 */
  enabled?: boolean
  debounceMs?: number
}

export function usePlannerLiveTransit(opts: PlannerLiveTransitOptions) {
  const { state, currentDay, currentDayPlaces } = opts
  const enabled = opts.enabled ?? Boolean(import.meta.client)
  const debounceMs = opts.debounceMs ?? 500
  const fetchRoutes =
    opts.fetchRoutes ??
    ((body) => $fetch<TransitRouteResponse>('/api/transit-route', { method: 'POST', body }))

  const liveTransitMap = ref<Record<string, LiveTransitResult>>({})
  const transitApiConfigured = ref(true)
  let transitFetchTimer: ReturnType<typeof setTimeout> | null = null

  async function fetchLiveTransitForCurrentDay() {
    if (!enabled || !transitApiConfigured.value) return
    const list = currentDayPlaces.value
    if (list.length < 2) return

    // 每段用它實際生效的方式查即時路況：使用者單段覆寫優先，沒覆寫才跟隨全天；
    // 步行段不查。API 一次只吃一種 mode，所以依 mode 分組送。
    const pendingByMode = collectPendingLiveSegments(
      list,
      currentDay.value?.segmentOverrides,
      currentDay.value?.transportMode || state.value.transportMode,
      liveTransitMap.value,
    )

    for (const mode of ['transit', 'car'] as const) {
      const pending = pendingByMode[mode]
      if (pending.length === 0) continue
      try {
        const res = await fetchRoutes({ mode, segments: pending })
        if (res && res.configured === false) {
          transitApiConfigured.value = false
          return
        }
        if (res?.results) {
          const sane: Record<string, LiveTransitResult> = {}
          for (const seg of pending) {
            const result = res.results[seg.key]
            if (isSaneLiveResult(mode, seg.fromLat, seg.fromLng, seg.toLat, seg.toLng, result)) {
              sane[seg.key] = result
            }
          }
          liveTransitMap.value = { ...liveTransitMap.value, ...sane }
        }
      } catch {
        // 靜默降級回內建實測表與估算
      }
    }
  }

  watch(
    [
      () => currentDayPlaces.value.map((p) => `${p.id}:${p.lat.toFixed(4)},${p.lng.toFixed(4)}`).join('|'),
      () => currentDay.value?.transportMode || state.value.transportMode,
      () => JSON.stringify(currentDay.value?.segmentOverrides || {}),
    ],
    () => {
      if (!enabled || !transitApiConfigured.value) return
      if (transitFetchTimer) clearTimeout(transitFetchTimer)
      transitFetchTimer = setTimeout(() => {
        void fetchLiveTransitForCurrentDay()
      }, debounceMs)
    },
    { immediate: true },
  )

  /** 這段的即時結果（步行段、沒查到或結果不合理時回 undefined） */
  function liveResultFor(from: Place, to: Place, override: SegmentOverride | undefined) {
    const liveMode = liveQueryMode(effectiveSegmentMode(override, currentDay.value?.transportMode || state.value.transportMode))
    const rawLive =
      override?.mode === 'walk' ? undefined : liveTransitMap.value[buildLiveSegmentKey(from, to, liveMode)]
    return isSaneLiveResult(liveMode, from.lat, from.lng, to.lat, to.lng, rawLive) ? rawLive : undefined
  }

  return {
    liveTransitMap,
    transitApiConfigured,
    fetchLiveTransitForCurrentDay,
    liveResultFor,
  }
}
