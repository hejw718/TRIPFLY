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
}

export function usePlannerCloudSync(opts: PlannerCloudSyncOptions) {
  const { state, isReadonly, draftSaveActivated, plannerStep } = opts
  const debounceMs = opts.debounceMs ?? 1200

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
    try {
      const res = await $fetch<{
        id: string
        editKey: string
        version: number
        storageMode: CloudStorageMode
      }>('/api/trips', {
        method: 'POST',
        body: { plan: state.value }
      })
      cloudTripId.value = res.id
      cloudEditKey.value = res.editKey
      cloudVersion.value = res.version
      cloudStorageMode.value = res.storageMode
      cloudSyncStatus.value = 'synced'
      skipNext = true
      state.value = { ...state.value, id: res.id }
      if (import.meta.client) {
        try {
          localStorage.setItem(`tripfly_edit_key_${res.id}`, res.editKey)
          localStorage.setItem(`tripfly_planner_v2_${res.id}`, JSON.stringify(state.value))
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
