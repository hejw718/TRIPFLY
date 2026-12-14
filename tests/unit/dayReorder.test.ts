import { describe, expect, it } from 'vitest'
import {
  insertOrder,
  invertOrder,
  moveStopBetweenDays,
  orderFromIds,
  remapDayRecords,
  removeOrder
} from '~/utils/dayEdits'
import type { PlannerState } from '~/types/travel'

type Day = PlannerState['days'][number]

function makeDay(): Day {
  return {
    dayNumber: 1,
    title: '第 1 天',
    placeIds: ['hotel', 'A', 'B', 'C', 'hotel'],
    stopNotes: { 1: 'A 的備註', 3: 'C 的備註' },
    tickets: { 2: { purchased: true, entryTime: '14:00' } },
    stayOverrides: { 0: 30, 4: 20 },
    stopStartOverrides: { 3: '16:00' },
    stopNameOverrides: { 1: 'A 改名' },
    segmentOverrides: { 0: { mode: 'walk' }, 1: { minutes: 25 } }
  }
}

describe('orderFromIds：最佳化順序前後的對位', () => {
  it('一般換順序', () => {
    expect(orderFromIds(['hotel', 'A', 'B', 'C', 'hotel'], ['hotel', 'C', 'A', 'B', 'hotel'])).toEqual([0, 3, 1, 2, 4])
  })

  it('起終點同一間飯店時依序對應，不會把頭尾對調', () => {
    expect(orderFromIds(['hotel', 'A', 'hotel'], ['hotel', 'A', 'hotel'])).toEqual([0, 1, 2])
  })

  it('站點組成不同（多一站、少一站、換了站）時回傳 null，不套用', () => {
    expect(orderFromIds(['A', 'B'], ['A', 'B', 'C'])).toBeNull()
    expect(orderFromIds(['A', 'B'], ['A', 'C'])).toBeNull()
    expect(orderFromIds(['A', 'A', 'B'], ['A', 'B', 'B'])).toBeNull()
  })
})

describe('invertOrder：還原原本順序', () => {
  it('反轉後再套用一次等於原順序', () => {
    const order = [0, 3, 1, 2, 4]
    const inverse = invertOrder(order)!
    expect(inverse).toEqual([0, 2, 3, 1, 4])
    expect(inverse.map((i) => order[i])).toEqual([0, 1, 2, 3, 4])
  })

  it('含新站或不完整的排列不能反轉', () => {
    expect(invertOrder([0, -1, 1])).toBeNull()
    expect(invertOrder([0, 0, 1])).toBeNull()
    expect(invertOrder([0, 5])).toBeNull()
  })

  it('套用最佳化再還原：逐站資料回到原本的站', () => {
    const day = makeDay()
    const before = JSON.parse(JSON.stringify(day))
    const order = orderFromIds(day.placeIds, ['hotel', 'C', 'A', 'B', 'hotel'])!
    day.placeIds = order.map((i) => before.placeIds[i])
    remapDayRecords(day, order)
    // 套用後：備註、票券、指定時間跟著站
    expect(day.stopNotes).toEqual({ 2: 'A 的備註', 1: 'C 的備註' })
    expect(day.tickets).toEqual({ 3: { purchased: true, entryTime: '14:00' } })
    expect(day.stopStartOverrides).toEqual({ 1: '16:00' })

    const inverse = invertOrder(order)!
    const current = [...day.placeIds]
    day.placeIds = inverse.map((i) => current[i])
    remapDayRecords(day, inverse)
    expect(day.placeIds).toEqual(before.placeIds)
    expect(day.stopNotes).toEqual(before.stopNotes)
    expect(day.tickets).toEqual(before.tickets)
    expect(day.stopStartOverrides).toEqual(before.stopStartOverrides)
    expect(day.stopNameOverrides).toEqual(before.stopNameOverrides)
    expect(day.stayOverrides).toEqual(before.stayOverrides)
  })
})

describe('insertOrder / removeOrder', () => {
  it('插入與刪除的位置對照', () => {
    expect(insertOrder(3, 1)).toEqual([0, -1, 1, 2])
    expect(insertOrder(2, 9)).toEqual([0, 1, -1])
    expect(removeOrder(4, 1)).toEqual([0, 2, 3])
  })
})

describe('moveStopBetweenDays：瘦身時把一站移到別天', () => {
  function makeTarget(): Day {
    return {
      dayNumber: 2,
      title: '第 2 天',
      placeIds: ['hotel', 'X', 'hotel'],
      stopNotes: { 1: 'X 的備註' },
      stayOverrides: { 2: 15 },
      tickets: { 1: { purchased: true, note: 'X 訂單' } },
      segmentOverrides: { 1: { mode: 'taxi' } }
    }
  }

  it('今天後面的站往前一格，資料跟著站走', () => {
    const from = makeDay()
    const to = makeTarget()
    moveStopBetweenDays(from, 1, to, 2)
    expect(from.placeIds).toEqual(['hotel', 'B', 'C', 'hotel'])
    expect(from.stopNotes).toEqual({ 2: 'C 的備註' })
    expect(from.tickets).toEqual({ 1: { purchased: true, entryTime: '14:00' } })
    expect(from.stopStartOverrides).toEqual({ 2: '16:00' })
    expect(from.stayOverrides).toEqual({ 0: 30, 3: 20 })
    // A 前後的交通段不再存在，B→C 之外的舊段不能套到新鄰居
    expect(from.segmentOverrides).toBeUndefined()
  })

  it('目標天插入點之後的站往後一格，不會把回飯店的設定掛到新站上', () => {
    const from = makeDay()
    const to = makeTarget()
    const result = moveStopBetweenDays(from, 1, to, 2)!
    expect(result.insertedAt).toBe(2)
    expect(to.placeIds).toEqual(['hotel', 'X', 'A', 'hotel'])
    expect(to.stopNotes).toEqual({ 1: 'X 的備註', 2: 'A 的備註' })
    expect(to.stayOverrides).toEqual({ 3: 15 })
    expect(to.tickets).toEqual({ 1: { purchased: true, note: 'X 訂單' } })
    expect(to.stopNameOverrides).toEqual({ 2: 'A 改名' })
    // X→飯店 的計程車段已被新站隔開，不保留
    expect(to.segmentOverrides).toBeUndefined()
    expect(result.toOrder).toEqual([0, 1, -1, 2])
  })

  it('指定開始時間是依原本那天排的，不帶過去', () => {
    const from = makeDay()
    const to = makeTarget()
    moveStopBetweenDays(from, 3, to, 2)
    expect(to.placeIds[2]).toBe('C')
    expect(to.stopNotes?.[2]).toBe('C 的備註')
    expect(to.stopStartOverrides).toBeUndefined()
  })

  it('位置不合法時什麼都不動', () => {
    const from = makeDay()
    const to = makeTarget()
    expect(moveStopBetweenDays(from, 9, to, 0)).toBeNull()
    expect(moveStopBetweenDays(from, 1, from, 0)).toBeNull()
    expect(from.placeIds).toHaveLength(5)
  })
})
