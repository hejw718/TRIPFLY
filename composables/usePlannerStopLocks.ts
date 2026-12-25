// 規劃器第 3 步的固定行程鎖定（「鎖定此站」：順路重排時固定不動、時間維持原訂）。
// 以站點 index 為鍵、每天一份存在 localStorage（tripfly_delay_<行程 id>_d<第幾天>，
// 沿用舊 key 讓既有鎖定不會消失）；目前這天的狀態放在 ref，換天時重新讀取。
// 舊版「旅途中手動延誤」已移除：讀到的舊延誤一律忽略，下次存檔時清掉。
import { delayStorageKey } from '~/utils/dayStops'
import { computed, ref, watch, type Ref } from 'vue'
import type { PlannerState } from '~/types/travel'
import { oldToNewIndexMap } from '~/utils/dayEdits'
import {
  loadDelayStateFromStorage,
  saveDelayStateToStorage,
  type DelayPersistenceState,
} from '~/utils/scheduleDelay'

/** 復原快照：每天的鎖定站 index（沒有鎖定的天不記） */
export type StopLockSnapshot = Record<number, number[]>

export interface PlannerStopLocksOptions {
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

const stored = (lockedIndices: number[]): DelayPersistenceState => ({ lockedIndices, manualDelays: {} })

/** 站點重新排列後，把鎖定搬到新位置；被移除的站不保留（純函式） */
export function remapLockedIndices(lockedIndices: number[], newOrderOldIndices: number[]): number[] {
  const oldToNew = oldToNewIndexMap(newOrderOldIndices)
  return lockedIndices
    .map((i) => oldToNew.get(i))
    .filter((i): i is number => i !== undefined)
}

export function usePlannerStopLocks(opts: PlannerStopLocksOptions) {
  const { state, currentDay, isReadonly, showActionToast } = opts
  const load = opts.load ?? loadDelayStateFromStorage
  const save = opts.save ?? saveDelayStateToStorage

  // 提前宣告，供順路推薦演算法與時間軸共用，避免初始化順序錯誤
  const lockedStopIndices = ref<number[]>([])

  function keyForDay(dayNumber: number) {
    return delayStorageKey(state.value.id, dayNumber)
  }
  const lockStorageKey = computed(() => keyForDay(currentDay.value?.dayNumber || 1))

  function syncStopLocksFromStorage() {
    lockedStopIndices.value = load(lockStorageKey.value).lockedIndices
  }

  function persist() {
    save(lockStorageKey.value, stored(lockedStopIndices.value))
  }

  // 換天（或換行程）時讀回那一天的鎖定
  watch(lockStorageKey, () => {
    syncStopLocksFromStorage()
  })

  // 復原堆疊用：每一步記下各天的鎖定，復原時一起還原
  function captureStopLocks(): StopLockSnapshot {
    const result: StopLockSnapshot = {}
    for (const day of state.value.days) {
      const locked =
        day.dayNumber === currentDay.value?.dayNumber
          ? [...lockedStopIndices.value]
          : load(keyForDay(day.dayNumber)).lockedIndices
      if (locked.length > 0) result[day.dayNumber] = locked
    }
    return result
  }

  function restoreStopLocks(snapshot: StopLockSnapshot) {
    const dayNumbers = new Set([
      ...state.value.days.map((d) => d.dayNumber),
      ...Object.keys(snapshot).map(Number),
    ])
    for (const dayNumber of dayNumbers) {
      save(keyForDay(dayNumber), stored(snapshot[dayNumber] || []))
    }
    syncStopLocksFromStorage()
  }

  // 目前這天的站點重排／刪除後，鎖定跟著站搬並存回
  function remapStopLocks(newOrderOldIndices: number[]) {
    lockedStopIndices.value = remapLockedIndices(lockedStopIndices.value, newOrderOldIndices)
    persist()
  }

  // 別天的鎖定只存在 localStorage，直接讀出來重映再存回
  function remapStoredStopLocks(dayNumber: number, newOrderOldIndices: number[]) {
    const key = keyForDay(dayNumber)
    if (key === lockStorageKey.value) return remapStopLocks(newOrderOldIndices)
    const locked = load(key).lockedIndices
    if (locked.length === 0) return
    save(key, stored(remapLockedIndices(locked, newOrderOldIndices)))
  }

  function toggleStopLock(index: number) {
    if (isReadonly.value) return
    const stopName = opts.stopName(index) ?? '此站'
    if (lockedStopIndices.value.includes(index)) {
      lockedStopIndices.value = lockedStopIndices.value.filter((i) => i !== index)
      showActionToast(`已解除鎖定「${stopName}」`, false)
    } else {
      lockedStopIndices.value = [...lockedStopIndices.value, index]
      showActionToast(`已鎖定「${stopName}」，順路重排時會固定不動`, false)
    }
    persist()
  }

  return {
    lockedStopIndices,
    syncStopLocksFromStorage,
    captureStopLocks,
    restoreStopLocks,
    remapStopLocks,
    remapStoredStopLocks,
    toggleStopLock,
  }
}
