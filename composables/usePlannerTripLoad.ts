// 規劃頁開頁載入與本機自動存檔，從 pages/planner/[id].vue 拆出：
// - loadInitialTrip：依序試雲端行程 → 網址 data 參數 → 本機存檔，載完決定初始步驟
// - 延遲存檔閘門：空白草稿還沒實質編輯前不寫本機
// - state 深層 watch：寫本機、蓋最後編輯時間、排雲端同步
import { ref, watch, type Ref } from 'vue'
import { tripReadHeaders } from '~/utils/privateNotes'
import type { PlannerState } from '~/types/travel'
import type { AccountTripRecord } from '~/composables/useAuth'
import { clearUnsyncedEdit, readUnsyncedEdit, type CloudStorageMode, type CloudSyncStatus } from '~/composables/usePlannerCloudSync'
import { plansHaveSameContent } from '~/utils/planDiff'
import { isPristineBlankTrip } from '~/utils/myTrips'
import { restorePersonalTicketFields } from '~/utils/personalTicketFields'
import { normalizeLoadedPlan } from '~/utils/normalizeLoadedPlan'
import { draftFingerprint, parseIncomingEditKey } from '~/utils/savedTrips'
import { mayBeCloudTripId } from '~/utils/cloudTripId'
import { useAnalytics } from '~/composables/useAnalytics'

type PlannerStep = 1 | 2 | 3 | 4

export interface CloudTripResponse {
  id: string
  version: number
  updatedAt?: string
  plan: PlannerState
  storageMode: CloudStorageMode
}

export interface PlannerTripLoadOptions {
  state: Ref<PlannerState>
  plannerId: Readonly<Ref<string>>
  isReadonly: Readonly<Ref<boolean>>
  isCloudReadonly: Ref<boolean>
  totalStopsCount: Readonly<Ref<number>>
  draftSaveActivated: Ref<boolean>
  cloudTripId: Ref<string>
  cloudEditKey: Ref<string>
  cloudVersion: Ref<number | null>
  cloudSyncStatus: Ref<CloudSyncStatus>
  cloudStorageMode: Ref<CloudStorageMode>
  skipNextSync: () => void
  isSkippingNextSync: () => boolean
  /** 載入雲端內容後記已同步基準，開頁不觸發回存 */
  markSyncedContent: (plan: PlannerState) => void
  hasUnsyncedChanges: () => boolean
  scheduleCloudSync: () => void
  accountTrips: Ref<AccountTripRecord[]>
  fetchAuthMe: () => Promise<unknown>
  syncCurrentTripToGoogleAccount: (options?: { restore?: boolean }) => void
  refreshSavedTripsList: () => void
  setInitialPlannerStep: (fallback: PlannerStep, options?: { stripData?: boolean }) => void
  /** 開頁時的網址資訊：hash（#key=）、?key=、?data= */
  readLocation: () => { hash: string; queryKey: unknown; queryData: unknown }
  /** 讀到共編金鑰後把它從網址列清掉（保留其他參數） */
  clearKeyFromUrl: () => void
  decodeSharePayload: (encoded: string, plannerId: string) => PlannerState | null
  /** 載入時接回了上次還沒存上雲端的修改（頁面提示一下） */
  onRestoredUnsynced?: () => void
  /** 測試注入；預設 $fetch(`/api/trips/:id`)（有金鑰帶在標頭，才拿得到私人備註）、localStorage、目前時間 */
  fetchTrip?: (id: string, editKey?: string) => Promise<CloudTripResponse>
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  now?: () => Date
}

function formatHhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function usePlannerTripLoad(opts: PlannerTripLoadOptions) {
  const {
    state, plannerId, isReadonly, isCloudReadonly, totalStopsCount, draftSaveActivated,
    cloudTripId, cloudEditKey, cloudVersion, cloudSyncStatus, cloudStorageMode,
  } = opts
  const isClient = () => Boolean(opts.storage) || import.meta.client
  const storage = () => opts.storage ?? (import.meta.client ? localStorage : null)
  const now = opts.now ?? (() => new Date())
  const fetchTrip =
    opts.fetchTrip ??
    ((id: string, editKey?: string) =>
      $fetch<CloudTripResponse>(`/api/trips/${encodeURIComponent(id)}`, { headers: tripReadHeaders(editKey) }))

  // 開既有行程時先蓋住半成品時間軸，等雲端／本機資料載完才顯示；全新空白行程不用等
  const isInitialLoading = ref(plannerId.value !== 'new')
  // 自動儲存時間（HH:mm），顯示在標題列
  const lastSavedAt = ref('')
  let draftBaseline: string | null = null

  // 載入完成後呼叫：已有內容的行程直接啟用存檔；空白草稿記下 baseline 等實質編輯
  function initDraftSaveGate() {
    if (cloudTripId.value || !isPristineBlankTrip(state.value)) {
      draftSaveActivated.value = true
      draftBaseline = null
      return
    }
    draftSaveActivated.value = false
    draftBaseline = draftFingerprint(state.value)
  }

  // 自動排／複製帶入的行程內容已實質，載入就存進我的行程，不等使用者再編輯
  function persistLocalNow() {
    if (!draftSaveActivated.value || isReadonly.value) return
    try {
      storage()?.setItem(
        `tripfly_planner_v2_${cloudTripId.value || plannerId.value}`,
        JSON.stringify(state.value),
      )
      opts.refreshSavedTripsList()
    } catch {
      // 忽略容量限制錯誤
    }
  }

  function hasMeaningfulEdit(s: PlannerState): boolean {
    if (totalStopsCount.value > 0) return true
    if (draftBaseline === null) return false
    return draftFingerprint(s) !== draftBaseline
  }

  // 雲端版不含個人票券資訊（憑證連結、訂單編號、購買來源）：初次載入時從本機存檔補回
  // （編輯衝突改用雲端版時由 usePlannerCloudSync 用目前畫面上的狀態補回）。
  function readLocalPlan(tripIds: string[]): PlannerState | null {
    if (!isClient()) return null
    for (const id of tripIds) {
      try {
        const saved = id ? storage()?.getItem(`tripfly_planner_v2_${id}`) : null
        const parsed = saved ? (JSON.parse(saved) as PlannerState) : null
        if (parsed && Array.isArray(parsed.days)) return parsed
      } catch {
        // 本機存檔壞掉就略過
      }
    }
    return null
  }

  function storeEditKeyAndPlan(id: string, key: string, plan: PlannerState) {
    try {
      storage()?.setItem(`tripfly_edit_key_${id}`, key)
      storage()?.setItem(`tripfly_planner_v2_${id}`, JSON.stringify(plan))
    } catch {
      // 忽略本機儲存限制
    }
  }

  // 補抓私人備註：只補備註這一欄；抓的期間使用者已經寫了備註就不蓋掉
  async function loadPrivateNotes(id: string, editKey: string) {
    try {
      const full = await fetchTrip(id, editKey)
      const notes = full?.plan?.privateNotes
      if (!notes || cloudTripId.value !== id || state.value.privateNotes) return
      opts.skipNextSync()
      state.value = { ...state.value, privateNotes: notes }
      opts.markSyncedContent(state.value)
    } catch {
      // 抓不到就算了：備註留在雲端，下次打開再拿
    }
  }

  const MIN_OVERLAY_MS = 1000
  let loadStartedAt = 0

  function finishLoading(options?: { stripData?: boolean }) {
    opts.setInitialPlannerStep(totalStopsCount.value > 0 ? 3 : 1, options)
    const elapsed = loadStartedAt ? Date.now() - loadStartedAt : MIN_OVERLAY_MS
    const remain = MIN_OVERLAY_MS - elapsed
    if (remain > 0 && typeof window !== 'undefined') {
      window.setTimeout(() => {
        isInitialLoading.value = false
      }, remain)
    } else {
      isInitialLoading.value = false
    }
  }

  /** 回傳資料來源：cloud（雲端行程）、data（網址帶入）、local（本機存檔或全新空白） */
  async function loadInitialTrip(): Promise<'cloud' | 'data' | 'local'> {
    loadStartedAt = Date.now()
    const loc = opts.readLocation()
    const id = plannerId.value
    const incomingKey = parseIncomingEditKey(loc.hash, loc.queryKey)
    let storedKey = ''
    if (id !== 'new') {
      try {
        storedKey = storage()?.getItem(`tripfly_edit_key_${id}`) || ''
      } catch {
        storedKey = ''
      }
    }
    const activeKey = incomingKey || storedKey

    if (incomingKey && isClient() && id !== 'new') {
      try {
        opts.clearKeyFromUrl()
      } catch {
        // 忽略
      }
    }

    // 本機草稿（trip-xxx／fork-xxx 等，不符合雲端 id 格式）不先問伺服器：問了一定 404，只是拖慢開頁
    if (id !== 'new' && !loc.queryData && mayBeCloudTripId(id)) {
      try {
        const res = await fetchTrip(id, activeKey || undefined)
        if (res?.plan && Array.isArray(res.plan.days)) {
          // 最後編輯時間以伺服器紀錄為準，本機副本才不會顯示舊站數／尚無編輯紀錄
          if (res.updatedAt) res.plan.updatedAt = res.updatedAt
          normalizeLoadedPlan(res.plan)
          restorePersonalTicketFields(res.plan, readLocalPlan([res.id, id]))
          // 上次還沒存上雲端的修改（衝突、斷線、還沒送出就關頁）：有金鑰才接回來，
          // 用它當畫面並從當時的版本號重送——雲端沒被別人改過就直接存上去，改過就照常跳衝突讓使用者選
          const unsynced = activeKey ? readUnsyncedEdit(storage(), res.id) : null
          const restore = unsynced && !plansHaveSameContent(unsynced.plan, res.plan) ? unsynced : null
          if (unsynced && !restore) clearUnsyncedEdit(storage(), res.id)
          if (restore) {
            normalizeLoadedPlan(restore.plan)
            state.value = restore.plan
          } else {
            opts.skipNextSync()
            state.value = res.plan
          }
          // 記雲端那份為已同步基準：沒接回修改時開頁不回存；接回時內容不同，照常重送
          opts.markSyncedContent(res.plan)
          cloudTripId.value = res.id
          cloudVersion.value = restore ? restore.baseVersion : res.version
          cloudStorageMode.value = res.storageMode
          if (activeKey) {
            cloudEditKey.value = activeKey
            cloudSyncStatus.value = 'synced'
            isCloudReadonly.value = false
            storeEditKeyAndPlan(res.id, activeKey, restore ? restore.plan : res.plan)
            if (restore) opts.onRestoredUnsynced?.()
            void opts.fetchAuthMe().then(() => {
              // 帶共編連結打開＝明確動作：以前從我的行程移除過也重新加回帳號
              opts.syncCurrentTripToGoogleAccount(incomingKey ? { restore: true } : undefined)
            })
          } else {
            // 沒帶共編金鑰時先切換為唯讀；若登入者帳號裡存有這份行程的編輯金鑰，自動還原編輯權限
            isCloudReadonly.value = true
            void opts.fetchAuthMe().then(() => {
              const owned = opts.accountTrips.value.find((t) => t.id === res.id && t.editKey)
              if (owned?.editKey) {
                cloudEditKey.value = owned.editKey
                cloudSyncStatus.value = 'synced'
                isCloudReadonly.value = false
                storeEditKeyAndPlan(res.id, owned.editKey, res.plan)
                // 一開始沒有金鑰，讀到的版本不含私人備註：用帳號裡的金鑰補抓
                void loadPrivateNotes(res.id, owned.editKey)
                // 更新帳號清單的摘要（標題／站數）；開雲端行程只在載入流程同步這一次
                opts.syncCurrentTripToGoogleAccount()
              }
            })
          }
          initDraftSaveGate()
          finishLoading()
          return 'cloud'
        }
      } catch {
        // 雲端找不到時回退本機草稿
      }
    }

    const encoded = typeof loc.queryData === 'string' ? loc.queryData : ''
    if (encoded) {
      const decoded = opts.decodeSharePayload(encoded, id)
      if (decoded) {
        opts.skipNextSync()
        normalizeLoadedPlan(decoded)
        state.value = decoded
        initDraftSaveGate()
        persistLocalNow()
        // 首頁／建立彈窗帶入 step=1 從 STEP1 開始走，不跳步；既有行程直接進時間軸。
        // 已存進本機後把 data 參數拿掉，重新整理讀最新版不被舊 data 蓋掉；
        // 唯讀分享或空白草稿還沒存檔時保留 data，重新整理才不會遺失內容。
        finishLoading({ stripData: draftSaveActivated.value && !isReadonly.value })
        return 'data'
      }
    }

    try {
      const saved = storage()?.getItem(`tripfly_planner_v2_${id}`)
      if (saved) {
        const parsed = JSON.parse(saved) as PlannerState
        if (parsed && Array.isArray(parsed.days)) {
          opts.skipNextSync()
          normalizeLoadedPlan(parsed)
          state.value = parsed
        }
      }
    } catch {
      // 忽略本機儲存讀取失敗
    }
    initDraftSaveGate()
    finishLoading()
    return 'local'
  }

  const { trackEvent } = useAnalytics()
  let saveTracked = false
  watch(
    state,
    (val) => {
      if (!isClient() || isReadonly.value) return
      // 延遲存檔閘門：空白草稿還沒實質編輯前不寫本機、不計份數，
      // 只是點進來看一眼就離開，什麼都不會留下
      if (!draftSaveActivated.value) {
        if (!hasMeaningfulEdit(val)) return
        draftSaveActivated.value = true
        val.draftTouched = true
      }
      // 蓋最後編輯時間供「我的行程」列表排序；載入既有資料（skipNextSync）不算編輯，
      // 5 秒內不重複蓋，避免 deep watch 迴圈
      const current = now()
      const nowMs = current.getTime()
      if (!opts.isSkippingNextSync() && (!cloudTripId.value || opts.hasUnsyncedChanges()) && (!val.updatedAt || nowMs - Date.parse(val.updatedAt) > 5000)) {
        val.updatedAt = new Date(nowMs).toISOString()
      }
      const storageId = cloudTripId.value || plannerId.value
      try {
        storage()?.setItem(`tripfly_planner_v2_${storageId}`, JSON.stringify(val))
        lastSavedAt.value = formatHhmm(current)
        // 自動存檔每改一次就跑，GA 只記這次開啟的第一次實質存檔
        if (!saveTracked && hasMeaningfulEdit(val)) {
          saveTracked = true
          trackEvent('trip_save', { city: val.cityId || '', days: val.days?.length || 0, cloud: cloudTripId.value ? 1 : 0 })
        }
        opts.refreshSavedTripsList()
      } catch {
        // 忽略容量限制錯誤
      }

      opts.scheduleCloudSync()
    },
    { deep: true },
  )

  return {
    isInitialLoading,
    lastSavedAt,
    initDraftSaveGate,
    persistLocalNow,
    readLocalPlan,
    loadInitialTrip,
  }
}
