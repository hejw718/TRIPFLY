import { describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref } from 'vue'
import { remapLockedIndices, usePlannerStopLocks } from '~/composables/usePlannerStopLocks'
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
  const api = usePlannerStopLocks({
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

const D1 = 'tripfly_delay_test-trip_d1'
const D2 = 'tripfly_delay_test-trip_d2'

describe('remapLockedIndices', () => {
  it('鎖定跟著站搬，被刪的站不留', () => {
    // 原本 [0,1,2] → 新順序 [2,0]（刪掉 1）
    expect(remapLockedIndices([1, 2], [2, 0])).toEqual([0])
  })
})

describe('usePlannerStopLocks', () => {
  it('鎖定與解除，存到這一天的 key，提示帶站名', () => {
    const t = setup()
    t.api.toggleStopLock(0)
    expect(t.api.lockedStopIndices.value).toEqual([0])
    expect(t.store.get(D1)).toEqual({ lockedIndices: [0], manualDelays: {} })
    expect(t.showActionToast).toHaveBeenLastCalledWith('已鎖定「a」，順路重排時會固定不動', false)
    t.api.toggleStopLock(0)
    expect(t.api.lockedStopIndices.value).toEqual([])
    expect(t.showActionToast).toHaveBeenLastCalledWith('已解除鎖定「a」', false)
  })

  it('舊版存的手動延誤一律忽略，下次存檔時清掉', () => {
    const t = setup()
    t.store.set(D1, { lockedIndices: [2], manualDelays: { 0: 30 } })
    t.api.syncStopLocksFromStorage()
    expect(t.api.lockedStopIndices.value).toEqual([2])
    t.api.toggleStopLock(1)
    expect(t.store.get(D1)).toEqual({ lockedIndices: [2, 1], manualDelays: {} })
  })

  it('唯讀時不改狀態也不存檔', () => {
    const t = setup({ readonly: true })
    t.api.toggleStopLock(0)
    expect(t.api.lockedStopIndices.value).toEqual([])
    expect(t.store.size).toBe(0)
  })

  it('換天時讀回那一天的鎖定', async () => {
    const t = setup()
    t.api.toggleStopLock(0)
    t.store.set(D2, { lockedIndices: [1], manualDelays: {} })
    t.activeDay.value = 1
    await nextTick()
    expect(t.api.lockedStopIndices.value).toEqual([1])
    t.activeDay.value = 0
    await nextTick()
    expect(t.api.lockedStopIndices.value).toEqual([0])
  })

  it('別天的鎖定也能重映；目前這天走記憶體裡的狀態', () => {
    const t = setup()
    t.store.set(D2, { lockedIndices: [0], manualDelays: { 1: 30 } })
    // D2 前面插入一站：舊 0→1
    t.api.remapStoredStopLocks(2, [-1, 0, 1])
    expect(t.store.get(D2)).toEqual({ lockedIndices: [1], manualDelays: {} })
    t.api.toggleStopLock(2)
    t.api.remapStoredStopLocks(1, [2, 0, 1])
    expect(t.api.lockedStopIndices.value).toEqual([0])
  })

  it('復原快照：記下各天鎖定，還原時寫回並清掉快照後才有的', () => {
    const t = setup()
    t.api.toggleStopLock(1)
    t.store.set(D2, { lockedIndices: [0], manualDelays: {} })
    const snap = t.api.captureStopLocks()
    expect(snap).toEqual({ 1: [1], 2: [0] })
    t.api.toggleStopLock(1)
    t.store.set(D2, { lockedIndices: [], manualDelays: {} })
    t.api.restoreStopLocks(snap)
    expect(t.api.lockedStopIndices.value).toEqual([1])
    expect(t.store.get(D2)).toEqual({ lockedIndices: [0], manualDelays: {} })
  })
})
