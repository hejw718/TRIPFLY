import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref } from 'vue'
import { usePlannerLiveTransit } from '~/composables/usePlannerLiveTransit'
import type { Place, PlannerState } from '~/types/travel'
import {
  buildLiveSegmentKey,
  collectPendingLiveSegments,
  effectiveSegmentMode,
  isSaneLiveResult,
  liveQueryMode,
  type LiveTransitResult,
} from '~/utils/liveTransit'
import { makePlace, makeState } from './fixtures'

// 釜山：海雲台 → 廣安里 約 4 公里；西面約 9 公里
const a = makePlace('a', 35.1587, 129.1604)
const b = makePlace('b', 35.1532, 129.1186)
const c = makePlace('c', 35.1579, 129.0597)

const live = (minutes: number, distanceKm: number, extra: Partial<LiveTransitResult> = {}): LiveTransitResult => ({
  minutes, distanceKm, summaryLabel: `${minutes} 分`, steps: [], provider: 'odsay', ...extra,
})

describe('utils/liveTransit', () => {
  it('單段覆寫優先、沒覆寫跟全天；計程車用開車查', () => {
    expect(effectiveSegmentMode(undefined, 'transit')).toBe('transit')
    expect(effectiveSegmentMode({ mode: 'taxi' }, 'transit')).toBe('taxi')
    expect(effectiveSegmentMode({ mode: 'transit' }, 'car')).toBe('transit')
    expect(effectiveSegmentMode({ mode: 'walk' }, 'car')).toBe('car')
    expect(effectiveSegmentMode({ minutes: 20 } as any, 'taxi')).toBe('taxi')
    expect(liveQueryMode('taxi')).toBe('car')
    expect(liveQueryMode('transit')).toBe('transit')
    expect(buildLiveSegmentKey(a, b, 'car')).toBe('car:35.1587,129.1604->35.1532,129.1186')
  })

  it('不合理的快取不採用：非正數、距離離直線太遠、速度太快', () => {
    const args = ['transit', a.lat, a.lng, b.lat, b.lng] as const
    expect(isSaneLiveResult(...args, live(20, 5))).toBe(true)
    expect(isSaneLiveResult(...args, undefined)).toBe(false)
    expect(isSaneLiveResult(...args, live(0, 5))).toBe(false)
    expect(isSaneLiveResult(...args, live(20, -1))).toBe(false)
    expect(isSaneLiveResult(...args, live(20, 1))).toBe(false)
    expect(isSaneLiveResult(...args, live(60, 626))).toBe(false)
    // 4 公里 1 分鐘：大眾運輸 240km/h 可接受，開車 130km/h 以上不收
    expect(isSaneLiveResult(...args, live(1, 5))).toBe(true)
    expect(isSaneLiveResult('car', a.lat, a.lng, b.lat, b.lng, live(1, 5))).toBe(false)
    // 幾乎同一點：只看數字是正的
    expect(isSaneLiveResult('car', a.lat, a.lng, a.lat, a.lng, live(3, 99))).toBe(true)
  })

  it('待查路段：依查詢方式分組，略過同一點、步行段與已有快取', () => {
    const same = makePlace('same', a.lat + 0.00001, a.lng)
    const known = { [buildLiveSegmentKey(b, c, 'car')]: live(10, 6) }
    const pending = collectPendingLiveSegments(
      [a, same, b, c, a, undefined, b],
      { 1: { mode: 'car' }, 2: { mode: 'taxi' }, 3: { mode: 'walk' } },
      'transit',
      known,
    )
    expect(pending.car.map((s) => s.key)).toEqual([buildLiveSegmentKey(same, b, 'car')])
    expect(pending.transit).toEqual([])
  })
})

function setup(places: Place[], dayMode: PlannerState['transportMode'] = 'transit') {
  const state = ref<PlannerState>(
    makeState({ transportMode: dayMode, days: [{ dayNumber: 1, title: 'D1', placeIds: places.map((p) => p.id) }] }),
  )
  const placeList = ref(places)
  const currentDay = computed(() => state.value.days[0])
  const fetchRoutes = vi.fn(async ({ segments }: { mode: string; segments: Array<{ key: string }> }) => ({
    configured: true,
    results: Object.fromEntries(segments.map((s) => [s.key, live(15, 6)])),
  }))
  const lt = usePlannerLiveTransit({
    state,
    currentDay,
    currentDayPlaces: computed(() => placeList.value),
    fetchRoutes,
    enabled: true,
    debounceMs: 100,
  })
  return { lt, state, placeList, fetchRoutes }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('usePlannerLiveTransit', () => {
  it('開頁防抖後查一次，結果存進快取；同樣的路段不重查', async () => {
    const { lt, fetchRoutes } = setup([a, b, c])
    expect(fetchRoutes).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(100)
    expect(fetchRoutes).toHaveBeenCalledTimes(1)
    expect(fetchRoutes.mock.calls[0][0].mode).toBe('transit')
    expect(fetchRoutes.mock.calls[0][0].segments).toHaveLength(2)
    expect(lt.liveResultFor(a, b, undefined)?.minutes).toBe(15)
    await lt.fetchLiveTransitForCurrentDay()
    expect(fetchRoutes).toHaveBeenCalledTimes(1)
  })

  it('改了單段交通方式：只補查那一段，讀取時也用那段的方式', async () => {
    const { lt, state, fetchRoutes } = setup([a, b, c])
    await vi.advanceTimersByTimeAsync(100)
    state.value.days[0].segmentOverrides = { 1: { mode: 'taxi' } }
    await nextTick()
    await vi.advanceTimersByTimeAsync(100)
    expect(fetchRoutes).toHaveBeenCalledTimes(2)
    expect(fetchRoutes.mock.calls[1][0]).toEqual({ mode: 'car', segments: [expect.objectContaining({ key: buildLiveSegmentKey(b, c, 'car') })] })
    expect(lt.liveResultFor(b, c, { mode: 'taxi' })).toBeDefined()
    expect(lt.liveResultFor(b, c, { mode: 'walk' })).toBeUndefined()
  })

  it('連續變動只查最後一次（防抖）', async () => {
    const { placeList, fetchRoutes } = setup([a, b])
    await vi.advanceTimersByTimeAsync(50)
    placeList.value = [a, b, c]
    await nextTick()
    await vi.advanceTimersByTimeAsync(100)
    expect(fetchRoutes).toHaveBeenCalledTimes(1)
    expect(fetchRoutes.mock.calls[0][0].segments).toHaveLength(2)
  })

  it('伺服器沒設定 API 就停用，之後不再查', async () => {
    const { lt, placeList, fetchRoutes } = setup([a, b])
    fetchRoutes.mockResolvedValueOnce({ configured: false } as any)
    await vi.advanceTimersByTimeAsync(100)
    expect(lt.transitApiConfigured.value).toBe(false)
    placeList.value = [a, b, c]
    await nextTick()
    await vi.advanceTimersByTimeAsync(100)
    expect(fetchRoutes).toHaveBeenCalledTimes(1)
  })

  it('不合理的結果不存；查詢失敗靜默略過', async () => {
    const { lt, fetchRoutes } = setup([a, b])
    fetchRoutes.mockResolvedValueOnce({ configured: true, results: { [buildLiveSegmentKey(a, b, 'transit')]: live(60, 626) } })
    await vi.advanceTimersByTimeAsync(100)
    expect(lt.liveTransitMap.value).toEqual({})
    expect(lt.liveResultFor(a, b, undefined)).toBeUndefined()

    fetchRoutes.mockRejectedValueOnce(new Error('down'))
    await expect(lt.fetchLiveTransitForCurrentDay()).resolves.toBeUndefined()
    expect(lt.transitApiConfigured.value).toBe(true)
  })
})
