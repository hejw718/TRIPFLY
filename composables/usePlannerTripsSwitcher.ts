// 規劃頁的多行程管理：列出這台裝置與 Google 帳號裡的行程、切換、刪除、新增空白行程，
// 以及把目前行程同步進帳號清單。從 pages/planner/[id].vue 拆出。
import { computed, ref, watch, type Ref } from 'vue'
import type { PlannerState } from '~/types/travel'
import type { AccountTripRecord, AuthUser, PublishedRecord } from '~/composables/useAuth'
import { isSameAccountTripSummary } from '~/utils/accountTripSync'
import { blankPlannerPath, findReusableBlankDraftId, hasSubstantiveContent, listMyTrips, removeLocalTrips } from '~/utils/myTrips'
import {
  mergeSavedTrips,
  removeTripConfirmCopy,
  unpublishBeforeRemoveCopy,
  type SavedTripSummary,
} from '~/utils/savedTrips'

export type { SavedTripSummary } from '~/utils/savedTrips'

type AskConfirm = (
  title: string,
  message: string,
  confirmLabel: string,
  action: () => void | Promise<void>,
  options?: { scrollTopAfter?: boolean; cancelLabel?: string },
) => void

export interface PlannerTripsSwitcherOptions {
  state: Ref<PlannerState>
  isReadonly: Readonly<Ref<boolean>>
  plannerId: Readonly<Ref<string>>
  cloudTripId: Ref<string>
  cloudEditKey: Ref<string>
  totalStopsCount: Readonly<Ref<number>>
  publishedSlug: Ref<string>
  authUser: Ref<AuthUser | null>
  accountTrips: Ref<AccountTripRecord[]>
  myPublished: Ref<PublishedRecord[]>
  fetchAuthMe: () => Promise<unknown>
  fetchPublished: () => Promise<unknown>
  unpublishItinerary: (slug: string) => Promise<boolean>
  syncTripToAccount: (
    record: Omit<AccountTripRecord, 'updatedAt'> & { updatedAt?: string },
    options?: { restore?: boolean },
  ) => Promise<unknown>
  removeTripFromAccount: (tripId: string, options?: { remember?: boolean }) => Promise<unknown>
  ensureCloudTrip: () => Promise<unknown>
  askConfirm: AskConfirm
  navigate: (path: string) => unknown
  /** 測試注入；預設讀 localStorage */
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  listLocalTrips?: typeof listMyTrips
  findReusableDraftId?: typeof findReusableBlankDraftId
}

export function usePlannerTripsSwitcher(opts: PlannerTripsSwitcherOptions) {
  const {
    state, isReadonly, plannerId, cloudTripId, cloudEditKey, totalStopsCount, publishedSlug,
    authUser, accountTrips, myPublished,
  } = opts
  const storage = () => opts.storage ?? (import.meta.client ? localStorage : null)
  const listLocalTrips = opts.listLocalTrips ?? listMyTrips
  const findReusableDraftId = opts.findReusableDraftId ?? findReusableBlankDraftId
  const isClient = () => Boolean(opts.storage) || import.meta.client
  const activeTripId = () => cloudTripId.value || plannerId.value

  const showTripsSwitcher = ref(false)
  /** 切換行程清單裡展開「⋯」更多操作的行程 id（與我的行程頁同樣收進 ⋯，避免誤觸移除） */
  const openTripMenuId = ref('')
  function toggleTripMenu(tripId: string) {
    openTripMenuId.value = openTripMenuId.value === tripId ? '' : tripId
  }
  const savedTripsList = ref<SavedTripSummary[]>([])

  function refreshSavedTripsList() {
    if (!isClient()) return
    // 與 /my-trips 列表共用同一份掃描（最近編輯排最前），並合併已登入 Google 帳號的跨裝置行程
    savedTripsList.value = mergeSavedTrips({
      local: listLocalTrips(),
      account: accountTrips.value,
      publishedIds: new Set(myPublished.value.map((item) => item.sourcePlannerId)),
      activeId: activeTripId(),
      readEditKey: (id) => {
        try {
          return storage()?.getItem(`tripfly_edit_key_${id}`) || undefined
        } catch {
          // 忽略無痕模式錯誤
          return undefined
        }
      },
    })
  }

  watch(accountTrips, () => {
    refreshSavedTripsList()
  })

  // 實質內容判斷與我的行程共用同一函式（utils/myTrips hasSubstantiveContent）：
  // 有站點／機票／住宿／自訂標題目的地／已分享等任一，才算正式行程。
  const hasSubstantive = computed(() =>
    hasSubstantiveContent(state.value, {
      shared: Boolean(
        publishedSlug.value ||
          myPublished.value.some((item) => item.sourcePlannerId === activeTripId()),
      ),
    }),
  )

  /** restore：用共編連結明確打開時帶，讓以前移除過的行程重新加回帳號 */
  function syncCurrentTripToGoogleAccount(options: { restore?: boolean } = {}) {
    if (!authUser.value || !cloudTripId.value || isReadonly.value) return
    // 純空白（0 站未命名無實質內容）不進帳號同步；已分享（有共編金鑰／上架中）受保護照常同步。
    // 曾經同步過、後來被刪到純空白的，從帳號清單移除（本機草稿還在）。
    if (!hasSubstantive.value && !cloudEditKey.value) {
      if (accountTrips.value.some((t) => t.id === cloudTripId.value)) {
        void opts.removeTripFromAccount(cloudTripId.value)
      }
      return
    }
    const record = {
      id: cloudTripId.value,
      editKey: cloudEditKey.value || undefined,
      title: state.value.title || '未命名行程',
      cityId: state.value.cityId,
      daysCount: state.value.days.length,
      stopsCount: totalStopsCount.value,
      startDate: state.value.startDate,
      // 編輯時間用行程本身的，不用打開的時間：只是開來看不算編輯
      updatedAt: state.value.updatedAt || undefined,
      substantive: hasSubstantive.value || undefined,
    }
    // 摘要跟帳號清單裡的一模一樣（只是開頁看一眼）：不送、不寫雲端、不動排序
    if (!options.restore && isSameAccountTripSummary(accountTrips.value.find((t) => t.id === record.id), record)) return
    if (options.restore) void opts.syncTripToAccount(record, { restore: true })
    else void opts.syncTripToAccount(record)
  }

  // 登入後自動把這份行程存進帳號（新增／複製來的都算）：
  // 有實質內容才升級正式行程，純空白不進帳號；還沒建雲端行程就先建（建好後 onSynced 會同步帳號），
  // 之後換手機登入就找得到。訪客不擋，只提示。
  // 已經是雲端行程的不在這裡同步：開頁載入流程（usePlannerTripLoad）會同步一次，
  // 這裡再送會讓每次打開都同步兩次。
  let autoAccountSaveTried = false
  watch([authUser, hasSubstantive], () => {
    if (autoAccountSaveTried || isReadonly.value) return
    if (!authUser.value || !hasSubstantive.value) return
    autoAccountSaveTried = true
    if (!cloudTripId.value) {
      void opts.ensureCloudTrip()
    }
  })

  function toggleTripsSwitcher() {
    openTripMenuId.value = ''
    if (!showTripsSwitcher.value) {
      refreshSavedTripsList()
    }
    showTripsSwitcher.value = !showTripsSwitcher.value
  }

  function createBrandNewTrip() {
    showTripsSwitcher.value = false
    // 已有一份 0 站草稿就重用它，不要每按一次新增就多一份空白；沒有就開全新 id
    opts.navigate(blankPlannerPath(findReusableDraftId()))
  }

  function switchToSavedTrip(targetId: string) {
    openTripMenuId.value = ''
    showTripsSwitcher.value = false
    if (targetId === activeTripId()) return
    const matched = savedTripsList.value.find((t) => t.id === targetId)
    if (matched?.editKey) {
      try {
        storage()?.setItem(`tripfly_edit_key_${targetId}`, matched.editKey)
      } catch {
        // 忽略
      }
      opts.navigate(`/planner/${targetId}#key=${encodeURIComponent(matched.editKey)}`)
      return
    }
    opts.navigate(`/planner/${targetId}`)
  }

  /** justUnpublished：剛從「先下架」走過來，確認框要說明已下架、取消＝保留行程 */
  async function deleteSavedTrip(targetId: string, options: { justUnpublished?: boolean } = {}) {
    if (!isClient()) return
    openTripMenuId.value = ''
    const target = savedTripsList.value.find((t) => t.id === targetId)
    const title = target?.title || '未命名行程'
    // 上架中的行程不能直接移除（公開快照會變孤兒）：先下架，下架後再跳移除確認
    await opts.fetchAuthMe()
    if (authUser.value) await opts.fetchPublished()
    const live = myPublished.value.find((item) => item.sourcePlannerId === targetId)
    if (live) {
      const copy = unpublishBeforeRemoveCopy(title)
      opts.askConfirm(
        copy.title,
        copy.message,
        copy.confirmLabel,
        async () => {
          const ok = await opts.unpublishItinerary(live.slug)
          if (ok) {
            if (publishedSlug.value === live.slug) publishedSlug.value = ''
            void deleteSavedTrip(targetId, { justUnpublished: true })
          }
        },
        { scrollTopAfter: true },
      )
      return
    }
    // 只從這台裝置與帳號清單移除；雲端行程本身不刪（共編連結還打得開）
    const copy = removeTripConfirmCopy({
      title,
      daysCount: target?.daysCount,
      stopsCount: target?.stopsCount,
      isCloud: target?.isCloud,
      editKey: target?.editKey ?? (storage()?.getItem(`tripfly_edit_key_${targetId}`) || undefined),
    }, options)
    opts.askConfirm(
      copy.title,
      copy.message,
      copy.confirmLabel,
      () => doDeleteSavedTrip(targetId),
      { scrollTopAfter: true, cancelLabel: copy.cancelLabel },
    )
  }

  function doDeleteSavedTrip(targetId: string) {
    if (!isClient()) return
    // 帳號刪除是非同步的：先在畫面上拿掉，不等 API 回應，
    // 否則清單裡還有剛刪的那份，刪目前行程會跳回它自己（還可能被自動存檔救回來）
    accountTrips.value = accountTrips.value.filter((t) => t.id !== targetId)
    removeLocalTrips([targetId], storage())
    void opts.removeTripFromAccount(targetId, { remember: true })
    refreshSavedTripsList()
    if (targetId === activeTripId()) {
      showTripsSwitcher.value = false
      const nextTrip = savedTripsList.value.find((t) => t.id !== targetId)
      if (nextTrip) {
        opts.navigate(`/planner/${nextTrip.id}`)
      } else {
        createBrandNewTrip()
      }
    }
  }

  return {
    showTripsSwitcher,
    openTripMenuId,
    toggleTripMenu,
    savedTripsList,
    refreshSavedTripsList,
    hasSubstantive,
    syncCurrentTripToGoogleAccount,
    toggleTripsSwitcher,
    createBrandNewTrip,
    switchToSavedTrip,
    deleteSavedTrip,
  }
}
