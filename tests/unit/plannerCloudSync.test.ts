import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { readUnsyncedEdit, unsyncedEditKey, usePlannerCloudSync, withFormerId } from '~/composables/usePlannerCloudSync'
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

function memStorage(init: Record<string, string> = {}) {
  const map = new Map(Object.entries(init))
  return {
    map,
    get length() { return map.size },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  }
}

function setup(overrides: { readonly?: boolean; activated?: boolean; storage?: ReturnType<typeof memStorage>; localDraftId?: string } = {}) {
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
    debounceMs: 100,
    storage: overrides.storage,
    localDraftId: overrides.localDraftId === undefined ? undefined : ref(overrides.localDraftId),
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

  it('本機草稿升級成雲端後收掉舊草稿（清單不會有兩份），延誤標記與圖鑑打勾搬到新 id', async () => {
    const storage = memStorage({
      tripfly_planner_v2_local1: '{"old":1}',
      tripfly_delay_local1_d1: '15',
      tripfly_delay_local1_d3: '30',
      tripfly_check_local1: '["a"]',
      tripfly_delay_other_d1: '5',
      tripfly_planner_v2_other: '{}',
    })
    const { sync } = setup({ storage, localDraftId: 'local1' })
    fetchMock.mockResolvedValueOnce({ id: 'cloud1', editKey: 'k', version: 1, storageMode: 'cloudflare-kv' })
    expect(await sync.ensureCloudTrip()).toBe(true)
    expect([...storage.map.keys()].sort()).toEqual([
      'tripfly_check_cloud1',
      'tripfly_delay_cloud1_d1',
      'tripfly_delay_cloud1_d3',
      'tripfly_delay_other_d1',
      'tripfly_edit_key_cloud1',
      'tripfly_planner_v2_cloud1',
      'tripfly_planner_v2_other',
    ])
    expect(storage.map.get('tripfly_delay_cloud1_d3')).toBe('30')
    expect(storage.map.get('tripfly_check_cloud1')).toBe('["a"]')
    expect(JSON.parse(storage.map.get('tripfly_planner_v2_cloud1')!).id).toBe('cloud1')
  })

  it('升級成雲端時把舊 id 記進行程（formerIds），建雲端的那份也帶著；new 不算', async () => {
    const storage = memStorage({ tripfly_planner_v2_local1: '{}' })
    const { sync, state } = setup({ storage, localDraftId: 'local1' })
    fetchMock.mockResolvedValueOnce({ id: 'cloud1', editKey: 'k', version: 1, storageMode: 'memory' })
    await sync.ensureCloudTrip()
    expect(state.value.formerIds).toEqual(['local1'])
    expect(fetchMock.mock.calls[0][1].body.plan.formerIds).toEqual(['local1'])
    expect(JSON.parse(storage.map.get('tripfly_planner_v2_cloud1')!).formerIds).toEqual(['local1'])

    const blank = setup({ storage: memStorage(), localDraftId: 'new' })
    fetchMock.mockResolvedValueOnce({ id: 'cloud2', editKey: 'k', version: 1, storageMode: 'memory' })
    await blank.sync.ensureCloudTrip()
    expect(blank.state.value.formerIds).toBeUndefined()
  })

  it('withFormerId：去重、新的排最後、最多 10 個', () => {
    expect(withFormerId(undefined, 'a')).toEqual(['a'])
    expect(withFormerId(['a', 'b'], 'a')).toEqual(['b', 'a'])
    expect(withFormerId(undefined, 'new')).toBeUndefined()
    expect(withFormerId(Array.from({ length: 10 }, (_, i) => `x${i}`), 'y')).toHaveLength(10)
  })

  it('舊 id 是共編行程（有金鑰）或是 new 時不刪；新副本沒寫進去也不刪', async () => {
    const shared = memStorage({ tripfly_planner_v2_s1: '{}', tripfly_edit_key_s1: 'sk' })
    const a = setup({ storage: shared, localDraftId: 's1' })
    fetchMock.mockResolvedValueOnce({ id: 'cloud2', editKey: 'k', version: 1, storageMode: 'memory' })
    await a.sync.ensureCloudTrip()
    expect(shared.map.has('tripfly_planner_v2_s1')).toBe(true)

    const fresh = memStorage({ tripfly_planner_v2_new: '{}' })
    const b = setup({ storage: fresh, localDraftId: 'new' })
    fetchMock.mockResolvedValueOnce({ id: 'cloud3', editKey: 'k', version: 1, storageMode: 'memory' })
    await b.sync.ensureCloudTrip()
    expect(fresh.map.has('tripfly_planner_v2_new')).toBe(true)

    const full = memStorage({ tripfly_planner_v2_l2: '{}' })
    full.setItem = (k: string, v: string) => {
      if (k.startsWith('tripfly_planner_v2_')) throw new Error('QuotaExceeded')
      full.map.set(k, v)
    }
    const c = setup({ storage: full, localDraftId: 'l2' })
    fetchMock.mockResolvedValueOnce({ id: 'cloud4', editKey: 'k', version: 1, storageMode: 'memory' })
    expect(await c.sync.ensureCloudTrip()).toBe(true)
    expect(full.map.has('tripfly_planner_v2_l2')).toBe(true)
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

describe('還沒存上雲端的修改：留一份，存上去才收', () => {
  it('編輯後先留備份（記下從哪個版本改起），送成功就收掉', async () => {
    const storage = memStorage()
    const { state, sync } = setup({ storage })
    connect(sync, 4)
    state.value.title = '改過'
    sync.scheduleCloudSync()
    expect(readUnsyncedEdit(storage, 'trip1')).toMatchObject({ baseVersion: 4, plan: { title: '改過' } })
    fetchMock.mockResolvedValue({ conflict: false, trip: { version: 5, storageMode: 'memory' } })
    await vi.advanceTimersByTimeAsync(100)
    expect(storage.map.has(unsyncedEditKey('trip1'))).toBe(false)
  })

  it('送出途中又改：存成功後備份改成從新版本改起，不收', async () => {
    const storage = memStorage()
    const { state, sync } = setup({ storage })
    connect(sync, 4)
    let resolve!: (v: unknown) => void
    fetchMock.mockReturnValueOnce(new Promise((r) => (resolve = r)))
    const pending = sync.syncStateToCloud()
    state.value.title = '送出後又改'
    resolve({ conflict: false, trip: { version: 5, storageMode: 'memory' } })
    await pending
    expect(readUnsyncedEdit(storage, 'trip1')).toMatchObject({ baseVersion: 5, plan: { title: '送出後又改' } })
  })

  it('衝突、斷線、衝突中繼續改：備份都留著（重新整理才不會丟）', async () => {
    const storage = memStorage()
    const { state, sync } = setup({ storage })
    connect(sync, 3)
    state.value.title = '我的修改'
    sync.scheduleCloudSync()
    fetchMock.mockResolvedValueOnce({ conflict: true, latest: { version: 7, plan: withStops(['x']) } })
    await vi.advanceTimersByTimeAsync(100)
    expect(sync.cloudSyncStatus.value).toBe('conflict')
    state.value.title = '衝突中又改'
    sync.scheduleCloudSync()
    await vi.advanceTimersByTimeAsync(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(readUnsyncedEdit(storage, 'trip1')).toMatchObject({ baseVersion: 3, plan: { title: '衝突中又改' } })

    const offline = setup({ storage: memStorage() })
    connect(offline.sync, 2)
    offline.sync.scheduleCloudSync()
    fetchMock.mockRejectedValueOnce(new Error('offline'))
    await vi.advanceTimersByTimeAsync(100)
    expect(offline.sync.cloudSyncStatus.value).toBe('local')
  })

  it('改用旅伴的版本：備份收掉', async () => {
    const storage = memStorage()
    const { sync } = setup({ storage })
    connect(sync, 3)
    sync.scheduleCloudSync()
    fetchMock.mockResolvedValueOnce({ conflict: true, latest: { version: 7, plan: withStops(['x']) } })
    await vi.advanceTimersByTimeAsync(100)
    sync.applyConflictLatest()
    expect(storage.map.has(unsyncedEditKey('trip1'))).toBe(false)
  })

  it('衝突時列出兩邊不一樣的地方', async () => {
    const { state, sync } = setup()
    connect(sync, 3)
    state.value.title = '我的'
    fetchMock.mockResolvedValueOnce({ conflict: true, latest: { version: 7, plan: { ...withStops(['a', 'b', 'c']), title: '旅伴的' } } })
    await sync.syncStateToCloud()
    expect(sync.conflictDifferences.value).toEqual(['行程名稱', 'D1 景點'])
  })

  it('保留我的版本：從旅伴的版本號接著存，成功後衝突解除、備份收掉', async () => {
    const storage = memStorage()
    const { state, sync } = setup({ storage })
    connect(sync, 3)
    state.value.title = '我的版本'
    sync.scheduleCloudSync()
    fetchMock.mockResolvedValueOnce({ conflict: true, latest: { version: 7, plan: withStops(['x']) } })
    await vi.advanceTimersByTimeAsync(100)
    fetchMock.mockResolvedValueOnce({ conflict: false, trip: { version: 8, storageMode: 'memory' } })
    await sync.keepMineOnConflict()
    expect(fetchMock.mock.calls[1][1].body).toMatchObject({ version: 7, plan: { title: '我的版本' } })
    expect(sync.cloudSyncStatus.value).toBe('synced')
    expect(sync.cloudVersion.value).toBe(8)
    expect(sync.cloudConflictLatest.value).toBeNull()
    expect(storage.map.has(unsyncedEditKey('trip1'))).toBe(false)
  })

  it('不在衝突中呼叫「保留我的版本」：什麼都不做', async () => {
    const { sync } = setup()
    connect(sync, 3)
    await sync.keepMineOnConflict()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
