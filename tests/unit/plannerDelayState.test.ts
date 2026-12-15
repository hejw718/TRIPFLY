import { describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref } from 'vue'
import { remapIndexState, usePlannerDelayState } from '~/composables/usePlannerDelayState'
import type { PlannerState } from '~/types/travel'
import type { DelayPersistenceState } from '~/utils/scheduleDelay'
import { makeState } from './fixtures'

function setup(opts: { readonly?: boolean } = {}) {
  const state = ref<PlannerState>(
    makeState({
      days: [
        { dayNumber: 1, title: 'D1', placeIds: ['a', 'b', 'c'] },
        { dayNumber: 2, title: 'D2', placeIds: ['d', 'e'] },
      ],
    }),
  )
  const activeDay = ref(0)
  const store = new Map<string, DelayPersistenceState>()
  const showActionToast = vi.fn()
  const api = usePlannerDelayState({
    state,
    currentDay: computed(() => state.value.days[activeDay.value]),
    isReadonly: computed(() => Boolean(opts.readonly)),
    stopName: (i) => state.value.days[activeDay.value].placeIds[i],
    showActionToast,
    load: (k) => JSON.parse(JSON.stringify(store.get(k) ?? { lockedIndices: [], manualDelays: {} })),
    save: (k, v) => store.set(k, JSON.parse(JSON.stringify(v))),
  })
  return { api, state, activeDay, store, showActionToast }
}

describe('remapIndexState', () => {
  it('鎖定與延誤跟著站搬，被刪的站不留', () => {
    // 原本 [0,1,2] → 新順序 [2,0]（刪掉 1）
    expect(remapIndexState([1, 2], { 0: 15, 1: 30 }, [2, 0])).toEqual({
      lockedIndices: [0],
      manualDelays: { 1: 15 },
    })
  })
})

describe('usePlannerDelayState', () => {
  it('延誤累加並存到這一天的 key；鎖定的站不能加延誤', () => {
    const t = setup()
    t.api.addStopDelay(1, 15)
    t.api.addStopDelay(1, 30)
    expect(t.api.manualStopDelays.value).toEqual({ 1: 45 })
    expect(t.store.get('tripfly_delay_test-trip_d1')).toEqual({ lockedIndices: [], manualDelays: { 1: 45 } })
    t.api.toggleStopLock(2)
    t.api.addStopDelay(2, 15)
    expect(t.api.manualStopDelays.value).toEqual({ 1: 45 })
  })

  it('鎖定會清掉該站延誤，再按一次解除；提示帶站名', () => {
    const t = setup()
    t.api.addStopDelay(0, 15)
    t.api.toggleStopLock(0)
    expect(t.api.lockedStopIndices.value).toEqual([0])
    expect(t.api.manualStopDelays.value).toEqual({})
    expect(t.showActionToast).toHaveBeenLastCalledWith('已鎖定「a」，順路重排與延誤時會固定不動', false)
    t.api.toggleStopLock(0)
    expect(t.api.lockedStopIndices.value).toEqual([])
    expect(t.showActionToast).toHaveBeenLastCalledWith('已解除鎖定「a」', false)
  })

  it('恢復原訂時間只清延誤、保留鎖定', () => {
    const t = setup()
    t.api.toggleStopLock(0)
    t.api.addStopDelay(1, 15)
    t.api.resetDayDelays()
    expect(t.api.lockedStopIndices.value).toEqual([0])
    expect(t.api.manualStopDelays.value).toEqual({})
  })

  it('唯讀時不改狀態也不存檔', () => {
    const t = setup({ readonly: true })
    t.api.addStopDelay(0, 15)
    t.api.toggleStopLock(0)
    t.api.resetDayDelays()
    expect(t.api.lockedStopIndices.value).toEqual([])
    expect(t.store.size).toBe(0)
  })

  it('換天時讀回那一天的狀態', async () => {
    const t = setup()
    t.api.addStopDelay(0, 15)
    t.store.set('tripfly_delay_test-trip_d2', { lockedIndices: [1], manualDelays: {} })
    t.activeDay.value = 1
    await nextTick()
    expect(t.api.lockedStopIndices.value).toEqual([1])
    expect(t.api.manualStopDelays.value).toEqual({})
    t.activeDay.value = 0
    await nextTick()
    expect(t.api.manualStopDelays.value).toEqual({ 0: 15 })
  })

  it('別天的狀態也能重映；目前這天走記憶體裡的狀態', () => {
    const t = setup()
    t.store.set('tripfly_delay_test-trip_d2', { lockedIndices: [0], manualDelays: { 1: 30 } })
    // D2 前面插入一站：舊 0→1、舊 1→2
    t.api.remapStoredDelayState(2, [-1, 0, 1])
    expect(t.store.get('tripfly_delay_test-trip_d2')).toEqual({ lockedIndices: [1], manualDelays: { 2: 30 } })
    t.api.addStopDelay(2, 15)
    t.api.remapStoredDelayState(1, [2, 0, 1])
    expect(t.api.manualStopDelays.value).toEqual({ 0: 15 })
  })

  it('復原快照：記下各天狀態，還原時寫回並清掉快照後才有的', () => {
    const t = setup()
    t.api.addStopDelay(1, 15)
    t.store.set('tripfly_delay_test-trip_d2', { lockedIndices: [0], manualDelays: {} })
    const snap = t.api.captureDelayStates()
    expect(snap).toEqual({
      1: { lockedIndices: [], manualDelays: { 1: 15 } },
      2: { lockedIndices: [0], manualDelays: {} },
    })
    t.api.resetDayDelays()
    t.store.set('tripfly_delay_test-trip_d2', { lockedIndices: [], manualDelays: { 0: 60 } })
    t.api.restoreDelayStates(snap)
    expect(t.api.manualStopDelays.value).toEqual({ 1: 15 })
    expect(t.store.get('tripfly_delay_test-trip_d2')).toEqual({ lockedIndices: [0], manualDelays: {} })
  })
})
