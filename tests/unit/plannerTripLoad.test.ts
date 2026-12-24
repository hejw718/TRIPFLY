import { describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref } from 'vue'
import { usePlannerTripLoad, type CloudTripResponse } from '~/composables/usePlannerTripLoad'
import { usePlannerTripsSwitcher } from '~/composables/usePlannerTripsSwitcher'
import type { AccountTripRecord, AuthUser, PublishedRecord } from '~/composables/useAuth'
import type { CloudStorageMode, CloudSyncStatus } from '~/composables/usePlannerCloudSync'
import type { PlannerState } from '~/types/travel'
import type { MyTripSummary } from '~/utils/myTrips'
import { normalizeLoadedPlan } from '~/utils/normalizeLoadedPlan'
import { mayBeCloudTripId } from '~/utils/cloudTripId'
import { draftFingerprint, mergeSavedTrips, parseIncomingEditKey, removeTripConfirmCopy, unpublishBeforeRemoveCopy } from '~/utils/savedTrips'
import { makePlace, makeState } from './fixtures'

function memoryStorage(init: Record<string, string> = {}) {
  const map = new Map(Object.entries(init))
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  }
}

const localTrip = (id: string, extra: Partial<MyTripSummary> = {}): MyTripSummary => ({
  id, title: id, cityId: 'busan', destination: '釜山', daysCount: 2, stopsCount: 3, isCloud: false, ...extra,
})
const accountTrip = (id: string, extra: Partial<AccountTripRecord> = {}): AccountTripRecord => ({
  id, title: id, cityId: 'okinawa', daysCount: 3, stopsCount: 4, updatedAt: '2026-01-01', ...extra,
})

describe('utils/savedTrips', () => {
  it('移除確認文案：有雲端副本說明共編連結還打得開；純本機才說找不回來', () => {
    const cloud = removeTripConfirmCopy({ title: '沖繩', daysCount: 4, stopsCount: 9, isCloud: true })
    expect(cloud.title).toBe('從我的行程移除？')
    expect(cloud.confirmLabel).toBe('移除')
    expect(cloud.message).toBe('「沖繩」（4 天・9 站）會從這台裝置和你的帳號清單移除。雲端上的行程不會刪除：拿到共編連結的旅伴還是打得開，你也能用共編連結再開回來。')
    expect(removeTripConfirmCopy({ title: 'x', isCloud: false, editKey: 'k' }).message).toContain('共編連結')
    const local = removeTripConfirmCopy({ title: '釜山', daysCount: 2, stopsCount: 3, isCloud: false })
    expect(local.message).toBe('「釜山」（2 天・3 站）只存在這台裝置，移除後就找不回來了。')
    expect(local.message).not.toContain('帳號')
    expect(unpublishBeforeRemoveCopy('沖繩').message).toContain('先下架才能從清單移除')
    expect(cloud.cancelLabel).toBe('取消')
    // 下架後再問：說明已下架，取消＝保留行程
    const after = removeTripConfirmCopy({ title: '沖繩', daysCount: 4, stopsCount: 9, isCloud: true }, { justUnpublished: true })
    expect(after.title).toBe('已下架，要一併從我的行程移除嗎？')
    expect(after.cancelLabel).toBe('保留行程')
    expect(after.message).toBe('「沖繩」已經下架，其他人看不到公開頁了。要一併移除的話，會從這台裝置和你的帳號清單拿掉（雲端行程不刪，共編連結還打得開）。選「保留行程」就留在你的清單裡，之後還能再公開分享。')
    expect(removeTripConfirmCopy({ title: '釜山' }, { justUnpublished: true }).message).toContain('只存在這台裝置，移除後就找不回來')
  })

  it('合併本機與帳號行程：目前這份第一、帳號行程其次，帳號資料蓋過本機，純空白帳號紀錄略過', () => {
    const list = mergeSavedTrips({
      local: [localTrip('l1'), localTrip('shared', { title: '本機標題', startDate: '2026-05-01' }), localTrip('cur')],
      account: [
        accountTrip('shared', { title: '', editKey: 'k-acc' }),
        accountTrip('blank', { title: '', stopsCount: 0 }),
        accountTrip('acc2'),
      ],
      publishedIds: new Set(),
      activeId: 'cur',
      readEditKey: (id) => (id === 'l1' ? 'k-local' : undefined),
    })
    expect(list.map((t) => t.id)).toEqual(['cur', 'shared', 'acc2', 'l1'])
    expect(list[1]).toMatchObject({ title: '本機標題', editKey: 'k-acc', cityId: 'okinawa', startDate: '2026-05-01', isCloud: true, fromAccount: true })
    expect(list[3].editKey).toBe('k-local')
  })

  it('上架中的空白帳號紀錄受保護，照常列出', () => {
    const list = mergeSavedTrips({
      local: [],
      account: [accountTrip('pub', { title: '', stopsCount: 0 })],
      publishedIds: new Set(['pub']),
      activeId: 'x',
      readEditKey: () => undefined,
    })
    expect(list.map((t) => t.title)).toEqual(['未命名行程'])
  })

  it('共編金鑰優先讀 #key=，沒有才用 ?key=', () => {
    expect(parseIncomingEditKey('#key=a%20b', 'q')).toBe('a b')
    expect(parseIncomingEditKey('#x=1&key=k2', undefined)).toBe('k2')
    expect(parseIncomingEditKey('', ' q ')).toBe('q')
    expect(parseIncomingEditKey('', ['q'])).toBe('')
  })

  it('草稿指紋：畫面補上的預設 2 位大人不算編輯，改成員才算', () => {
    const base = makeState({ title: '' })
    expect(draftFingerprint({ ...base, members: { adults: 2 } as any })).toBe(draftFingerprint(base))
    expect(draftFingerprint({ ...base, members: { adults: 2, kids: 1 } as any })).not.toBe(draftFingerprint(base))
  })

  it('載入修補：重複 id 複製成獨立站並改寫已確認順序；範例飯店換成住宿佔位', () => {
    const plan = makeState({
      days: [
        { dayNumber: 1, title: 'D1', placeIds: ['dup', 'hotel-sample-busan'] },
        { dayNumber: 2, title: 'D2', placeIds: ['x', 'dup'] },
      ],
      customPlaces: [makePlace('dup', 35, 129), makePlace('x', 35, 129)],
      dismissedRouteDays: ['d2:x>dup', 'd1:dup'],
    })
    normalizeLoadedPlan(plan)
    const cloneId = plan.days[1].placeIds[1]
    expect(cloneId).not.toBe('dup')
    expect(plan.dismissedRouteDays).toEqual([`d2:x>${cloneId}`, 'd1:dup'])
    expect(plan.days[0].placeIds).toEqual(['dup', 'hotel-placeholder-busan'])
    expect(plan.customPlaces!.some((p) => p.id === 'hotel-placeholder-busan')).toBe(true)
  })
})

function setupLoad(opts: {
  plannerId?: string
  storage?: Record<string, string>
  location?: { hash?: string; queryKey?: unknown; queryData?: unknown }
  fetchTrip?: (id: string, editKey?: string) => Promise<CloudTripResponse>
  accountTrips?: AccountTripRecord[]
  readonlyQuery?: boolean
} = {}) {
  const state = ref<PlannerState>(makeState({ title: '' }))
  const isCloudReadonly = ref(false)
  const isReadonly = computed(() => Boolean(opts.readonlyQuery) || isCloudReadonly.value)
  const storage = memoryStorage(opts.storage)
  let skipping = false
  const cloud = {
    cloudTripId: ref(''),
    cloudEditKey: ref(''),
    cloudVersion: ref<number | null>(null),
    cloudSyncStatus: ref<CloudSyncStatus>('local'),
    cloudStorageMode: ref<CloudStorageMode>('memory'),
  }
  const draftSaveActivated = ref(false)
  const deps = {
    onRestoredUnsynced: vi.fn(),
    skipNextSync: vi.fn(() => { skipping = true }),
    markSyncedContent: vi.fn(),
    hasUnsyncedChanges: vi.fn(() => true),
    scheduleCloudSync: vi.fn(),
    syncCurrentTripToGoogleAccount: vi.fn(),
    refreshSavedTripsList: vi.fn(),
    setInitialPlannerStep: vi.fn(),
    clearKeyFromUrl: vi.fn(),
    fetchAuthMe: vi.fn(async () => {}),
  }
  const load = usePlannerTripLoad({
    state,
    plannerId: ref(opts.plannerId ?? 'trip1'),
    isReadonly,
    isCloudReadonly,
    totalStopsCount: computed(() => state.value.days.reduce((n, d) => n + d.placeIds.length, 0)),
    draftSaveActivated,
    ...cloud,
    isSkippingNextSync: () => skipping,
    accountTrips: ref(opts.accountTrips ?? []),
    readLocation: () => ({ hash: '', queryKey: undefined, queryData: undefined, ...opts.location }),
    decodeSharePayload: (encoded) => (encoded === 'good' ? makeState({ id: 'trip1', title: '分享來的', days: [{ dayNumber: 1, title: 'D1', placeIds: ['p1'] }] }) : null),
    fetchTrip: opts.fetchTrip ?? (async () => { throw new Error('404') }),
    storage,
    now: () => new Date(2026, 11, 15, 9, 5),
    ...deps,
  })
  return { load, state, storage, cloud, deps, isCloudReadonly, isReadonly, draftSaveActivated, endSkip: () => { skipping = false } }
}

const cloudPlan = () =>
  makeState({ id: 'abc234defg', title: '雲端行程', days: [{ dayNumber: 1, title: 'D1', placeIds: ['a', 'b'] }] })

describe('usePlannerTripLoad：開頁載入', () => {
  it('本機草稿 id（trip-xxx 等，不符合雲端 id 格式）不先問伺服器；雲端格式的 id 才查', async () => {
    const saved = makeState({ id: 'trip-m4x9k2', title: '本機草稿', days: [{ dayNumber: 1, title: 'D1', placeIds: ['a'] }] })
    const fetchTrip = vi.fn(async () => { throw new Error('404') })
    const local = setupLoad({ plannerId: 'trip-m4x9k2', storage: { 'tripfly_planner_v2_trip-m4x9k2': JSON.stringify(saved) }, fetchTrip })
    expect(await local.load.loadInitialTrip()).toBe('local')
    expect(fetchTrip).not.toHaveBeenCalled()
    expect(local.state.value.title).toBe('本機草稿')

    // 雲端格式（伺服器字元集、早期 6 碼也算）照常先查，查不到才退回本機
    for (const cloudId of ['abc234defg', 'abc234']) {
      const f = vi.fn(async () => { throw new Error('404') })
      const c = setupLoad({ plannerId: cloudId, fetchTrip: f })
      expect(await c.load.loadInitialTrip()).toBe('local')
      expect(f).toHaveBeenCalledWith(cloudId, undefined)
    }
  })

  it('雲端行程帶 #key=：可編輯、記下金鑰與本機副本、清網址、同步帳號、進時間軸', async () => {
    const { load, state, storage, cloud, deps, isCloudReadonly, draftSaveActivated } = setupLoad({
      plannerId: 'abc234defg',
      location: { hash: '#key=K1' },
      fetchTrip: async () => ({ id: 'abc234defg', version: 7, updatedAt: '2026-12-01T00:00:00Z', plan: cloudPlan(), storageMode: 'cloudflare-kv' }),
    })
    expect(load.isInitialLoading.value).toBe(true)
    expect(await load.loadInitialTrip()).toBe('cloud')
    expect(state.value.title).toBe('雲端行程')
    expect(state.value.updatedAt).toBe('2026-12-01T00:00:00Z')
    expect(cloud.cloudTripId.value).toBe('abc234defg')
    expect(cloud.cloudVersion.value).toBe(7)
    expect(cloud.cloudEditKey.value).toBe('K1')
    expect(cloud.cloudSyncStatus.value).toBe('synced')
    expect(isCloudReadonly.value).toBe(false)
    expect(storage.map.get('tripfly_edit_key_abc234defg')).toBe('K1')
    expect(deps.clearKeyFromUrl).toHaveBeenCalledTimes(1)
    expect(deps.skipNextSync).toHaveBeenCalled()
    expect(deps.setInitialPlannerStep).toHaveBeenCalledWith(3, undefined)
    expect(draftSaveActivated.value).toBe(true)
    expect(load.isInitialLoading.value).toBe(false)
    await Promise.resolve()
    expect(deps.syncCurrentTripToGoogleAccount).toHaveBeenCalledTimes(1)
    // 帶共編連結打開＝明確動作：以前從我的行程移除過也重新加回帳號
    expect(deps.syncCurrentTripToGoogleAccount).toHaveBeenCalledWith({ restore: true })
  })

  it('雲端行程用本機記住的金鑰打開（沒帶共編連結）：同步帳號但不帶 restore', async () => {
    const { load, deps } = setupLoad({
      plannerId: 'abc234defg',
      storage: { tripfly_edit_key_abc234defg: 'K1' },
      fetchTrip: async () => ({ id: 'abc234defg', version: 1, plan: cloudPlan(), storageMode: 'memory' }),
    })
    expect(await load.loadInitialTrip()).toBe('cloud')
    await Promise.resolve()
    expect(deps.syncCurrentTripToGoogleAccount).toHaveBeenCalledTimes(1)
    expect(deps.syncCurrentTripToGoogleAccount).toHaveBeenCalledWith(undefined)
  })

  it('雲端行程沒帶金鑰：先唯讀；帳號裡存有金鑰就自動恢復編輯', async () => {
    const { load, cloud, isCloudReadonly, storage, deps } = setupLoad({
      plannerId: 'abc234defg',
      fetchTrip: async () => ({ id: 'abc234defg', version: 1, plan: cloudPlan(), storageMode: 'memory' }),
      accountTrips: [accountTrip('abc234defg', { editKey: 'ACC' })],
    })
    await load.loadInitialTrip()
    await Promise.resolve()
    expect(cloud.cloudEditKey.value).toBe('ACC')
    expect(isCloudReadonly.value).toBe(false)
    expect(storage.map.get('tripfly_edit_key_abc234defg')).toBe('ACC')
    // 恢復編輯權限後同步帳號摘要一次（自動存檔不再另外同步雲端行程）
    expect(deps.syncCurrentTripToGoogleAccount).toHaveBeenCalledTimes(1)

    // 帳號裡沒有金鑰：維持唯讀
    const other = setupLoad({ plannerId: 'abc234defg', fetchTrip: async () => ({ id: 'abc234defg', version: 1, plan: cloudPlan(), storageMode: 'memory' }) })
    await other.load.loadInitialTrip()
    await Promise.resolve()
    expect(other.isCloudReadonly.value).toBe(true)
    expect(other.cloud.cloudEditKey.value).toBe('')
  })

  it('私人備註：網址帶金鑰就用金鑰讀；帳號恢復金鑰後補抓備註', async () => {
    const withKey = vi.fn(async (_id: string, key?: string) => ({
      id: 'abc234defg', version: 1, storageMode: 'memory' as const,
      plan: key === 'K1' ? { ...cloudPlan(), privateNotes: { note: '秘密' } } : cloudPlan(),
    }))
    const a = setupLoad({ plannerId: 'abc234defg', location: { hash: '#key=K1' }, fetchTrip: withKey })
    await a.load.loadInitialTrip()
    expect(withKey).toHaveBeenCalledWith('abc234defg', 'K1')
    expect(a.state.value.privateNotes?.note).toBe('秘密')

    const acc = vi.fn(async (_id: string, key?: string) => ({
      id: 'abc234defg', version: 1, storageMode: 'memory' as const,
      plan: key === 'ACC' ? { ...cloudPlan(), privateNotes: { note: '帳號秘密' } } : cloudPlan(),
    }))
    const b = setupLoad({ plannerId: 'abc234defg', fetchTrip: acc, accountTrips: [accountTrip('abc234defg', { editKey: 'ACC' })] })
    await b.load.loadInitialTrip()
    await vi.waitFor(() => expect(b.state.value.privateNotes?.note).toBe('帳號秘密'))
    expect(acc).toHaveBeenNthCalledWith(1, 'abc234defg', undefined)
    expect(acc).toHaveBeenLastCalledWith('abc234defg', 'ACC')
  })

  it('雲端行程的個人票券欄位從本機存檔補回', async () => {
    const local = cloudPlan()
    local.days[0].tickets = { 0: { purchased: true, ticketUrl: 'https://v', note: 'ORD' } } as any
    const remote = cloudPlan()
    remote.days[0].tickets = { 0: { purchased: true } } as any
    const { load, state } = setupLoad({
      plannerId: 'abc234defg',
      storage: { tripfly_planner_v2_abc234defg: JSON.stringify(local), tripfly_edit_key_abc234defg: 'K' },
      fetchTrip: async () => ({ id: 'abc234defg', version: 1, plan: remote, storageMode: 'memory' }),
    })
    await load.loadInitialTrip()
    expect(state.value.days[0].tickets![0]).toMatchObject({ ticketUrl: 'https://v', note: 'ORD' })
  })

  it('網址帶 data：解碼、立刻存本機並拿掉 data 參數；不去打雲端', async () => {
    const fetchTrip = vi.fn()
    const { load, state, storage, deps } = setupLoad({ location: { queryData: 'good' }, fetchTrip })
    expect(await load.loadInitialTrip()).toBe('data')
    expect(fetchTrip).not.toHaveBeenCalled()
    expect(state.value.title).toBe('分享來的')
    expect(JSON.parse(storage.map.get('tripfly_planner_v2_trip1')!).title).toBe('分享來的')
    expect(deps.refreshSavedTripsList).toHaveBeenCalled()
    expect(deps.setInitialPlannerStep).toHaveBeenCalledWith(3, { stripData: true })
  })

  it('唯讀分享的 data：不存本機、保留 data 參數', async () => {
    const { load, storage, deps } = setupLoad({ location: { queryData: 'good' }, readonlyQuery: true })
    await load.loadInitialTrip()
    expect(storage.map.size).toBe(0)
    expect(deps.setInitialPlannerStep).toHaveBeenCalledWith(3, { stripData: false })
  })

  it('雲端找不到就讀本機存檔', async () => {
    const saved = makeState({ title: '本機', days: [{ dayNumber: 1, title: 'D1', placeIds: ['a'] }] })
    const { load, state, deps } = setupLoad({ storage: { tripfly_planner_v2_trip1: JSON.stringify(saved) } })
    expect(await load.loadInitialTrip()).toBe('local')
    expect(state.value.title).toBe('本機')
    expect(deps.setInitialPlannerStep).toHaveBeenCalledWith(3, undefined)
  })
})

describe('usePlannerTripLoad：本機自動存檔', () => {
  it('空白草稿沒實質編輯不存；改標題後才存、標記 draftTouched、排雲端同步', async () => {
    const { load, state, storage, deps, draftSaveActivated } = setupLoad({ plannerId: 'new' })
    expect(load.isInitialLoading.value).toBe(false)
    await load.loadInitialTrip()
    expect(draftSaveActivated.value).toBe(false)
    expect(deps.setInitialPlannerStep).toHaveBeenCalledWith(1, undefined)

    state.value.members = { adults: 2 } as any
    await nextTick()
    expect(storage.map.size).toBe(0)

    state.value.title = '東京五天'
    await nextTick()
    const saved = JSON.parse(storage.map.get('tripfly_planner_v2_new')!)
    expect(saved).toMatchObject({ title: '東京五天', draftTouched: true })
    expect(saved.updatedAt).toBe(new Date(2026, 11, 15, 9, 5).toISOString())
    expect(load.lastSavedAt.value).toBe('09:05')
    expect(deps.scheduleCloudSync).toHaveBeenCalled()
  })

  it('載入既有資料造成的變動不蓋編輯時間；唯讀時完全不存', async () => {
    const saved = makeState({ title: '本機', updatedAt: '2020-01-01T00:00:00Z', days: [{ dayNumber: 1, title: 'D1', placeIds: ['a'] }] })
    const { load, state, storage, isCloudReadonly, endSkip } = setupLoad({ storage: { tripfly_planner_v2_trip1: JSON.stringify(saved) } })
    await load.loadInitialTrip()
    await nextTick()
    expect(JSON.parse(storage.map.get('tripfly_planner_v2_trip1')!).updatedAt).toBe('2020-01-01T00:00:00Z')

    endSkip()
    isCloudReadonly.value = true
    state.value.title = '改了'
    await nextTick()
    expect(JSON.parse(storage.map.get('tripfly_planner_v2_trip1')!).title).toBe('本機')
  })
})

function setupSwitcher(opts: { activeId?: string; published?: PublishedRecord[]; local?: MyTripSummary[]; storage?: Record<string, string> } = {}) {
  const state = ref<PlannerState>(makeState({ days: [{ dayNumber: 1, title: 'D1', placeIds: ['a'] }] }))
  const authUser = ref<AuthUser | null>(null)
  const accountTrips = ref<AccountTripRecord[]>([])
  const myPublished = ref<PublishedRecord[]>(opts.published ?? [])
  const cloudTripId = ref(opts.activeId ?? '')
  const cloudEditKey = ref('')
  const publishedSlug = ref('')
  const storage = memoryStorage(opts.storage)
  const confirms: Array<{ title: string; action: () => void | Promise<void>; cancelLabel?: string }> = []
  let local = opts.local ?? [localTrip('t1'), localTrip('t2')]
  const deps = {
    navigate: vi.fn(),
    syncTripToAccount: vi.fn(async () => {}),
    removeTripFromAccount: vi.fn(async () => {}),
    ensureCloudTrip: vi.fn(async () => true),
    unpublishItinerary: vi.fn(async () => true),
    fetchAuthMe: vi.fn(async () => {}),
    fetchPublished: vi.fn(async () => {}),
  }
  const sw = usePlannerTripsSwitcher({
    state,
    isReadonly: computed(() => false),
    plannerId: ref('t1'),
    cloudTripId,
    cloudEditKey,
    totalStopsCount: computed(() => 1),
    publishedSlug,
    authUser,
    accountTrips,
    myPublished,
    askConfirm: (title, _m, _l, action, options) => void confirms.push({ title, action, cancelLabel: options?.cancelLabel }),
    storage,
    listLocalTrips: () => local,
    findReusableDraftId: () => null,
    ...deps,
  })
  return { sw, state, deps, confirms, storage, authUser, accountTrips, cloudTripId, cloudEditKey, publishedSlug, setLocal: (l: MyTripSummary[]) => { local = l } }
}

describe('usePlannerTripsSwitcher', () => {
  it('打開清單會重新掃描；切到有金鑰的行程會記下金鑰並用 #key= 開', () => {
    const { sw, deps, storage } = setupSwitcher({ storage: { tripfly_edit_key_t2: 'K2' } })
    sw.toggleTripsSwitcher()
    expect(sw.showTripsSwitcher.value).toBe(true)
    expect(sw.savedTripsList.value.map((t) => t.id)).toEqual(['t1', 't2'])
    sw.switchToSavedTrip('t2')
    expect(sw.showTripsSwitcher.value).toBe(false)
    expect(storage.map.get('tripfly_edit_key_t2')).toBe('K2')
    expect(deps.navigate).toHaveBeenCalledWith('/planner/t2#key=K2')
    sw.switchToSavedTrip('t1')
    expect(deps.navigate).toHaveBeenCalledTimes(1)
  })

  it('刪除目前這份：清本機與帳號紀錄，跳到下一份；全部刪光就開新行程', async () => {
    const { sw, deps, confirms, storage, setLocal } = setupSwitcher({ storage: { tripfly_planner_v2_t1: '{}', tripfly_edit_key_t1: 'k' } })
    sw.refreshSavedTripsList()
    await sw.deleteSavedTrip('t1')
    expect(confirms[0].title).toBe('從我的行程移除？')
    setLocal([localTrip('t2')])
    await confirms[0].action()
    expect(storage.map.size).toBe(0)
    expect(deps.removeTripFromAccount).toHaveBeenCalledWith('t1', { remember: true })
    expect(deps.navigate).toHaveBeenLastCalledWith('/planner/t2')

    setLocal([])
    await sw.deleteSavedTrip('t1')
    await confirms[1].action()
    // 不落到 /planner/new（會載入同名的舊草稿），開全新 id
    expect(deps.navigate).toHaveBeenLastCalledWith(expect.stringMatching(/^\/planner\/trip-[a-z0-9]+$/))
  })

  it('已登入刪目前這份：帳號刪除還沒回應也不會跳回剛刪的那份，清單立刻拿掉', async () => {
    const { sw, deps, confirms, accountTrips, authUser, cloudTripId, setLocal } = setupSwitcher({
      activeId: 'c1',
      local: [localTrip('t2')],
      storage: { tripfly_planner_v2_c1: '{}', tripfly_edit_key_c1: 'k' },
    })
    authUser.value = { sub: '1', email: 'e', name: 'n' }
    // 帳號裡的 c1 比本機 t2 新，合併後排第一
    accountTrips.value = [accountTrip('c1', { editKey: 'k', updatedAt: '2099-01-01T00:00:00.000Z' })]
    cloudTripId.value = 'c1'
    // 帳號刪除 API 遲遲不回（模擬網路延遲）
    deps.removeTripFromAccount.mockImplementation(() => new Promise(() => {}))
    sw.refreshSavedTripsList()
    expect(sw.savedTripsList.value[0].id).toBe('c1')
    await sw.deleteSavedTrip('c1')
    setLocal([localTrip('t2')])
    await confirms[0].action()
    expect(deps.removeTripFromAccount).toHaveBeenCalledWith('c1', { remember: true })
    expect(sw.savedTripsList.value.map((t) => t.id)).toEqual(['t2'])
    expect(deps.navigate).toHaveBeenLastCalledWith('/planner/t2')
  })

  it('⋯ 更多操作：同時只展開一列；再按收起；開關清單、切換、移除都會收起', async () => {
    const { sw } = setupSwitcher()
    sw.toggleTripsSwitcher()
    sw.toggleTripMenu('t2')
    expect(sw.openTripMenuId.value).toBe('t2')
    sw.toggleTripMenu('t1')
    expect(sw.openTripMenuId.value).toBe('t1')
    sw.toggleTripMenu('t1')
    expect(sw.openTripMenuId.value).toBe('')
    sw.toggleTripMenu('t2')
    sw.toggleTripsSwitcher()
    expect(sw.openTripMenuId.value).toBe('')
    sw.toggleTripsSwitcher()
    sw.toggleTripMenu('t2')
    sw.switchToSavedTrip('t2')
    expect(sw.openTripMenuId.value).toBe('')
    sw.toggleTripMenu('t2')
    await sw.deleteSavedTrip('t2')
    expect(sw.openTripMenuId.value).toBe('')
  })

  it('上架中的行程要先下架，下架成功才跳刪除確認', async () => {
    const pub: PublishedRecord = { slug: 's1', title: 'x', authorName: 'a', sourcePlannerId: 't2', publishedAt: '', updatedAt: '' }
    const published = [pub]
    const { sw, deps, confirms, publishedSlug } = setupSwitcher({ published })
    // 真的下架會把它從我發布的清單拿掉（useAuth.unpublish）
    deps.unpublishItinerary.mockImplementation(async () => { published.splice(0); return true })
    publishedSlug.value = 's1'
    sw.refreshSavedTripsList()
    await sw.deleteSavedTrip('t2')
    expect(confirms[0].title).toBe('這份行程上架中')
    await confirms[0].action()
    expect(deps.unpublishItinerary).toHaveBeenCalledWith('s1')
    expect(publishedSlug.value).toBe('')
    // 下架成功後跳的移除確認：說明已下架，取消鈕是「保留行程」
    await Promise.resolve(); await Promise.resolve()
    expect(confirms[1].title).toBe('已下架，要一併從我的行程移除嗎？')
    expect(confirms[1].cancelLabel).toBe('保留行程')
  })

  it('登入後有實質內容：還沒建雲端就先建，只試一次', async () => {
    const { deps, authUser } = setupSwitcher()
    authUser.value = { sub: '1', email: 'e', name: 'n' }
    await nextTick()
    expect(deps.ensureCloudTrip).toHaveBeenCalledTimes(1)
    authUser.value = { sub: '2', email: 'e', name: 'n' }
    await nextTick()
    expect(deps.ensureCloudTrip).toHaveBeenCalledTimes(1)
  })

  it('登入自動存檔：已經是雲端行程就不再同步（開頁載入已同步一次），也不重建', async () => {
    const { deps, authUser, cloudEditKey } = setupSwitcher({ activeId: 'c1' })
    cloudEditKey.value = 'k'
    authUser.value = { sub: '1', email: 'e', name: 'n' }
    await nextTick()
    expect(deps.syncTripToAccount).not.toHaveBeenCalled()
    expect(deps.ensureCloudTrip).not.toHaveBeenCalled()
  })

  it('同步進帳號：有內容送出摘要；刪成純空白且沒共編金鑰就從帳號移除', () => {
    const { sw, deps, authUser } = setupSwitcher({ activeId: 'c1' })
    authUser.value = { sub: '1', email: 'e', name: 'n' }
    sw.syncCurrentTripToGoogleAccount()
    expect(deps.syncTripToAccount).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1', title: '測試行程', stopsCount: 1, daysCount: 1, substantive: true }))

    const blank = setupSwitcher({ activeId: 'c2' })
    blank.authUser.value = { sub: '1', email: 'e', name: 'n' }
    blank.accountTrips.value = [accountTrip('c2')]
    blank.state.value = makeState({ title: '' })
    blank.sw.syncCurrentTripToGoogleAccount()
    // 空白草稿清理不記「使用者移除過」，之後補內容還能同步
    expect(blank.deps.removeTripFromAccount).toHaveBeenCalledWith('c2')
    expect(blank.deps.removeTripFromAccount.mock.calls.at(-1)).toHaveLength(1)

    // 明確重新打開（共編連結）才帶 restore
    sw.syncCurrentTripToGoogleAccount({ restore: true })
    expect(deps.syncTripToAccount).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'c1' }), { restore: true })
    expect(blank.deps.syncTripToAccount).not.toHaveBeenCalled()
  })
})

describe('utils/cloudTripId', () => {
  it('雲端 id 字元集外的字（-、i、l、o、0、1、大寫）就一定是本機草稿', () => {
    expect(mayBeCloudTripId('abc234defg')).toBe(true)
    expect(mayBeCloudTripId('ffcygtt2kh')).toBe(true)
    expect(mayBeCloudTripId('abc234')).toBe(true)
    // 'new' 剛好都在字元集裡，載入流程另外排除，不靠這個判斷
    for (const id of ['trip-m4x9k2', 'fork-m4x9k2', 'localtest1', 'ABC234DEFG', '']) {
      expect(mayBeCloudTripId(id)).toBe(false)
    }
  })
})

describe('usePlannerTripLoad：接回上次還沒存上雲端的修改', () => {
  const fetchV = (version: number) => async () => ({ id: 'abc234defg', version, plan: cloudPlan(), storageMode: 'cloudflare-kv' as const })
  const unsynced = (baseVersion: number, title = '我還沒存上去的') =>
    JSON.stringify({ baseVersion, plan: { ...cloudPlan(), title } })

  it('有備份且內容不同：畫面用備份、版本用當時的，讓自動存檔重送（不略過），並提示', async () => {
    const { load, state, cloud, deps, storage } = setupLoad({
      plannerId: 'abc234defg',
      storage: { 'tripfly_edit_key_abc234defg': 'K1', 'tripfly_unsynced_abc234defg': unsynced(5) },
      fetchTrip: fetchV(7),
    })
    expect(await load.loadInitialTrip()).toBe('cloud')
    expect(state.value.title).toBe('我還沒存上去的')
    expect(cloud.cloudVersion.value).toBe(5)
    expect(cloud.cloudEditKey.value).toBe('K1')
    expect(deps.skipNextSync).not.toHaveBeenCalled()
    expect(deps.onRestoredUnsynced).toHaveBeenCalledTimes(1)
    expect(JSON.parse(storage.map.get('tripfly_planner_v2_abc234defg')!).title).toBe('我還沒存上去的')
    await nextTick()
    expect(deps.scheduleCloudSync).toHaveBeenCalled()
  })

  it('備份跟雲端內容一樣（其實存上去了）：用雲端版、收掉備份', async () => {
    const { load, state, cloud, deps, storage } = setupLoad({
      plannerId: 'abc234defg',
      storage: { 'tripfly_edit_key_abc234defg': 'K1', 'tripfly_unsynced_abc234defg': unsynced(5, '雲端行程') },
      fetchTrip: fetchV(7),
    })
    await load.loadInitialTrip()
    expect(state.value.title).toBe('雲端行程')
    expect(cloud.cloudVersion.value).toBe(7)
    expect(deps.skipNextSync).toHaveBeenCalled()
    expect(deps.onRestoredUnsynced).not.toHaveBeenCalled()
    expect(storage.map.has('tripfly_unsynced_abc234defg')).toBe(false)
  })

  it('沒有金鑰（唯讀打開）：不接備份', async () => {
    const { load, state, deps } = setupLoad({
      plannerId: 'abc234defg',
      storage: { 'tripfly_unsynced_abc234defg': unsynced(5) },
      fetchTrip: fetchV(7),
    })
    await load.loadInitialTrip()
    expect(state.value.title).toBe('雲端行程')
    expect(deps.onRestoredUnsynced).not.toHaveBeenCalled()
  })
})
