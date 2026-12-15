// 規劃器的雲端免登入共編：建立雲端行程、編輯後自動同步（1.2 秒防抖）、版本衝突處理。
// 從 pages/planner/[id].vue 拆出；載入流程（讀雲端／本機）在 composables/usePlannerTripLoad.ts，
// 透過這裡回傳的 ref 寫入雲端 id、金鑰與版本。
import { ref, type Ref } from 'vue'
import type { PlannerState } from '~/types/travel'
import { restorePersonalTicketFields } from '~/utils/personalTicketFields'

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
  /** 測試注入；預設 localStorage */
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>
}

/** 加進舊 id 清單（去重、最多留 10 個）；new／空的不算 */
export function withFormerId(list: string[] | undefined, id: string): string[] | undefined {
  if (!id || id === 'new') return list
  const next = [...(list || []).filter((x) => x !== id), id].slice(-10)
  return next
}

export function usePlannerCloudSync(opts: PlannerCloudSyncOptions) {
  const { state, isReadonly, draftSaveActivated, plannerStep } = opts
  const debounceMs = opts.debounceMs ?? 1200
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
  // 載入既有資料或套用伺服器版本時，下一次 state 變動不是使用者編輯：不回存雲端、不蓋編輯時間
  let skipNext = false

  function skipNextSync() {
    skipNext = true
  }
  function isSkippingNextSync() {
    return skipNext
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

  async function syncStateToCloud() {
    if (!cloudTripId.value || !cloudEditKey.value || isReadonly.value) return
    cloudSyncStatus.value = 'syncing'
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
        opts.onSynced?.()
      }
    } catch {
      cloudSyncStatus.value = 'local'
    }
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
    if (cloudTripId.value && cloudEditKey.value && cloudSyncStatus.value !== 'conflict') {
      cancelScheduledSync()
      cloudSyncStatus.value = 'syncing'
      syncTimer = setTimeout(() => {
        syncTimer = null
        void syncStateToCloud()
      }, debounceMs)
    }
  }

  // 衝突時改用雲端最新版：雲端版不含個人票券資訊，從目前畫面上的狀態補回
  function applyConflictLatest() {
    if (!cloudConflictLatest.value) return
    skipNext = true
    state.value = restorePersonalTicketFields(cloudConflictLatest.value, state.value)
    cloudVersion.value = cloudConflictVersion.value
    cloudConflictLatest.value = null
    cloudConflictVersion.value = null
    cloudSyncStatus.value = 'synced'
  }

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
    skipNextSync,
    isSkippingNextSync,
    cancelScheduledSync
  }
}
