import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, ref } from 'vue'
import { useAiCityPlacesLoader, usePlannerPlaceCatalog } from '~/composables/usePlannerPlaces'
import type { Place, PlannerState } from '~/types/travel'
import { aiPlaceIdPrefix } from '~/utils/aiCityPlaces'
import { makePlace, makeState } from './fixtures'

describe('usePlannerPlaceCatalog', () => {
  it('查站點：住宿與自訂景點優先，其次內建地點庫', () => {
    const hotel = makePlace('h1', 26.2, 127.7, { name: '飯店' })
    const custom = makePlace('c1', 26.3, 127.8, { name: '自訂' })
    const state = ref<PlannerState>(
      makeState({ hotels: [{ id: 's1', place: hotel } as any], customPlaces: [custom] }),
    )
    const c = usePlannerPlaceCatalog(state)
    expect(c.resolvePlaceById('h1')?.name).toBe('飯店')
    expect(c.resolvePlaceById('c1')?.name).toBe('自訂')
    expect(c.resolvePlaceById('not-exist')).toBeUndefined()
  })

  it('自訂目的地：推薦清單是 AI 景點，景點池不借用內建城市', () => {
    const dest = '冰島雷克雅維克'
    const ai = makePlace(`${aiPlaceIdPrefix(dest)}1`, 64.1, -21.9, { name: '哈爾格林姆教堂' })
    const other = makePlace('custom-x', 64.1, -21.9)
    const state = ref<PlannerState>(makeState({ customDestination: dest, customPlaces: [ai, other] }))
    const c = usePlannerPlaceCatalog(state)
    expect(c.builtinRecommendedPlaces.value).toEqual([])
    expect(c.recommendedPlaces.value.map((p) => p.id)).toEqual([ai.id])
    expect(c.placePool().map((p) => p.id)).toEqual([ai.id, 'custom-x'])
  })

  it('既有地點：同名只留一個，略過範例飯店', () => {
    const a = makePlace('a', 1, 1, { name: 'Cafe' })
    const b = makePlace('b', 1, 1, { name: ' cafe ' })
    const sample = makePlace('hotel-sample-1', 1, 1, { name: '範例' })
    const state = ref<PlannerState>(makeState({ customPlaces: [a, b, sample] }))
    expect(usePlannerPlaceCatalog(state).tripExistingPlaces.value.map((p) => p.id)).toEqual(['a'])
  })
})

describe('useAiCityPlacesLoader', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  function setup(fetched: Place[] | (() => Promise<Place[]>)) {
    const dest = '冰島雷克雅維克'
    const state = ref<PlannerState>(makeState({ customDestination: dest, customPlaces: [] }))
    const readonly = ref(false)
    const loading = ref(false)
    const fetchPlaces = vi.fn(typeof fetched === 'function' ? fetched : async () => fetched)
    const scope = effectScope()
    const api = scope.run(() => {
      const c = usePlannerPlaceCatalog(state)
      return useAiCityPlacesLoader({
        state,
        isReadonly: computed(() => readonly.value),
        isInitialLoading: loading,
        builtinRecommendedPlaces: c.builtinRecommendedPlaces,
        currentAiPlaces: c.currentAiPlaces,
        fetchPlaces,
        isClient: true,
        delayMs: 1000,
      })
    })!
    return { dest, state, api, fetchPlaces, scope }
  }

  it('停 1 秒後抓一次，抓到就併進 customPlaces', async () => {
    const dest = '冰島雷克雅維克'
    const t = setup([makePlace(`${aiPlaceIdPrefix(dest)}1`, 64, -21)])
    expect(t.fetchPlaces).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1000)
    expect(t.fetchPlaces).toHaveBeenCalledWith(dest)
    expect(t.state.value.customPlaces?.map((p) => p.id)).toEqual([`${aiPlaceIdPrefix(dest)}1`])
    expect(t.api.aiPlacesStatus.value).toBe('idle')
  })

  it('抓不到顯示失敗，不自動再抓；按重試才再抓', async () => {
    const t = setup([])
    await vi.advanceTimersByTimeAsync(1000)
    expect(t.api.aiPlacesStatus.value).toBe('failed')
    t.state.value.title = '改標題'
    await nextTick()
    await vi.advanceTimersByTimeAsync(2000)
    expect(t.fetchPlaces).toHaveBeenCalledTimes(1)
    t.api.retryAiPlaces()
    await vi.advanceTimersByTimeAsync(0)
    expect(t.fetchPlaces).toHaveBeenCalledTimes(2)
  })

  it('抓的途中換了目的地：舊結果丟掉', async () => {
    let resolve!: (v: Place[]) => void
    const t = setup(() => new Promise<Place[]>((r) => (resolve = r)))
    await vi.advanceTimersByTimeAsync(1000)
    expect(t.api.aiPlacesStatus.value).toBe('loading')
    t.state.value.customDestination = '挪威'
    await nextTick()
    resolve([makePlace(`${aiPlaceIdPrefix(t.dest)}1`, 64, -21)])
    await vi.advanceTimersByTimeAsync(0)
    expect(t.state.value.customPlaces).toEqual([])
  })

  it('離開頁面（scope 結束）時取消還沒觸發的抓取', async () => {
    const t = setup([])
    t.scope.stop()
    await vi.advanceTimersByTimeAsync(2000)
    expect(t.fetchPlaces).not.toHaveBeenCalled()
  })
})
