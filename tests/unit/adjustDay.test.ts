import { describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { usePlannerAdjustDay } from '~/composables/usePlannerAdjustDay'
import type { Place, PlannerState } from '~/types/travel'
import {
  countSwappableStops,
  findEmptiestOtherDay,
  findRainSwapTargets,
  findSlimCandidates,
  nearbyUnusedPlaces,
  planRainSwap,
  planSwapBatch,
  slimMoveInsertAt,
} from '~/utils/adjustDay'
import { makePlace, makeState } from './fixtures'

const isBase = (p: Place) => p.category === '住宿區域' || /機場/.test(p.name)
const hotel = makePlace('hotel', 35.1, 129.0, { name: '飯店', category: '住宿區域', stayMinutes: 30 })
const spot = (id: string, lng: number, extra: Partial<Place> = {}) =>
  makePlace(id, 35.1, lng, { name: id, stayMinutes: 60, ...extra })

describe('utils/adjustDay', () => {
  it('瘦身候選：不含起終點與指定時間的站，省最多的排前面，最多 2 個', () => {
    const places = [hotel, spot('a', 129.01), spot('b', 129.02), spot('c', 129.2), hotel]
    const stays: Record<number, number> = { 1: 60, 2: 120, 3: 60 }
    const result = findSlimCandidates({
      places,
      fixedStarts: { 2: '13:00' },
      stayMinutes: (i) => stays[i] ?? 30,
      mode: 'transit',
      dayEndMin: 20 * 60,
      isBaseStop: isBase,
    })
    expect(result.map((r) => r.idx)).toEqual([3, 1])
    expect(result[0].saved).toBeGreaterThan(result[1].saved)
    expect(result[0].endAfter).toBe(20 * 60 - result[0].saved)
  })

  it('最空的一天：避開今天，同站數取前面的天', () => {
    const days = [
      { dayNumber: 1, placeIds: [] },
      { dayNumber: 2, placeIds: ['x'] },
      { dayNumber: 3, placeIds: ['y'] },
    ]
    expect(findEmptiestOtherDay(days, 1)).toEqual({ dayNumber: 2, count: 1 })
    expect(findEmptiestOtherDay(days, 2)).toEqual({ dayNumber: 1, count: 0 })
    expect(findEmptiestOtherDay([{ dayNumber: 1, placeIds: [] }], 1)).toBeNull()
  })

  it('移到別天：目標天最後是飯店／機場就插在它前面', () => {
    expect(slimMoveInsertAt(3, [spot('a', 1), spot('b', 1), hotel], isBase)).toBe(2)
    expect(slimMoveInsertAt(2, [spot('a', 1), spot('b', 1)], isBase)).toBe(2)
    // 只有一站（就是飯店）時放在它後面
    expect(slimMoveInsertAt(1, [hotel], isBase)).toBe(1)
    expect(slimMoveInsertAt(0, [], isBase)).toBe(0)
  })

  it('候選池：排除已排過與起終點，依離今天中心由近到遠', () => {
    const far = spot('far', 129.5)
    const near = spot('near', 129.02)
    const used = spot('used', 129.01)
    const pool = nearbyUnusedPlaces({
      pool: [far, used, hotel, near],
      dayPlaces: [spot('a', 129.0), spot('b', 129.04)],
      usedIds: new Set(['used']),
      isBaseStop: isBase,
    })
    expect(pool.map((p) => p.id)).toEqual(['near', 'far'])
    const indoor = nearbyUnusedPlaces({
      pool: [far, near],
      dayPlaces: [],
      usedIds: new Set(),
      isBaseStop: isBase,
      filter: (p) => p.id === 'far',
    })
    expect(indoor.map((p) => p.id)).toEqual(['far'])
  })

  it('換一批：起終點與指定時間的站保留原位，其他換新且不帶舊資料（oldIdx -1）', () => {
    const places = [hotel, spot('a', 129.01), spot('b', 129.02)]
    expect(countSwappableStops(places, { 2: '15:00' }, isBase)).toBe(1)
    const n1 = spot('n1', 129.011)
    const byId = new Map([...places, n1].map((p) => [p.id, p]))
    const { slots, dropped } = planSwapBatch({
      placeIds: places.map((p) => p.id),
      places,
      fixedStarts: { 2: '15:00' },
      replacements: [n1],
      resolvePlace: (id) => byId.get(id),
      mode: 'transit',
      dayNumber: 2,
      startMin: 9 * 60,
      isBaseStop: isBase,
    })
    expect(dropped).toBe(0)
    expect(slots).toEqual([
      { id: 'hotel', oldIdx: 0 },
      { id: 'n1', oldIdx: -1 },
      { id: 'b', oldIdx: 2 },
    ])
  })

  it('換一批：候選不夠時剩下的站保留', () => {
    const places = [spot('a', 129.01), spot('b', 129.02)]
    const n1 = spot('n1', 129.011)
    const byId = new Map([...places, n1].map((p) => [p.id, p]))
    const { slots } = planSwapBatch({
      placeIds: ['a', 'b'],
      places,
      fixedStarts: {},
      replacements: [n1],
      resolvePlace: (id) => byId.get(id),
      mode: 'transit',
      dayNumber: 2,
      startMin: 9 * 60,
      isBaseStop: isBase,
    })
    expect(slots).toEqual([{ id: 'n1', oldIdx: -1 }, { id: 'b', oldIdx: 1 }])
  })

  it('換一批：換完會爆到隔天凌晨就拿掉停留最長的站，至少留 2 站', () => {
    const places = [spot('a', 129.0), spot('b', 129.001), spot('c', 129.002), spot('d', 129.003)]
    const long = [
      spot('n1', 129.0, { stayMinutes: 240 }),
      spot('n2', 129.001, { stayMinutes: 600 }),
      spot('n3', 129.002, { stayMinutes: 120 }),
      spot('n4', 129.003, { stayMinutes: 90 }),
    ]
    const byId = new Map([...places, ...long].map((p) => [p.id, p]))
    const { slots, dropped } = planSwapBatch({
      placeIds: places.map((p) => p.id),
      places,
      fixedStarts: {},
      replacements: long,
      resolvePlace: (id) => byId.get(id),
      mode: 'transit',
      dayNumber: 2,
      startMin: 9 * 60,
      isBaseStop: isBase,
    })
    // 9:00 + 1050 分鐘停留會超過 24:00 → 先拿掉 600 分的 n2
    expect(dropped).toBe(1)
    expect(slots.map((s) => s.id).sort()).toEqual(['n1', 'n3', 'n4'])
    expect(slots.every((s) => s.oldIdx === -1)).toBe(true)
  })

  it('雨天：餐廳、已是室內、指定時間與起終點都保留', () => {
    const places = [
      hotel,
      spot('park', 129.01),
      spot('food', 129.02, { category: '知名餐廳' }),
      spot('museum', 129.03, { tags: ['雨天室內'] }),
      spot('beach', 129.04),
      spot('fixed', 129.05),
    ]
    const fixed = { 5: '16:00' }
    expect(findRainSwapTargets(places, fixed, isBase).map((p) => p.id)).toEqual(['park', 'beach'])
    const { slots, swapped } = planRainSwap({
      placeIds: places.map((p) => p.id),
      places,
      fixedStarts: fixed,
      indoorPool: [spot('mall', 129.0, { tags: ['雨天室內'] })],
      isBaseStop: isBase,
    })
    expect(swapped).toBe(1)
    expect(slots.map((s) => [s.id, s.oldIdx])).toEqual([
      ['hotel', 0],
      ['mall', -1],
      ['food', 2],
      ['museum', 3],
      ['beach', 4],
      ['fixed', 5],
    ])
  })
  it('雨天換室內挑那個時段有開、沒公休的；都對不上才用最近的', () => {
    const places = [spot('hotel', 129.0, { category: '住宿區域' }), spot('park', 129.01), spot('beach', 129.02)]
    const pool = [
      spot('lateMall', 129.0, { tags: ['雨天室內'], openHours: '10:30–20:00', stayMinutes: 90 }),
      spot('wedClosed', 129.0, { tags: ['雨天室內'], openHours: '09:00–18:00（週三公休）', stayMinutes: 60 }),
      spot('museum', 129.0, { tags: ['雨天室內'], openHours: '09:00–18:00', stayMinutes: 60 }),
    ]
    const { slots } = planRainSwap({
      placeIds: places.map((p) => p.id),
      places,
      fixedStarts: {},
      indoorPool: pool,
      isBaseStop: isBase,
      slotTimes: [{ startMin: 540 }, { startMin: 600 }, { startMin: 19 * 60 + 30 }],
      weekdayChar: '三',
    })
    // 10:00：lateMall 還沒開、wedClosed 週三公休 → museum；19:30 剩下的都對不上（lateMall 20:00 關、wedClosed 公休）→ 用最近的 lateMall
    expect(slots.map((s) => s.id)).toEqual(['hotel', 'museum', 'lateMall'])
  })
  it('雨天換室內優先挑停留不比原本久的', () => {
    const places = [spot('hotel', 129.0, { category: '住宿區域' }), spot('park', 129.01)]
    const pool = [
      spot('bigMuseum', 129.0, { tags: ['雨天室內'], openHours: '09:00–18:00', stayMinutes: 180 }),
      spot('gallery', 129.0, { tags: ['雨天室內'], openHours: '09:00–18:00', stayMinutes: 60 }),
    ]
    const { slots } = planRainSwap({
      placeIds: places.map((p) => p.id),
      places,
      fixedStarts: {},
      indoorPool: pool,
      isBaseStop: isBase,
      slotTimes: [{ startMin: 540, endMin: 555 }, { startMin: 600, endMin: 690 }],
    })
    expect(slots.map((s) => s.id)).toEqual(['hotel', 'gallery'])
  })
  it('有開的都比原本久時挑停留最短的', () => {
    const places = [spot('hotel', 129.0, { category: '住宿區域' }), spot('park', 129.01)]
    const pool = [
      spot('mall', 129.0, { tags: ['雨天室內'], openHours: '09:00–22:00', stayMinutes: 150 }),
      spot('museum', 129.0, { tags: ['雨天室內'], openHours: '09:00–22:00', stayMinutes: 90 }),
    ]
    const { slots } = planRainSwap({
      placeIds: places.map((p) => p.id),
      places,
      fixedStarts: {},
      indoorPool: pool,
      isBaseStop: isBase,
      slotTimes: [{ startMin: 540, endMin: 555 }, { startMin: 600, endMin: 660 }],
    })
    expect(slots.map((s) => s.id)).toEqual(['hotel', 'museum'])
  })
})

function setup(dayPlaces: Place[][], pool: Place[] = []) {
  const all = new Map([...dayPlaces.flat(), ...pool].map((p) => [p.id, p]))
  const state = ref<PlannerState>(
    makeState({
      days: dayPlaces.map((ps, i) => ({ dayNumber: i + 1, title: `D${i + 1}`, placeIds: ps.map((p) => p.id) })),
    }),
  )
  const activeDayIndex = ref(0)
  const currentDay = computed(() => state.value.days[activeDayIndex.value])
  const currentDayPlaces = computed(() => currentDay.value.placeIds.map((id) => all.get(id)!))
  const delayedStops = ref([{ actualStartMin: 9 * 60, actualEndMin: 23 * 60 + 40 }])
  const deps = {
    pushUndoSnapshot: vi.fn(),
    remapDayIndexMaps: vi.fn(),
    remapStopLocks: vi.fn(),
    remapStoredStopLocks: vi.fn(),
    showActionToast: vi.fn(),
    captureStopLocks: vi.fn(() => ({ 1: [2] }) as Record<number, number[]>),
    restoreStopLocks: vi.fn(),
  }
  const api = usePlannerAdjustDay({
    state,
    currentDay,
    currentDayPlaces,
    delayedStops,
    isReadonly: computed(() => false),
    isHotelNode: (p) => p.category === '住宿區域',
    placePool: () => pool,
    resolvePlaceById: (id) => all.get(id),
    getStopStayMinutes: (i) => currentDayPlaces.value[i]?.stayMinutes || 60,
    ...deps,
  })
  return { api, state, deps }
}

describe('usePlannerAdjustDay', () => {
  it('結束超過 23:30 算排太滿', () => {
    const { api } = setup([[spot('a', 129)]])
    expect(api.dayEndMin.value).toBe(23 * 60 + 40)
    expect(api.dayOverfull.value).toBe(true)
  })

  it('拿掉一站：先存復原點、重映逐站資料、關選單並提示可復原', () => {
    const { api, state, deps } = setup([[spot('a', 129), spot('b', 129.01), spot('c', 129.02)]])
    api.showAdjustDaySheet.value = true
    api.applySlimRemove(1)
    expect(state.value.days[0].placeIds).toEqual(['a', 'c'])
    expect(deps.pushUndoSnapshot).toHaveBeenCalledTimes(1)
    expect(deps.remapDayIndexMaps).toHaveBeenCalledWith(state.value.days[0], [0, 2])
    expect(api.showAdjustDaySheet.value).toBe(false)
    expect(deps.showActionToast).toHaveBeenCalledWith('已更新今日行程', true)
  })

  it('移到最空的一天，插在那天的飯店前面，兩天的鎖定都重新對位', () => {
    const { api, state, deps } = setup([
      [spot('a', 129), spot('b', 129.01)],
      [spot('x', 129), spot('y', 129), hotel],
      [spot('z', 129), hotel],
    ])
    expect(api.emptiestOtherDay.value).toEqual({ dayNumber: 3, count: 2 })
    api.applySlimMove(1)
    expect(state.value.days[0].placeIds).toEqual(['a'])
    expect(state.value.days[2].placeIds).toEqual(['z', 'b', 'hotel'])
    expect(deps.remapStopLocks).toHaveBeenCalledTimes(1)
    expect(deps.remapStoredStopLocks.mock.calls[0][0]).toBe(3)
    expect(deps.showActionToast).toHaveBeenCalledWith('已更新今日行程，移到 D3', true)
  })

  it('整天對調：只列同住宿的天，換完鎖定跟著站走、提醒改預約', () => {
    const hotelB = { ...hotel, id: 'hotelB', name: '另一間飯店', lat: 35.2 }
    const { api, state, deps } = setup([
      [hotel, spot('a', 129), spot('b', 129.01)],
      [hotel, spot('c', 129.02)],
      [hotelB, spot('d', 129.03)],
    ])
    state.value.days[0].tickets = { 1: { purchased: true } }
    expect(api.daySwapTargets.value.map((d) => d.dayNumber)).toEqual([2])
    api.applyDaySwap(3)
    expect(deps.pushUndoSnapshot).not.toHaveBeenCalled()
    api.applyDaySwap(2)
    expect(state.value.days[0].placeIds).toEqual(['hotel', 'c'])
    expect(state.value.days[1].placeIds).toEqual(['hotel', 'a', 'b'])
    expect(deps.pushUndoSnapshot).toHaveBeenCalledTimes(1)
    expect(deps.restoreStopLocks).toHaveBeenCalledWith({ 1: [], 2: [2] })
    expect(deps.showActionToast).toHaveBeenCalledWith('已把 D1 和 D2 對調・有已購票或預約的站，記得改日期', true)
  })

  it('沒有可換的景點時只提示，不存復原點也不動行程', () => {
    const { api, state, deps } = setup([[spot('a', 129), spot('b', 129.01)]])
    api.applySwapBatch()
    api.applyRainSwap()
    expect(state.value.days[0].placeIds).toEqual(['a', 'b'])
    expect(deps.pushUndoSnapshot).not.toHaveBeenCalled()
    expect(deps.showActionToast.mock.calls.map((c) => c[0])).toEqual([
      '這個城市沒有其他還沒排過的景點可以換了',
      '這個城市還沒有標好雨天室內的景點可以換',
    ])
  })

  it('換一批與雨天換室內都會重映逐站資料', () => {
    const indoor = spot('mall', 129.005, { tags: ['雨天室內'] })
    const { api, state, deps } = setup([[hotel, spot('a', 129.01)]], [indoor])
    api.applyRainSwap()
    expect(state.value.days[0].placeIds).toEqual(['hotel', 'mall'])
    expect(deps.remapDayIndexMaps).toHaveBeenLastCalledWith(state.value.days[0], [0, -1])
    expect(deps.showActionToast).toHaveBeenLastCalledWith('已換成 1 個室內景點，餐食保留不變', true)
    // mall 已排進行程，換一批找不到新景點
    api.applySwapBatch()
    expect(deps.showActionToast).toHaveBeenLastCalledWith('這個城市沒有其他還沒排過的景點可以換了')
  })

  it('今天都是室內站時雨天換室內不改資料、提示不可復原', () => {
    const { api, deps } = setup(
      [[spot('m', 129, { tags: ['雨天室內'] })]],
      [spot('mall', 129.005, { tags: ['雨天室內'] })],
    )
    expect(api.rainSwapTargets.value).toEqual([])
    api.applyRainSwap()
    expect(deps.remapDayIndexMaps).not.toHaveBeenCalled()
    expect(deps.showActionToast).toHaveBeenLastCalledWith('今天已經都是室內站了', false)
  })
})
