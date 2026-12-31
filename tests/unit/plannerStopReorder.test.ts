import { describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { usePlannerStopReorder } from '~/composables/usePlannerStopReorder'
import type { PlannerState } from '~/types/travel'
import { remapDayRecords } from '~/utils/dayEdits'
import { makeState } from './fixtures'

function setup(opts: { ids?: string[]; optimized?: string[]; readonly?: boolean; dayTime?: { stayHours: number; travelMinutes: number } } = {}) {
  const ids = opts.ids ?? ['a', 'b', 'c', 'd']
  const state = ref<PlannerState>(
    makeState({
      days: [
        {
          dayNumber: 1,
          title: '第 1 天',
          placeIds: [...ids],
          stopNotes: Object.fromEntries(ids.map((id, i) => [i, `note-${id}`])),
        } as PlannerState['days'][number],
      ],
    }),
  )
  const readonly = ref(Boolean(opts.readonly))
  const currentDay = computed(() => state.value.days[0])
  const currentDayPlaces = computed(() => currentDay.value.placeIds.map((id) => ({ id, name: `名-${id}` })))
  const optimized = ref<string[] | null>(opts.optimized ?? null)
  const routeSuggestion = computed(() => ({
    hasImprovement: Boolean(optimized.value),
    optimizedPlaces: (optimized.value || []).map((id) => ({ id })),
  }))
  const pushUndoSnapshot = vi.fn()
  const remaps: number[][] = []
  const showActionToast = vi.fn()
  const askConfirm = vi.fn()
  // 還原時記下當下的站序（頁面用它把這組順序記成「已略過」）
  const undoneAt: string[][] = []
  const api = usePlannerStopReorder({
    state,
    currentDay,
    currentDayPlaces,
    isReadonly: computed(() => readonly.value),
    routeSuggestion,
    efficiency: computed(() => ({ score: 88 })),
    dayTimeSummary: () => opts.dayTime ?? { stayHours: 3, travelMinutes: 60 },
    pushUndoSnapshot,
    remapDayIndexMaps: (day, order) => {
      remaps.push(order)
      remapDayRecords(day, order)
    },
    showActionToast,
    askConfirm,
    onUndoOptimized: () => undoneAt.push([...state.value.days[0].placeIds]),
  })
  return { undoneAt, api, state, readonly, optimized, pushUndoSnapshot, remaps, showActionToast, askConfirm }
}

const notes = (s: PlannerState) => s.days[0].placeIds.map((_, i) => (s.days[0] as any).stopNotes?.[i])

describe('usePlannerStopReorder', () => {
  it('上移／下移：站點與備註一起搬，邊界不動', () => {
    const t = setup()
    t.api.movePlace(1, 1)
    expect(t.state.value.days[0].placeIds).toEqual(['a', 'c', 'b', 'd'])
    expect(notes(t.state.value)).toEqual(['note-a', 'note-c', 'note-b', 'note-d'])
    expect(t.pushUndoSnapshot).toHaveBeenCalledTimes(1)
    expect(t.showActionToast).toHaveBeenCalledWith('已調整順序 · 順路程度 88 分', true)
    t.api.movePlace(0, -1)
    t.api.movePlace(3, 1)
    expect(t.pushUndoSnapshot).toHaveBeenCalledTimes(1)
  })

  it('拖曳放到目標後方：往後拖會扣掉自己原本的位置', () => {
    const t = setup()
    t.api.onDragStart(0)
    t.api.dragOverPosition.value = 'after'
    t.api.onDrop(2)
    expect(t.state.value.days[0].placeIds).toEqual(['b', 'c', 'a', 'd'])
    expect(notes(t.state.value)).toEqual(['note-b', 'note-c', 'note-a', 'note-d'])
    expect(t.api.draggingIndex.value).toBeNull()
  })

  it('拖到原位不改資料也不進復原堆疊', () => {
    const t = setup()
    t.api.onDragStart(1)
    t.api.dragOverPosition.value = 'before'
    t.api.onDrop(1)
    expect(t.state.value.days[0].placeIds).toEqual(['a', 'b', 'c', 'd'])
    expect(t.pushUndoSnapshot).not.toHaveBeenCalled()
  })

  it('唯讀時不能移動、拖曳或刪除', () => {
    const t = setup({ readonly: true })
    t.api.movePlace(0, 1)
    t.api.onDragStart(0)
    t.api.onDrop(2)
    t.api.removePlaceAt(1)
    expect(t.state.value.days[0].placeIds).toEqual(['a', 'b', 'c', 'd'])
    expect(t.askConfirm).not.toHaveBeenCalled()
  })

  it('刪除站點：確認後以 id 刪除，index 已變動也不誤刪', () => {
    const t = setup()
    t.api.removePlaceAt(2)
    expect(t.askConfirm).toHaveBeenCalledTimes(1)
    expect(t.askConfirm.mock.calls[0][0]).toBe('移除「名-c」？')
    // 確認前，前面多了一站，c 變成 index 3
    t.state.value.days[0].placeIds.unshift('z')
    t.askConfirm.mock.calls[0][3]()
    expect(t.state.value.days[0].placeIds).toEqual(['z', 'a', 'b', 'd'])
    expect(t.showActionToast).toHaveBeenCalledWith('已移除「名-c」', true)
  })

  it('套用更順路線後可還原，備註回到原站', () => {
    const t = setup({ optimized: ['a', 'c', 'b', 'd'] })
    expect(t.api.previewOptimizedOnMap.value).toBe(true)
    t.api.requestReorderDay()
    expect(t.state.value.days[0].placeIds).toEqual(['a', 'c', 'b', 'd'])
    expect(notes(t.state.value)).toEqual(['note-a', 'note-c', 'note-b', 'note-d'])
    expect(t.api.previewOptimizedOnMap.value).toBe(false)
    expect(t.api.canUndoOptimizedOrder.value).toBe(true)
    t.api.undoOptimizedOrder()
    expect(t.state.value.days[0].placeIds).toEqual(['a', 'b', 'c', 'd'])
    expect(notes(t.state.value)).toEqual(['note-a', 'note-b', 'note-c', 'note-d'])
    expect(t.api.canUndoOptimizedOrder.value).toBe(false)
    // 還原後才通知，記下的是原本順序：同一張推薦卡不會立刻彈回來
    expect(t.undoneAt).toEqual([['a', 'b', 'c', 'd']])
  })

  it('套用後又手動改順序，就不再提供還原', () => {
    const t = setup({ optimized: ['a', 'c', 'b', 'd'] })
    t.api.applyOptimizedOrder()
    t.api.movePlace(0, 1)
    expect(t.api.canUndoOptimizedOrder.value).toBe(false)
  })

  it('有指定開始時間的站：先跳確認，確認後才重排', () => {
    const t = setup({ optimized: ['a', 'c', 'b', 'd'] })
    t.state.value.days[0].stopStartOverrides = { 1: '10:00' } as any
    t.api.requestReorderDay()
    expect(t.api.reorderConfirm.value).toBe(true)
    expect(t.state.value.days[0].placeIds).toEqual(['a', 'b', 'c', 'd'])
    t.api.confirmReorderDay()
    expect(t.api.reorderConfirm.value).toBe(false)
    expect(t.state.value.days[0].placeIds).toEqual(['a', 'c', 'b', 'd'])
  })

  it('已經最順：依這天總時數給不同提示', () => {
    const ok = setup()
    ok.api.requestReorderDay()
    expect(ok.api.reorderNotice.value).toBe('這天已經是最順的順序了，不用重排。')
    const full = setup({ dayTime: { stayHours: 9, travelMinutes: 90 } })
    full.api.requestReorderDay()
    expect(full.api.reorderNotice.value).toContain('這天排太滿')
  })
})
