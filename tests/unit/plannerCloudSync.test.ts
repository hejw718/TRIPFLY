import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { usePlannerCloudSync } from '~/composables/usePlannerCloudSync'
import type { PlannerState } from '~/types/travel'
import { makeState } from './fixtures'

const withStops = (ids: string[]) =>
  makeState({ days: [{ dayNumber: 1, title: '第 1 天', placeIds: ids }] })

const fetchMock = vi.fn()

beforeEach(() => {
  vi.useFakeTimers()
  fetchMock.mockReset()
  ;(globalThis as any).$fetch = fetchMock
})
afterEach(() => {
  vi.useRealTimers()
  delete (globalThis as any).$fetch
})

function setup(overrides: { readonly?: boolean; activated?: boolean } = {}) {
  const state = ref<PlannerState>(withStops(['a', 'b']))
  const readonly = ref(Boolean(overrides.readonly))
  const draftSaveActivated = ref(overrides.activated ?? true)
  const onSynced = vi.fn()
  const sync = usePlannerCloudSync({
    state,
    isReadonly: computed(() => readonly.value),
    draftSaveActivated,
    plannerStep: ref(3),
    onSynced,
    debounceMs: 100
  })
  return { state, readonly, draftSaveActivated, onSynced, sync }
}

function connect(sync: ReturnType<typeof usePlannerCloudSync>, version = 1) {
  sync.cloudTripId.value = 'trip1'
  sync.cloudEditKey.value = 'key1'
  sync.cloudVersion.value = version
  sync.cloudSyncStatus.value = 'synced'
}

describe('ensureCloudTrip：建立雲端行程', () => {
  it('建立後記下 id、金鑰、版本，行程 id 換成雲端 id，並同步帳號清單', async () => {
    const { state, sync, onSynced } = setup()
    fetchMock.mockResolvedValueOnce({ id: 'cloud1', editKey: 'k', version: 1, storageMode: 'cloudflare-kv' })
    expect(await sync.ensureCloudTrip()).toBe(true)
    expect(fetchMock).toHaveBeenCalledWith('/api/trips', expect.objectContaining({ method: 'POST' }))
    expect(sync.cloudTripId.value).toBe('cloud1')
    expect(sync.cloudEditKey.value).toBe('k')
    expect(sync.cloudSyncStatus.value).toBe('synced')
    expect(state.value.id).toBe('cloud1')
    expect(sync.creatingCloudTrip.value).toBe(false)
    expect(onSynced).toHaveBeenCalledTimes(1)
    // 換 id 造成的 state 變動不回存雲端
    expect(sync.isSkippingNextSync()).toBe(true)
  })

  it('已經有雲端行程就不重建', async () => {
    const { sync } = setup()
    connect(sync)
    expect(await sync.ensureCloudTrip()).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('空白草稿只是看一眼（非明確動作）不建雲端', async () => {
    const { sync } = setup({ activated: false })
    expect(await sync.ensureCloudTrip(false)).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('建立失敗回 false，讀取中狀態解除', async () => {
    const { sync } = setup()
    fetchMock.mockRejectedValueOnce(new Error('network'))
    expect(await sync.ensureCloudTrip()).toBe(false)
    expect(sync.cloudTripId.value).toBe('')
    expect(sync.creatingCloudTrip.value).toBe(false)
  })
})

describe('scheduleCloudSync：編輯後自動回存', () => {
  it('防抖：連續編輯只送一次，帶目前版本與金鑰，成功後更新版本', async () => {
    const { sync, onSynced } = setup()
    connect(sync, 4)
    fetchMock.mockResolvedValue({ conflict: false, trip: { version: 5, storageMode: 'cloudflare-kv' } })
    sync.scheduleCloudSync()
    sync.scheduleCloudSync()
    sync.scheduleCloudSync()
    expect(sync.cloudSyncStatus.value).toBe('syncing')
    await vi.advanceTimersByTimeAsync(100)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('/api/trips/trip1')
    expect(fetchMock.mock.calls[0][1].body).toMatchObject({ editKey: 'key1', version: 4 })
    expect(sync.cloudVersion.value).toBe(5)
    expect(sync.cloudSyncStatus.value).toBe('synced')
    expect(onSynced).toHaveBeenCalledTimes(1)
  })

  it('載入資料造成的變動略過一次，下一次才回存', async () => {
    const { sync } = setup()
    connect(sync)
    sync.skipNextSync()
    sync.scheduleCloudSync()
    await vi.advanceTimersByTimeAsync(200)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(sync.isSkippingNextSync()).toBe(false)
    fetchMock.mockResolvedValue({ conflict: false, trip: { version: 2, storageMode: 'memory' } })
    sync.scheduleCloudSync()
    await vi.advanceTimersByTimeAsync(100)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('沒有雲端行程、或衝突中都不回存', async () => {
    const { sync } = setup()
    sync.scheduleCloudSync()
    connect(sync)
    sync.cloudSyncStatus.value = 'conflict'
    sync.scheduleCloudSync()
    await vi.advanceTimersByTimeAsync(200)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('離開頁面取消排程中的回存', async () => {
    const { sync } = setup()
    connect(sync)
    sync.scheduleCloudSync()
    sync.cancelScheduledSync()
    await vi.advanceTimersByTimeAsync(200)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('唯讀不回存；網路錯誤時狀態退回本機', async () => {
    const { sync, readonly } = setup()
    connect(sync)
    readonly.value = true
    await sync.syncStateToCloud()
    expect(fetchMock).not.toHaveBeenCalled()
    readonly.value = false
    fetchMock.mockRejectedValueOnce(new Error('offline'))
    await sync.syncStateToCloud()
    expect(sync.cloudSyncStatus.value).toBe('local')
  })
})

describe('版本衝突', () => {
  it('旅伴先改過：標記衝突並保留雲端最新版，不覆蓋', async () => {
    const { sync } = setup()
    connect(sync, 3)
    const latest = withStops(['x'])
    fetchMock.mockResolvedValueOnce({ conflict: true, latest: { version: 7, plan: latest } })
    await sync.syncStateToCloud()
    expect(sync.cloudSyncStatus.value).toBe('conflict')
    expect(sync.cloudConflictVersion.value).toBe(7)
    expect(sync.cloudConflictLatest.value).toEqual(latest)
    expect(sync.cloudVersion.value).toBe(3)
  })

  it('改用雲端最新版：換成新版本、從目前畫面補回個人票券資訊，且不立刻回存', async () => {
    const { state, sync } = setup()
    connect(sync, 3)
    state.value.days[0].tickets = { 1: { purchased: true, ticketUrl: 'https://t.example/1', note: '訂單 123' } }
    const latest = withStops(['a', 'b', 'c'])
    latest.days[0].tickets = { 1: { purchased: true } }
    fetchMock.mockResolvedValueOnce({ conflict: true, latest: { version: 7, plan: latest } })
    await sync.syncStateToCloud()

    sync.applyConflictLatest()
    expect(sync.cloudVersion.value).toBe(7)
    expect(sync.cloudSyncStatus.value).toBe('synced')
    expect(sync.cloudConflictLatest.value).toBeNull()
    expect(state.value.days[0].placeIds).toEqual(['a', 'b', 'c'])
    expect(state.value.days[0].tickets?.[1]).toMatchObject({ ticketUrl: 'https://t.example/1', note: '訂單 123' })
    expect(sync.isSkippingNextSync()).toBe(true)
  })
})
