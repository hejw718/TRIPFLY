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

function setup(overrides: { readonly?: boolean; activated?: boolean; storage?: ReturnType<typeof memStorage>; localDraftId?: string; remote?: { version: number; plan?: PlannerState } } = {}) {
  const state = ref<PlannerState>(withStops(['a', 'b']))
  const readonly = ref(Boolean(overrides.readonly))
  const draftSaveActivated = ref(overrides.activated ?? true)
  const onSynced = vi.fn()
  const onRemoteApplied = vi.fn()
  const remote = overrides.remote ?? { version: 1 }
  const fetchRemoteVersion = vi.fn(async () => ({ version: remote.version }))
  const fetchRemoteTrip = vi.fn(async (id: string) => ({ id, version: remote.version, updatedAt: '2026-12-15T00:00:00Z', plan: JSON.parse(JSON.stringify(remote.plan ?? withStops(['r']))) }))
  const sync = usePlannerCloudSync({
    onRemoteApplied,
    fetchRemoteVersion,
    fetchRemoteTrip,
    state,
    isReadonly: computed(() => readonly.value),
    draftSaveActivated,
    plannerStep: ref(3),
    onSynced,
    debounceMs: 100,
    storage: overrides.storage,
    localDraftId: overrides.localDraftId === undefined ? undefined : ref(overrides.localDraftId),
  })
  return { state, readonly, draftSaveActivated, onSynced, sync, remote, onRemoteApplied, fetchRemoteVersion, fetchRemoteTrip }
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

  it('載入雲端後記已同步基準：開頁變動不回存，真的改了才寫', async () => {
    const { sync, state } = setup()
    connect(sync)
    sync.markSyncedContent(state.value)
    expect(sync.hasUnsyncedChanges()).toBe(false)
    // 開頁造成的變動（同內容換物件、只蓋編輯時間）不排程寫入
    state.value = { ...withStops(['a', 'b']), updatedAt: new Date().toISOString() }
    sync.scheduleCloudSync()
    await vi.advanceTimersByTimeAsync(500)
    expect(fetchMock).not.toHaveBeenCalled()
    // 真的編輯才寫
    state.value = withStops(['a', 'b', 'c'])
    expect(sync.hasUnsyncedChanges()).toBe(true)
    fetchMock.mockResolvedValue({ conflict: false, trip: { version: 2, storageMode: 'memory' } })
    sync.scheduleCloudSync()
    await vi.advanceTimersByTimeAsync(100)
    expect(fetchMock).toHaveBeenCalledTimes(1)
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

  it('預設停手 20 秒才送：連改不會每次都寫', async () => {
    const state = ref<PlannerState>(withStops(['a']))
    const sync = usePlannerCloudSync({
      state,
      isReadonly: computed(() => false),
      draftSaveActivated: ref(true),
      plannerStep: ref(3),
      storage: memStorage(),
    })
    connect(sync)
    fetchMock.mockResolvedValue({ conflict: false, trip: { version: 2, storageMode: 'memory' } })
    // 連改 5 次、每次間隔 6 秒：防抖一直被往後推，一次都沒寫
    for (let i = 0; i < 5; i++) {
      state.value = withStops(['a', `x${i}`])
      sync.scheduleCloudSync()
      await vi.advanceTimersByTimeAsync(6000)
    }
    expect(fetchMock).not.toHaveBeenCalled()
    // 停手後再 6 秒：舊的 5 秒預設到這裡早就送出了，確認真的拉長到 20 秒
    await vi.advanceTimersByTimeAsync(6000)
    expect(fetchMock).not.toHaveBeenCalled()
    // 停手滿 20 秒才送，而且只送一次
    await vi.advanceTimersByTimeAsync(14000)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('內容跟雲端上那份一樣就不寫：存完再按一次、改了又改回來都不送', async () => {
    const storage = memStorage()
    const { sync, state } = setup({ storage })
    connect(sync)
    fetchMock.mockResolvedValue({ conflict: false, trip: { version: 2, storageMode: 'memory' } })
    state.value = withStops(['a', 'c'])
    sync.scheduleCloudSync()
    await vi.advanceTimersByTimeAsync(100)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    // 沒改內容（例如 deep watch 被同樣的值觸發）
    state.value = withStops(['a', 'c'])
    sync.scheduleCloudSync()
    await vi.advanceTimersByTimeAsync(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(sync.cloudSyncStatus.value).toBe('synced')
    // 改了又改回來（防抖還沒送出）；中間被蓋了新的最後編輯時間也算沒變
    state.value = { ...withStops(['a', 'd']), updatedAt: '2027-01-01T00:00:00.000Z' }
    sync.scheduleCloudSync()
    state.value = { ...withStops(['a', 'c']), updatedAt: '2027-01-01T00:00:00.000Z' }
    sync.scheduleCloudSync()
    await vi.advanceTimersByTimeAsync(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(readUnsyncedEdit(storage, 'trip1')).toBeNull()
  })

  it('送出途中改回原樣：那次回來後補送一次，雲端不會停在中間那版', async () => {
    const { sync, state } = setup({ storage: memStorage() })
    connect(sync)
    let resolve!: (v: unknown) => void
    const original = JSON.parse(JSON.stringify(state.value))
    // 先存一次原樣，記下雲端內容
    fetchMock.mockResolvedValueOnce({ conflict: false, trip: { version: 2, storageMode: 'memory' } })
    state.value = withStops(['a', 'first'])
    sync.scheduleCloudSync()
    await vi.advanceTimersByTimeAsync(100)
    state.value = JSON.parse(JSON.stringify(original))
    fetchMock.mockResolvedValueOnce({ conflict: false, trip: { version: 3, storageMode: 'memory' } })
    sync.scheduleCloudSync()
    await vi.advanceTimersByTimeAsync(100)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    // 改成中間版，送出中（回應卡住）改回原樣
    fetchMock.mockImplementationOnce(() => new Promise((r) => { resolve = r }))
    fetchMock.mockResolvedValue({ conflict: false, trip: { version: 5, storageMode: 'memory' } })
    state.value = withStops(['a', 'mid'])
    sync.scheduleCloudSync()
    await vi.advanceTimersByTimeAsync(100)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    state.value = JSON.parse(JSON.stringify(original))
    sync.scheduleCloudSync()
    resolve({ conflict: false, trip: { version: 4, storageMode: 'memory' } })
    await vi.advanceTimersByTimeAsync(300)
    expect(fetchMock).toHaveBeenCalledTimes(4)
    expect(fetchMock.mock.calls[3][1].body.plan.days[0].placeIds).toEqual(['a', 'b'])
    expect(sync.cloudSyncStatus.value).toBe('synced')
  })

  it('切到背景／離開規劃器：等防抖的修改立刻送；沒有排程就不送', async () => {
    const { sync, state } = setup()
    connect(sync)
    fetchMock.mockResolvedValue({ conflict: false, trip: { version: 2, storageMode: 'memory' } })
    sync.flushScheduledSync()
    expect(fetchMock).not.toHaveBeenCalled()
    state.value = withStops(['a', 'z'])
    sync.scheduleCloudSync()
    sync.flushScheduledSync()
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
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

describe('旅伴的修改自動帶進來（checkRemoteUpdate）', () => {
  it('雲端版本比較新、自己沒有還沒存上去的修改：換成最新版，補回個人票券資訊，不回存', async () => {
    const remotePlan = { ...withStops(['x', 'y']), title: '旅伴改的' }
    remotePlan.days[0].tickets = { 0: { purchased: true } } as any
    const { state, sync, onRemoteApplied } = setup({ storage: memStorage(), remote: { version: 5, plan: remotePlan } })
    connect(sync, 3)
    state.value.days[0].placeIds = ['x', 'y']
    state.value.days[0].tickets = { 0: { purchased: true, ticketUrl: 'https://t', note: '訂單' } } as any
    expect(await sync.checkRemoteUpdate()).toBe('applied')
    expect(state.value.title).toBe('旅伴改的')
    expect(state.value.days[0].tickets?.[0]).toMatchObject({ ticketUrl: 'https://t', note: '訂單' })
    expect(sync.cloudVersion.value).toBe(5)
    expect(sync.isSkippingNextSync()).toBe(true)
    expect(onRemoteApplied).toHaveBeenCalledWith(5)
  })

  it('版本一樣：只問版本號，不抓整份', async () => {
    const { sync, fetchRemoteTrip, fetchRemoteVersion } = setup({ remote: { version: 3 } })
    connect(sync, 3)
    expect(await sync.checkRemoteUpdate()).toBe('none')
    expect(fetchRemoteVersion).toHaveBeenCalledTimes(1)
    expect(fetchRemoteTrip).not.toHaveBeenCalled()
  })

  it('自己有修改還沒存上去（排程中、送出中、衝突中、有備份）：不動，連問都不問', async () => {
    for (const prep of [
      (sync: any) => sync.scheduleCloudSync(),
      (sync: any) => { sync.cloudSyncStatus.value = 'syncing' },
      (sync: any) => { sync.cloudSyncStatus.value = 'conflict' },
    ]) {
      const { sync, state, fetchRemoteVersion } = setup({ storage: memStorage(), remote: { version: 9 } })
      connect(sync, 3)
      prep(sync)
      expect(await sync.checkRemoteUpdate()).toBe('skipped')
      expect(fetchRemoteVersion).not.toHaveBeenCalled()
      expect(state.value.title).not.toBe('旅伴改的')
      sync.cancelScheduledSync()
    }
    const store = memStorage({ [unsyncedEditKey('trip1')]: JSON.stringify({ baseVersion: 3, plan: withStops(['m']) }) })
    const withBackup = setup({ storage: store, remote: { version: 9 } })
    connect(withBackup.sync, 3)
    expect(await withBackup.sync.checkRemoteUpdate()).toBe('skipped')
  })

  it('上次斷線沒送出去的修改：檢查時重送；旅伴改過就跳衝突，不會被換掉', async () => {
    const storage = memStorage()
    const { state, sync, fetchRemoteVersion } = setup({ storage, remote: { version: 9 } })
    connect(sync, 3)
    state.value.title = '斷線時改的'
    sync.scheduleCloudSync()
    fetchMock.mockRejectedValueOnce(new Error('offline'))
    await vi.advanceTimersByTimeAsync(100)
    expect(sync.cloudSyncStatus.value).toBe('local')
    fetchMock.mockResolvedValueOnce({ conflict: true, latest: { version: 9, plan: withStops(['x']) } })
    expect(await sync.checkRemoteUpdate()).toBe('skipped')
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1][1].body).toMatchObject({ version: 3, plan: { title: '斷線時改的' } })
    expect(sync.cloudSyncStatus.value).toBe('conflict')
    expect(state.value.title).toBe('斷線時改的')
    expect(fetchRemoteVersion).not.toHaveBeenCalled()
  })

  it('等回應時使用者剛好動了：這次不套', async () => {
    const { state, sync, fetchRemoteVersion } = setup({ storage: memStorage(), remote: { version: 5 } })
    connect(sync, 3)
    fetchRemoteVersion.mockImplementationOnce(async () => {
      state.value.title = '剛好在打字'
      return { version: 5 }
    })
    expect(await sync.checkRemoteUpdate()).toBe('skipped')
    expect(state.value.title).toBe('剛好在打字')
    expect(sync.cloudVersion.value).toBe(3)
  })

  it('唯讀也會更新，而且不設略過（唯讀不回存）', async () => {
    const { sync, state } = setup({ readonly: true, remote: { version: 4, plan: { ...withStops(['z']), title: '新版' } } })
    sync.cloudTripId.value = 'trip1'
    sync.cloudVersion.value = 2
    expect(await sync.checkRemoteUpdate()).toBe('applied')
    expect(state.value.title).toBe('新版')
    expect(sync.isSkippingNextSync()).toBe(false)
  })

  it('沒有雲端行程、網路錯誤：什麼都不做', async () => {
    const { sync, fetchRemoteVersion } = setup()
    expect(await sync.checkRemoteUpdate()).toBe('none')
    connect(sync, 3)
    fetchRemoteVersion.mockRejectedValueOnce(new Error('offline'))
    expect(await sync.checkRemoteUpdate()).toBe('none')
  })
})
