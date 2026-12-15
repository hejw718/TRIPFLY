// 規劃器第 3 步「旅途中」的固定行程鎖定與手動延誤狀態。
// 以站點 index 為鍵、每天一份存在 localStorage（tripfly_delay_<行程 id>_d<第幾天>）；
// 目前這天的狀態放在 ref，換天時重新讀取。從 pages/planner/[id].vue 拆出，行為不變。
// 實際的順延時間表（delayedStops）仍在頁面上算，這裡只管狀態、存取、重映與復原快照。
import { computed, ref, watch, type Ref } from 'vue'
import type { PlannerState } from '~/types/travel'
import { oldToNewIndexMap } from '~/utils/dayEdits'
import {
  loadDelayStateFromStorage,
  saveDelayStateToStorage,
  type DelayPersistenceState,
} from '~/utils/scheduleDelay'

export interface PlannerDelayStateOptions {
  state: Ref<PlannerState>
  currentDay: Readonly<Ref<{ dayNumber: number } | undefined>>
  isReadonly: Readonly<Ref<boolean>>
  /** 第 index 站顯示名稱（鎖定提示用） */
  stopName: (index: number) => string | undefined
  showActionToast: (message: string, canUndo?: boolean) => void
  /** 讀寫存放處（測試用；預設 localStorage） */
  load?: (key: string) => DelayPersistenceState
  save?: (key: string, value: DelayPersistenceState) => void
}

const EMPTY = (): DelayPersistenceState => ({ lockedIndices: [], manualDelays: {} })
const isEmpty = (s: DelayPersistenceState) =>
  s.lockedIndices.length === 0 && Object.keys(s.manualDelays).length === 0

/** 站點重新排列後，把鎖定與延誤搬到新位置；被移除的站不保留（純函式） */
export function remapIndexState(
  lockedIndices: number[],
  manualDelays: Record<number, number>,
  newOrderOldIndices: number[],
): DelayPersistenceState {
  const oldToNew = oldToNewIndexMap(newOrderOldIndices)
  const nextDelays: Record<number, number> = {}
  for (const [k, v] of Object.entries(manualDelays)) {
    const ni = oldToNew.get(Number(k))
    if (ni !== undefined) nextDelays[ni] = v
  }
  return {
    lockedIndices: lockedIndices
      .map((i) => oldToNew.get(i))
      .filter((i): i is number => i !== undefined),
    manualDelays: nextDelays,
  }
}

export function usePlannerDelayState(opts: PlannerDelayStateOptions) {
  const { state, currentDay, isReadonly, showActionToast } = opts
  const load = opts.load ?? loadDelayStateFromStorage
  const save = opts.save ?? saveDelayStateToStorage

  // 固定行程鎖定與延誤順延狀態（提前宣告，供順路推薦演算法與時間軸共用，避免初始化順序錯誤）
  const lockedStopIndices = ref<number[]>([])
  const manualStopDelays = ref<Record<number, number>>({})

  function delayKeyForDay(dayNumber: number) {
    return `tripfly_delay_${state.value.id}_d${dayNumber}`
  }
  const delayStorageKey = computed(() => delayKeyForDay(currentDay.value?.dayNumber || 1))

  function syncDelayStateFromStorage() {
    const saved = load(delayStorageKey.value)
    lockedStopIndices.value = saved.lockedIndices
    manualStopDelays.value = saved.manualDelays
  }

  function persistDelayState() {
    save(delayStorageKey.value, {
      lockedIndices: lockedStopIndices.value,
      manualDelays: manualStopDelays.value,
    })
  }

  // 換天（或換行程）時讀回那一天的鎖定與延誤
  watch(delayStorageKey, () => {
    syncDelayStateFromStorage()
  })

  // 復原堆疊用：每一步記下各天的鎖定／延誤，復原時一起還原
  function captureDelayStates(): Record<number, DelayPersistenceState> {
    const result: Record<number, DelayPersistenceState> = {}
    for (const day of state.value.days) {
      const saved =
        day.dayNumber === currentDay.value?.dayNumber
          ? { lockedIndices: [...lockedStopIndices.value], manualDelays: { ...manualStopDelays.value } }
          : load(delayKeyForDay(day.dayNumber))
      if (!isEmpty(saved)) result[day.dayNumber] = saved
    }
    return result
  }

  function restoreDelayStates(snapshot: Record<number, DelayPersistenceState>) {
    const dayNumbers = new Set([
      ...state.value.days.map((d) => d.dayNumber),
      ...Object.keys(snapshot).map(Number),
    ])
    for (const dayNumber of dayNumbers) {
      save(delayKeyForDay(dayNumber), snapshot[dayNumber] || EMPTY())
    }
    syncDelayStateFromStorage()
  }

  // 目前這天的站點重排／刪除後，鎖定與延誤跟著站搬並存回
  function remapDelayState(newOrderOldIndices: number[]) {
    const next = remapIndexState(lockedStopIndices.value, manualStopDelays.value, newOrderOldIndices)
    lockedStopIndices.value = next.lockedIndices
    manualStopDelays.value = next.manualDelays
    persistDelayState()
  }

  // 別天的鎖定／延誤只存在 localStorage，直接讀出來重映再存回
  function remapStoredDelayState(dayNumber: number, newOrderOldIndices: number[]) {
    const key = delayKeyForDay(dayNumber)
    if (key === delayStorageKey.value) return remapDelayState(newOrderOldIndices)
    const saved = load(key)
    if (isEmpty(saved)) return
    save(key, remapIndexState(saved.lockedIndices, saved.manualDelays, newOrderOldIndices))
  }

  function toggleStopLock(index: number) {
    if (isReadonly.value) return
    const stopName = opts.stopName(index) ?? '此站'
    if (lockedStopIndices.value.includes(index)) {
      lockedStopIndices.value = lockedStopIndices.value.filter((i) => i !== index)
      showActionToast(`已解除鎖定「${stopName}」`, false)
    } else {
      lockedStopIndices.value = [...lockedStopIndices.value, index]
      // 鎖定後移除該站的手動延誤，維持原訂時間
      if (manualStopDelays.value[index]) {
        const next = { ...manualStopDelays.value }
        delete next[index]
        manualStopDelays.value = next
      }
      showActionToast(`已鎖定「${stopName}」，順路重排與延誤時會固定不動`, false)
    }
    persistDelayState()
  }

  function addStopDelay(index: number, deltaMinutes: number) {
    if (isReadonly.value) return
    if (lockedStopIndices.value.includes(index)) return
    const current = manualStopDelays.value[index] || 0
    manualStopDelays.value = {
      ...manualStopDelays.value,
      [index]: current + deltaMinutes,
    }
    persistDelayState()
  }

  // 恢復原訂時間：僅清空延誤，保留所有固定行程鎖定設定
  function resetDayDelays() {
    if (isReadonly.value) return
    manualStopDelays.value = {}
    persistDelayState()
  }

  return {
    lockedStopIndices,
    manualStopDelays,
    delayStorageKey,
    syncDelayStateFromStorage,
    captureDelayStates,
    restoreDelayStates,
    remapDelayState,
    remapStoredDelayState,
    toggleStopLock,
    addStopDelay,
    resetDayDelays,
  }
}
