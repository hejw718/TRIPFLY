// 規劃器的雲端免登入共編：建立雲端行程、編輯後自動同步（停手 5 秒才送，內容沒變不送）、版本衝突處理。
// 從 pages/planner/[id].vue 拆出；載入流程（讀雲端／本機）在 composables/usePlannerTripLoad.ts，
// 透過這裡回傳的 ref 寫入雲端 id、金鑰與版本。
import { computed, ref, type Ref } from 'vue'
import { tripReadHeaders } from '~/utils/privateNotes'
import type { PlannerState } from '~/types/travel'
import { restorePersonalTicketFields } from '~/utils/personalTicketFields'
import { describePlanDifferences } from '~/utils/planDiff'
import { normalizeLoadedPlan } from '~/utils/normalizeLoadedPlan'

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'conflict'
export type CloudStorageMode = 'cloudflare-kv' | 'memory'

export interface PlannerCloudSyncOptions {
  state: Ref<PlannerState>
  isReadonly: Readonly<Ref<boolean>>
  /** 延遲存檔閘門：空白草稿還沒實質編輯前不建雲端行程 */
  draftSaveActivated: Ref<boolean>
  /** 目前步驟；建立雲端行程換網址時保留，重新整理停在同一步 */
  plannerStep: Readonly<Ref<number>>
  /** 雲端存檔成功後（同步到 Google 帳號清單） */
  onSynced?: () => void
  /** 防抖毫秒數（測試用） */
  debounceMs?: number
  /** 建雲端前的本機草稿 id（網址上的 id）；升級成雲端後收掉這份，避免清單出現兩份一樣的行程 */
  localDraftId?: Readonly<Ref<string>>
  /** 旅伴的新版本自動帶進畫面後（頁面提示、清復原紀錄） */
  onRemoteApplied?: (version: number) => void
  /** 測試注入：查雲端版本號／讀整份雲端行程 */
  fetchRemoteVersion?: (id: string) => Promise<{ version: number }>
  fetchRemoteTrip?: (id: string) => Promise<{ id: string; version: number; updatedAt?: string; plan: PlannerState }>
  /** 測試注入；預設 localStorage */
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>
}

type UnsyncedStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * 還沒存上雲端的修改（衝突、斷線、防抖還沒送出就關掉頁面）另外留一份：
 * 載入雲端行程時一律以雲端版為準，不留的話重新整理就會默默丟掉這些修改。
 * baseVersion＝這些修改是從哪個雲端版本改起的，載入時用來判斷有沒有被旅伴改過。
 */
export interface UnsyncedEdit {
  baseVersion: number | null
  plan: PlannerState
}

export const unsyncedEditKey = (id: string) => `tripfly_unsynced_${id}`

export function readUnsyncedEdit(store: Pick<Storage, 'getItem'> | null | undefined, id: string): UnsyncedEdit | null {
  if (!store || !id) return null
  try {
    const raw = store.getItem(unsyncedEditKey(id))
    if (!raw) return null
    const parsed = JSON.parse(raw) as UnsyncedEdit
    if (!parsed?.plan || !Array.isArray(parsed.plan.days)) return null
    return { baseVersion: typeof parsed.baseVersion === 'number' ? parsed.baseVersion : null, plan: parsed.plan }
  } catch {
    return null
  }
}

export function writeUnsyncedEdit(store: UnsyncedStorage | null | undefined, id: string, edit: UnsyncedEdit) {
  if (!store || !id) return
  try {
    store.setItem(unsyncedEditKey(id), JSON.stringify(edit))
  } catch {
    // 容量不夠就算了，至少不影響編輯
  }
}

export function clearUnsyncedEdit(store: UnsyncedStorage | null | undefined, id: string) {
  if (!store || !id) return
  try {
    store.removeItem(unsyncedEditKey(id))
  } catch {
    // 忽略
  }
}

/** 加進舊 id 清單（去重、最多留 10 個）；new／空的不算 */
export function withFormerId(list: string[] | undefined, id: string): string[] | undefined {
  if (!id || id === 'new') return list
  const next = [...(list || []).filter((x) => x !== id), id].slice(-10)
  return next
}

export function usePlannerCloudSync(opts: PlannerCloudSyncOptions) {
  const { state, isReadonly, draftSaveActivated, plannerStep } = opts
  // 停手 20 秒才回存：連續編輯 20 分鐘從約 240 次寫入降到約 60 次。
  // 等待中的修改已先留本機備份（頁面 deep watch 先存本機才呼叫這裡），
  // 關掉頁面重開會補送；切到背景／離開規劃器時立刻送，不等防抖。
  // 代價是共編：旅伴本來就 20 秒輪詢一次，看到對方的改動會從約 25 秒變成約 40 秒。
  const debounceMs = opts.debounceMs ?? 20000
  const storage = () => opts.storage ?? (import.meta.client ? localStorage : null)

  // 本機草稿升級成雲端行程後：雲端那份已存好，舊草稿收掉（不然「切換行程」「我的行程」會有兩份一樣的，
  // 刪了雲端那份還會跳回舊草稿、登入狀態下又被自動升級成新的雲端行程）。
  // 跟著行程 id 的延誤標記、圖鑑打勾一起搬到新 id。舊 id 本身是共編行程（有金鑰）就不動。
  function retireLocalDraft(oldId: string, newId: string) {
    const store = storage()
    if (!store || !oldId || oldId === 'new' || oldId === newId) return
    try {
      if (store.getItem(`tripfly_edit_key_${oldId}`)) return
      const moves: Array<[string, string]> = []
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i)
        if (!key) continue
        if (key.startsWith(`tripfly_delay_${oldId}_d`)) {
          moves.push([key, `tripfly_delay_${newId}_d${key.slice(`tripfly_delay_${oldId}_d`.length)}`])
        } else if (key === `tripfly_check_${oldId}`) {
          moves.push([key, `tripfly_check_${newId}`])
        }
      }
      for (const [from, to] of moves) {
        const value = store.getItem(from)
        if (value !== null && store.getItem(to) === null) store.setItem(to, value)
        store.removeItem(from)
      }
      store.removeItem(`tripfly_planner_v2_${oldId}`)
    } catch {
      // 忽略瀏覽器儲存限制
    }
  }

  const cloudTripId = ref('')
  const cloudEditKey = ref('')
  const cloudVersion = ref<number | null>(null)
  const cloudSyncStatus = ref<CloudSyncStatus>('local')
  const cloudStorageMode = ref<CloudStorageMode>('memory')
  const cloudConflictLatest = ref<PlannerState | null>(null)
  const cloudConflictVersion = ref<number | null>(null)
  const creatingCloudTrip = ref(false)

  let syncTimer: ReturnType<typeof setTimeout> | null = null
  // 雲端上現在那份的內容（建立、存成功、套用雲端版後記下）：內容一樣就不再寫一次。
  // 比對不看 updatedAt：每次編輯都會蓋最後編輯時間（我的行程排序用），改了又改回來內容其實沒變
  let lastSyncedContent: string | null = null
  const contentOf = (plan: PlannerState) => JSON.stringify({ ...plan, updatedAt: undefined })
  let syncInFlight = false
  // 載入既有資料或套用伺服器版本時，下一次 state 變動不是使用者編輯：不回存雲端、不蓋編輯時間
  let skipNext = false

  function skipNextSync() {
    skipNext = true
  }
  function isSkippingNextSync() {
    return skipNext
  }
  // 載入雲端行程後記下已同步基準：之後開頁造成的狀態變動（補備註、還原權限、重算）
  // 內容跟雲端一樣就不回存、不蓋編輯時間；真的改了才寫
  function markSyncedContent(plan: PlannerState = state.value) {
    lastSyncedContent = contentOf(plan)
  }
  function hasUnsyncedChanges() {
    return lastSyncedContent === null || contentOf(state.value) !== lastSyncedContent
  }
  function cancelScheduledSync() {
    if (syncTimer) clearTimeout(syncTimer)
    syncTimer = null
  }

  async function ensureCloudTrip(explicit = true): Promise<boolean> {
    if (cloudTripId.value && cloudEditKey.value) return true
    // 只是滑到 STEP4 看一眼的空白草稿不建雲端；分享／開手冊等明確動作才算實質使用
    if (!explicit && !draftSaveActivated.value) return false
    draftSaveActivated.value = true
    state.value.draftTouched = true
    creatingCloudTrip.value = true
    // 本機草稿升級成雲端會換 id：舊 id 記在行程裡，之前用舊 id 公開分享過的那篇重新公開時才找得回來
    const previousId = opts.localDraftId?.value || state.value.id
    const formerIds = withFormerId(state.value.formerIds, previousId)
    try {
      const res = await $fetch<{
        id: string
        editKey: string
        version: number
        storageMode: CloudStorageMode
      }>('/api/trips', {
        method: 'POST',
        body: { plan: formerIds ? { ...state.value, formerIds } : state.value }
      })
      cloudTripId.value = res.id
      cloudEditKey.value = res.editKey
      cloudVersion.value = res.version
      cloudStorageMode.value = res.storageMode
      cloudSyncStatus.value = 'synced'
      skipNext = true
      state.value = formerIds ? { ...state.value, id: res.id, formerIds } : { ...state.value, id: res.id }
      lastSyncedContent = contentOf(state.value)
      try {
        storage()?.setItem(`tripfly_edit_key_${res.id}`, res.editKey)
        storage()?.setItem(`tripfly_planner_v2_${res.id}`, JSON.stringify(state.value))
      } catch {
        // 忽略瀏覽器儲存限制
      }
      if (import.meta.client) {
        try {
          // 網址換成雲端 id 時保留目前步驟，重新整理還停在同一步；data／key 已由雲端接手，一併清掉
          const url = new URL(window.location.href)
          url.pathname = `/planner/${res.id}`
          url.searchParams.set('step', String(plannerStep.value))
          url.searchParams.delete('data')
          url.searchParams.delete('key')
          url.hash = ''
          window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`)
        } catch {
          // 忽略瀏覽器儲存限制
        }
      }
      // 新的本機副本確定寫進去了才收舊草稿
      try {
        if (storage()?.getItem(`tripfly_planner_v2_${res.id}`)) retireLocalDraft(previousId, res.id)
      } catch {
        // 忽略
      }
      opts.onSynced?.()
      return true
    } catch {
      return false
    } finally {
      creatingCloudTrip.value = false
    }
  }

  /** force：衝突時「保留我的版本」，內容跟上次存的一樣也要蓋過旅伴的版本 */
  async function syncStateToCloud(force = false) {
    if (!cloudTripId.value || !cloudEditKey.value || isReadonly.value) return
    const tripId = cloudTripId.value
    const sent = JSON.stringify(state.value)
    // 改了又改回來：雲端已經是這份，不用再寫
    const sentContent = contentOf(state.value)
    if (!force && sentContent === lastSyncedContent) {
      cloudSyncStatus.value = 'synced'
      clearUnsyncedEdit(storage(), tripId)
      return
    }
    cloudSyncStatus.value = 'syncing'
    syncInFlight = true
    try {
      const res = await $fetch<{
        conflict: boolean
        trip?: { version: number; storageMode: CloudStorageMode }
        latest?: { version: number; plan: PlannerState }
      }>(`/api/trips/${encodeURIComponent(cloudTripId.value)}`, {
        method: 'PUT',
        body: {
          editKey: cloudEditKey.value,
          version: cloudVersion.value ?? undefined,
          plan: state.value
        },
        ignoreResponseError: true
      })
      if (res?.conflict && res.latest) {
        cloudSyncStatus.value = 'conflict'
        cloudConflictLatest.value = res.latest.plan
        cloudConflictVersion.value = res.latest.version
        return
      }
      if (res?.trip) {
        cloudVersion.value = res.trip.version
        cloudStorageMode.value = res.trip.storageMode
        cloudSyncStatus.value = 'synced'
        lastSyncedContent = sentContent
        // 送出的就是現在畫面上的：都存上去了，備份收掉；送出後又有改，備份改成從新版本改起
        if (JSON.stringify(state.value) === sent) clearUnsyncedEdit(storage(), tripId)
        else writeUnsyncedEdit(storage(), tripId, { baseVersion: res.trip.version, plan: state.value })
        opts.onSynced?.()
      }
    } catch {
      cloudSyncStatus.value = 'local'
    } finally {
      syncInFlight = false
      // 送出途中又改、而且那次改動因為送出中沒排程（見 scheduleCloudSync）：補排一次
      if (!syncTimer && cloudSyncStatus.value === 'synced' && contentOf(state.value) !== lastSyncedContent) {
        startSyncTimer()
      }
    }
  }

  function startSyncTimer() {
    cancelScheduledSync()
    cloudSyncStatus.value = 'syncing'
    syncTimer = setTimeout(() => {
      syncTimer = null
      void syncStateToCloud()
    }, debounceMs)
  }

  /** 有排程中的回存就立刻送（切到背景、離開規劃器），不等防抖 */
  function flushScheduledSync() {
    if (!syncTimer) return
    cancelScheduledSync()
    void syncStateToCloud()
  }

  /**
   * state 變動後呼叫（頁面的 deep watch 存完本機後）：
   * 載入／套用伺服器版本造成的變動略過一次；有雲端行程且不在衝突中就防抖後回存。
   */
  function scheduleCloudSync() {
    if (skipNext) {
      skipNext = false
      return
    }
    if (!cloudTripId.value || !cloudEditKey.value || isReadonly.value) return
    // 改回跟雲端一樣（例如復原）：不排程、收掉備份。送出中就照排，等那次回來再比
    if (cloudSyncStatus.value !== 'conflict' && !syncInFlight && contentOf(state.value) === lastSyncedContent) {
      cancelScheduledSync()
      cloudSyncStatus.value = 'synced'
      clearUnsyncedEdit(storage(), cloudTripId.value)
      return
    }
    // 先留一份還沒存上去的修改（衝突中繼續改也留），送成功才收掉
    writeUnsyncedEdit(storage(), cloudTripId.value, { baseVersion: cloudVersion.value, plan: state.value })
    if (cloudSyncStatus.value !== 'conflict') startSyncTimer()
  }

  // 衝突時改用雲端最新版：雲端版不含個人票券資訊，從目前畫面上的狀態補回。自己還沒存上去的修改就不要了
  function applyConflictLatest() {
    if (!cloudConflictLatest.value) return
    skipNext = true
    state.value = restorePersonalTicketFields(cloudConflictLatest.value, state.value)
    cloudVersion.value = cloudConflictVersion.value
    cloudConflictLatest.value = null
    cloudConflictVersion.value = null
    cloudSyncStatus.value = 'synced'
    lastSyncedContent = contentOf(state.value)
    clearUnsyncedEdit(storage(), cloudTripId.value)
  }

  // 衝突時保留自己的版本：從旅伴的最新版本號接著存，旅伴剛剛的修改會被換掉（畫面上先讓使用者確認過）
  async function keepMineOnConflict() {
    if (cloudSyncStatus.value !== 'conflict' || cloudConflictVersion.value === null) return
    cloudVersion.value = cloudConflictVersion.value
    cloudConflictLatest.value = null
    cloudConflictVersion.value = null
    cancelScheduledSync()
    await syncStateToCloud(true)
  }

  // ===== 旅伴的修改自動帶進來 =====
  // 定期（和切回分頁時）問雲端版本號；比畫面上的新，且自己沒有還沒存上去的修改，就換成最新版。
  // 自己有修改還沒存上去時不動：交給回存時的版本檢查跳衝突，兩邊都不會被默默蓋掉。
  const fetchRemoteVersion =
    opts.fetchRemoteVersion ?? ((id: string) => $fetch<{ version: number }>(`/api/trips/${encodeURIComponent(id)}/version`))
  const fetchRemoteTrip =
    opts.fetchRemoteTrip ??
    ((id: string) =>
      // 帶共編金鑰：旅伴改了私人備註也要一起帶進來，不帶的話換成雲端版時備註會從畫面上消失
      $fetch<{ id: string; version: number; updatedAt?: string; plan: PlannerState }>(`/api/trips/${encodeURIComponent(id)}`, {
        headers: tripReadHeaders(cloudEditKey.value)
      }))
  let checkingRemote = false

  function hasLocalChangesPending(id: string) {
    return (
      Boolean(syncTimer) ||
      cloudSyncStatus.value === 'syncing' ||
      cloudSyncStatus.value === 'conflict' ||
      (!isReadonly.value && Boolean(readUnsyncedEdit(storage(), id)))
    )
  }

  async function checkRemoteUpdate(): Promise<'applied' | 'none' | 'skipped'> {
    const id = cloudTripId.value
    if (!id || checkingRemote || cloudVersion.value === null) return 'none'
    // 上次送出失敗（斷線）留下還沒存上去的修改：趁這次重送。雲端沒被改過就存上去，改過就跳衝突讓使用者選
    if (cloudSyncStatus.value === 'local' && !syncTimer && cloudEditKey.value && !isReadonly.value && readUnsyncedEdit(storage(), id)) {
      await syncStateToCloud()
      return 'skipped'
    }
    if (hasLocalChangesPending(id)) return 'skipped'
    checkingRemote = true
    // 先記下現在的畫面：等回應這段時間使用者動過就不套
    const before = JSON.stringify(state.value)
    try {
      const remote = await fetchRemoteVersion(id)
      if (!remote || cloudVersion.value === null || remote.version <= cloudVersion.value) return 'none'
      const trip = await fetchRemoteTrip(id)
      if (cloudTripId.value !== id || JSON.stringify(state.value) !== before || hasLocalChangesPending(id)) return 'skipped'
      if (!trip?.plan || !Array.isArray(trip.plan.days) || cloudVersion.value === null || trip.version <= cloudVersion.value) return 'none'
      if (trip.updatedAt) trip.plan.updatedAt = trip.updatedAt
      normalizeLoadedPlan(trip.plan)
      // 唯讀不會回存，不用略過；可編輯時這次變動是載入，不算編輯
      if (!isReadonly.value) skipNext = true
      state.value = restorePersonalTicketFields(trip.plan, state.value)
      cloudVersion.value = trip.version
      lastSyncedContent = contentOf(state.value)
      opts.onRemoteApplied?.(trip.version)
      return 'applied'
    } catch {
      return 'none'
    } finally {
      checkingRemote = false
    }
  }

  /** 開始自動檢查：每 intervalMs 一次（分頁在前景才問），切回分頁／視窗時立刻問（5 秒內不重複）。回傳停止函式 */
  function startRemoteWatch(intervalMs = 20000): () => void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return () => {}
    let lastCheck = 0
    const check = (force: boolean) => {
      // 切到背景：等防抖的修改立刻送，旅伴不用等、手機被系統收掉也不會卡在本機
      if (document.visibilityState === 'hidden') {
        flushScheduledSync()
        return
      }
      const now = Date.now()
      if (!force && now - lastCheck < 5000) return
      lastCheck = now
      void checkRemoteUpdate()
    }
    const timer = setInterval(() => check(true), intervalMs)
    const onFocus = () => check(false)
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener('focus', onFocus)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onFocus)
      window.removeEventListener('focus', onFocus)
    }
  }

  /** 衝突時兩邊不一樣的地方（給使用者選版本前看） */
  const conflictDifferences = computed(() =>
    cloudConflictLatest.value ? describePlanDifferences(state.value, cloudConflictLatest.value) : [],
  )

  return {
    cloudTripId,
    cloudEditKey,
    cloudVersion,
    cloudSyncStatus,
    cloudStorageMode,
    cloudConflictLatest,
    cloudConflictVersion,
    creatingCloudTrip,
    ensureCloudTrip,
    syncStateToCloud,
    scheduleCloudSync,
    applyConflictLatest,
    keepMineOnConflict,
    conflictDifferences,
    checkRemoteUpdate,
    startRemoteWatch,
    skipNextSync,
    isSkippingNextSync,
    markSyncedContent,
    hasUnsyncedChanges,
    cancelScheduledSync,
    flushScheduledSync
  }
}
