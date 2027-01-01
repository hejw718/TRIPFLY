import { describe, expect, it } from 'vitest'
import { orderFromIds, remapDayRecords } from '~/utils/dayEdits'
import type { PlannerState } from '~/types/travel'

type Day = PlannerState['days'][number]

function makeDay(): Day {
  return {
    dayNumber: 3,
    title: '第 3 天',
    placeIds: ['hotel', 'fish-market', 'dmm', 'iias', 'hotel'],
    stopNotes: { 2: '水族館的備註', 3: 'iias 的備註' },
    tickets: { 2: { purchased: false, entryTime: '11:30' } },
    stayOverrides: { 2: 120, 3: 90 },
    stopStartOverrides: { 1: '10:15' },
    segmentOverrides: { 2: { minutes: 10 } }
  } as Day
}

describe('排順序：一次套用整串順序', () => {
  it('把 iias 搬到水族館前面，逐站資料跟著走', () => {
    const day = makeDay()
    const oldIds = [...day.placeIds]
    const newIds = ['hotel', 'fish-market', 'iias', 'dmm', 'hotel']
    const order = orderFromIds(oldIds, newIds)!
    expect(order).toEqual([0, 1, 3, 2, 4])
    day.placeIds = newIds
    remapDayRecords(day, order)
    expect(day.stopNotes?.[2]).toBe('iias 的備註')
    expect(day.stopNotes?.[3]).toBe('水族館的備註')
    expect(day.stayOverrides?.[2]).toBe(90)
    expect(day.stayOverrides?.[3]).toBe(120)
    expect(day.tickets?.[3]?.entryTime).toBe('11:30')
    expect(day.stopStartOverrides?.[1]).toBe('10:15')
  })

  it('同一間飯店出現兩次也對得起來（起點與終點）', () => {
    expect(orderFromIds(['hotel', 'a', 'b', 'hotel'], ['hotel', 'b', 'a', 'hotel'])).toEqual([0, 2, 1, 3])
  })

  it('站點組成對不上就回 null，寧可不套用也不要錯位', () => {
    expect(orderFromIds(['a', 'b', 'c'], ['a', 'b'])).toBeNull()
    expect(orderFromIds(['a', 'b', 'c'], ['a', 'b', 'x'])).toBeNull()
  })

  it('順序沒變時 order 是遞增序列，呼叫端據此跳過不留復原', () => {
    const order = orderFromIds(['a', 'b', 'c'], ['a', 'b', 'c'])!
    expect(order.every((oldIdx, i) => oldIdx === i)).toBe(true)
  })
})
