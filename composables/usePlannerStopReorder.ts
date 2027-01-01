// 規劃器第 3 步「這一天的站點順序」編輯：上移／下移、拖曳排序、移除站點、
// 一鍵套用更順路線與還原原本順序。從 pages/planner/[id].vue 拆出，行為不變。
// 逐站附屬資料（備註、票券、停留、指定時間、交通段、鎖定）由頁面傳入的
// remapDayIndexMaps 跟著站搬；復原堆疊、Toast、確認窗也沿用頁面的。
import { computed, ref, watch, type Ref } from 'vue'
import type { PlannerState } from '~/types/travel'
import { invertOrder, orderFromIds } from '~/utils/dayEdits'

type PlannerDay = PlannerState['days'][number]

/** 有更短的走法卻不推薦的原因（規劃器 routeSuggestion 算出） */
export type RouteSuggestionBlock =
  | { kind: 'unlocated'; count: number }
  | { kind: 'small'; savedMinutes: number; savedKm: number }
  | { kind: 'worse' }
  | { kind: 'time'; names: string[] }

/** 按「只重排順路順序」卻不換時，照原因直說，不說「已經是最順」 */
export function reorderBlockNotice(block: RouteSuggestionBlock): string {
  switch (block.kind) {
    case 'unlocated':
      return `有 ${block.count} 站還沒定位，先補定位才排得出最順的順序。`
    case 'small':
      return block.savedMinutes >= 1
        ? `只省 ${block.savedMinutes} 分鐘，維持原樣就好。`
        : `只少走 ${block.savedKm} 公里，維持原樣就好。`
    case 'worse':
      return '換了反而要走回頭路，維持原樣就好。'
    case 'time':
      return block.names.length > 0
        ? `有更短的走法，但會讓${block.names.slice(0, 2).map((n) => `「${n}」`).join('')}排到營業時間或你寫的時段外，維持原樣比較好。`
        : '有更短的走法，但會多出營業時間或時段的衝突，維持原樣比較好。'
  }
}

export interface PlannerStopReorderOptions {
  state: Ref<PlannerState>
  currentDay: Readonly<Ref<PlannerDay | undefined>>
  currentDayPlaces: Readonly<Ref<{ name?: string }[]>>
  isReadonly: Readonly<Ref<boolean>>
  routeSuggestion: Readonly<Ref<{ hasImprovement: boolean; optimizedPlaces: { id: string }[]; block?: RouteSuggestionBlock }>>
  efficiency: Readonly<Ref<{ score: number }>>
  /** 這天停留＋移動時間；頁面上宣告得比較晚，用 getter 延後讀取 */
  dayTimeSummary: () => { stayHours?: number | string; travelMinutes?: number }
  pushUndoSnapshot: () => void
  remapDayIndexMaps: (day: PlannerDay, newOrderOldIndices: number[]) => void
  showActionToast: (message: string, canUndo?: boolean) => void
  askConfirm: (title: string, message: string, confirmLabel: string, action: () => void) => void
  /** 使用者按「還原原本順序」後的回呼（用來略過這組不喜歡的推薦順序） */
  onUndoOptimized?: () => void
}

export function usePlannerStopReorder(opts: PlannerStopReorderOptions) {
  const {
    currentDay,
    currentDayPlaces,
    isReadonly,
    routeSuggestion,
    efficiency,
    pushUndoSnapshot,
    remapDayIndexMaps,
    showActionToast,
  } = opts

  const optimizedUndo = ref<{
    dayNumber: number
    placeIdsAfter: string[]
    order: number[]
    savedSegments: {
      overrides?: PlannerDay['segmentOverrides']
      passes?: PlannerDay['segmentPasses']
    }
  } | null>(null)
  const previewOptimizedOnMap = ref(true)

  // 當偵測到可優化路線時，預設直接開啟右側地圖雙線對比，減少額外點擊步驟
  watch(
    () => routeSuggestion.value.hasImprovement,
    (has) => {
      previewOptimizedOnMap.value = has
    },
    { immediate: true },
  )

  function applyOptimizedOrder() {
    if (isReadonly.value || !currentDay.value || !routeSuggestion.value.hasImprovement) return
    const day = currentDay.value
    const oldIds = [...day.placeIds]
    const newIds = routeSuggestion.value.optimizedPlaces.map((p) => p.id)
    // 同一個 id 出現多次（起終點同一間飯店）依序對應；站點組成對不上就不套用，免得資料錯位
    const order = orderFromIds(oldIds, newIds)
    if (!order) return
    pushUndoSnapshot()
    const savedSegments = {
      overrides: day.segmentOverrides ? JSON.parse(JSON.stringify(day.segmentOverrides)) : undefined,
      passes: day.segmentPasses ? { ...day.segmentPasses } : undefined,
    }
    day.placeIds = newIds
    // 備註、票券、停留、指定時間、餐別、名稱、交通段、鎖定全部跟著站搬
    remapDayIndexMaps(day, order)
    optimizedUndo.value = {
      dayNumber: day.dayNumber,
      placeIdsAfter: [...newIds],
      order,
      savedSegments,
    }
    previewOptimizedOnMap.value = false
  }

  // 「還原原本順序」：只在同一天、而且套用後站點沒再變動時才提供；
  // 用反向對位把資料搬回原位，套用之後才改的備註等也會留著。
  // 重排時因不再相鄰而拿掉的交通段設定，還原時補回來。
  const canUndoOptimizedOrder = computed(() => {
    const backup = optimizedUndo.value
    const day = currentDay.value
    if (!backup || !day || day.dayNumber !== backup.dayNumber) return false
    return (
      day.placeIds.length === backup.placeIdsAfter.length &&
      day.placeIds.every((id, i) => id === backup.placeIdsAfter[i])
    )
  })

  function undoOptimizedOrder() {
    const backup = optimizedUndo.value
    const day = currentDay.value
    if (isReadonly.value || !day || !backup || !canUndoOptimizedOrder.value) return
    const inverse = invertOrder(backup.order)
    if (!inverse) return
    pushUndoSnapshot()
    const currentIds = [...day.placeIds]
    day.placeIds = inverse.map((i) => currentIds[i])
    remapDayIndexMaps(day, inverse)
    const restoreMissing = <T>(current: Record<number, T> | undefined, saved?: Record<number, T>) => {
      if (!saved) return current
      const next = { ...(current || {}) }
      for (const [k, v] of Object.entries(saved)) {
        if (next[Number(k)] === undefined) next[Number(k)] = v
      }
      return Object.keys(next).length > 0 ? next : undefined
    }
    day.segmentOverrides = restoreMissing(day.segmentOverrides, backup.savedSegments.overrides)
    day.segmentPasses = restoreMissing(day.segmentPasses, backup.savedSegments.passes)
    optimizedUndo.value = null
    opts.onUndoOptimized?.()
  }

  // 一鍵重排這一天：隨時可按，不用等建議卡出現。
  // 這天若已有指定開始時間的站（多半是已預約／已排定的行程），先提示再重排。
  const reorderConfirm = ref(false)
  const reorderNotice = ref('')
  const fixedStartCount = computed(
    () => Object.keys(currentDay.value?.stopStartOverrides || {}).length,
  )
  function requestReorderDay() {
    if (isReadonly.value || !currentDay.value) return
    reorderNotice.value = ''
    if (!routeSuggestion.value.hasImprovement) {
      const block = routeSuggestion.value.block
      if (block) {
        reorderNotice.value = reorderBlockNotice(block)
        return
      }
      const summary = opts.dayTimeSummary()
      const totalMin = Number(summary.stayHours || 0) * 60 + (summary.travelMinutes || 0)
      reorderNotice.value =
        totalMin > 600
          ? '順序已經是最順的了，但這天排太滿，重排也走不完。建議刪掉一站、移到別天，或點某一站換一個近一點的。'
          : '這天已經是最順的順序了，不用重排。'
      return
    }
    if (fixedStartCount.value > 0) {
      reorderConfirm.value = true
      return
    }
    applyOptimizedOrder()
  }

  function confirmReorderDay() {
    reorderConfirm.value = false
    applyOptimizedOrder()
  }

  function removePlaceAt(index: number) {
    if (isReadonly.value || !currentDay.value || typeof index !== 'number') return
    // 開確認窗當下就鎖定站點 id 與實際站名，確認後以 id 精準移除，
    // 不靠可能已變動的 index，也不用「這一站」這種沒資訊的文案。
    const placeId = currentDay.value.placeIds[index]
    if (!placeId) return
    const place = currentDayPlaces.value[index]
    const removedName =
      currentDay.value.stopNameOverrides?.[index]?.trim() || place?.name || '未命名站點'
    opts.askConfirm(
      `移除「${removedName}」？`,
      `「${removedName}」會從這天的行程移除，後面的時間會自動往前接。`,
      '移除',
      () => doRemovePlaceAt(index, placeId, removedName),
    )
  }

  function doRemovePlaceAt(index: number, placeId?: string, removedName = '未命名站點') {
    if (isReadonly.value || !currentDay.value) return
    // 以 id 核對要刪的位置：index 對不上時找該 id 的位置，找不到就不刪，
    // 絕不誤刪別站。同 id 重複時優先刪原本那個位置。
    let targetIndex = index
    if (placeId && currentDay.value.placeIds[targetIndex] !== placeId) {
      targetIndex = currentDay.value.placeIds.indexOf(placeId)
      if (targetIndex < 0) return
    }
    index = targetIndex
    const oldLen = currentDay.value.placeIds.length
    pushUndoSnapshot()
    currentDay.value.placeIds.splice(index, 1)
    const remainingOldIndices = Array.from({ length: oldLen }, (_, i) => i).filter(
      (i) => i !== index,
    )
    remapDayIndexMaps(currentDay.value, remainingOldIndices)
    showActionToast(`已移除「${removedName}」`, true)
  }

  // 把 fromIndex 的站搬到 toIndex，附屬資料一起搬
  function moveStop(fromIndex: number, toIndex: number) {
    const day = currentDay.value
    if (!day) return
    const oldLen = day.placeIds.length
    pushUndoSnapshot()
    const list = day.placeIds
    const [moved] = list.splice(fromIndex, 1)
    list.splice(toIndex, 0, moved)
    const oldIndices = Array.from({ length: oldLen }, (_, i) => i)
    const [movedIdx] = oldIndices.splice(fromIndex, 1)
    oldIndices.splice(toIndex, 0, movedIdx)
    remapDayIndexMaps(day, oldIndices)
    showActionToast(`已調整順序 · 順路程度 ${efficiency.value.score} 分`, true)
  }

  /**
   * 一次套用整串新順序（排序面板按「完成」時用）。收原索引不是 id：
   * 同一間飯店頭尾各出現一次，用 id 對照有歧義。排列不合法整個不套用。
   * 不寫 optimizedUndo，手動搬走一般復原堆疊。
   */
  function applyOrderIndices(order: number[]): boolean {
    const day = currentDay.value
    if (isReadonly.value || !day) return false
    const oldIds = [...day.placeIds]
    if (order.length !== oldIds.length) return false
    const seen = new Set(order)
    if (seen.size !== oldIds.length || order.some((i) => i < 0 || i >= oldIds.length)) return false
    if (order.every((oldIdx, i) => oldIdx === i)) return false
    pushUndoSnapshot()
    day.placeIds = order.map((i) => oldIds[i])
    remapDayIndexMaps(day, order)
    showActionToast(`已調整順序 · 順路程度 ${efficiency.value.score} 分`, true)
    return true
  }

  function movePlace(index: number, direction: -1 | 1) {
    if (isReadonly.value || !currentDay.value) return
    const target = index + direction
    if (target < 0 || target >= currentDay.value.placeIds.length) return
    moveStop(index, target)
  }

  const draggingIndex = ref<number | null>(null)
  const dragOverIndex = ref<number | null>(null)
  const dragOverPosition = ref<'before' | 'after'>('before')

  function onDragStart(index: number, e?: DragEvent) {
    if (isReadonly.value) {
      e?.preventDefault()
      return
    }
    draggingIndex.value = index
    if (e?.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move'
      try {
        e.dataTransfer.setData('text/plain', String(index))
      } catch {
        // 忽略部分瀏覽器限制
      }
    }
  }

  function onDragOver(index: number, e: DragEvent) {
    if (isReadonly.value || draggingIndex.value === null) return
    if (draggingIndex.value === index) {
      dragOverIndex.value = null
      return
    }
    const el = e.currentTarget as HTMLElement | null
    if (el) {
      const rect = el.getBoundingClientRect()
      dragOverPosition.value = e.clientY - rect.top < rect.height / 2 ? 'before' : 'after'
    }
    dragOverIndex.value = index
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'move'
    }
  }

  function onDragEnd() {
    draggingIndex.value = null
    dragOverIndex.value = null
  }

  function onDrop(targetIndex: number) {
    if (isReadonly.value || draggingIndex.value === null || !currentDay.value) {
      onDragEnd()
      return
    }
    const fromIndex = draggingIndex.value
    let insertIndex = dragOverPosition.value === 'after' ? targetIndex + 1 : targetIndex
    if (fromIndex < insertIndex) {
      insertIndex -= 1
    }
    if (fromIndex !== insertIndex) moveStop(fromIndex, insertIndex)
    onDragEnd()
  }

  return {
    optimizedUndo,
    previewOptimizedOnMap,
    applyOptimizedOrder,
    canUndoOptimizedOrder,
    undoOptimizedOrder,
    reorderConfirm,
    reorderNotice,
    fixedStartCount,
    requestReorderDay,
    confirmReorderDay,
    removePlaceAt,
    doRemovePlaceAt,
    movePlace,
    applyOrderIndices,
    draggingIndex,
    dragOverIndex,
    dragOverPosition,
    onDragStart,
    onDragOver,
    onDragEnd,
    onDrop,
  }
}
