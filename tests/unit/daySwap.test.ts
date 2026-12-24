import { describe, expect, it } from 'vitest'
import type { PlannerDayData } from '~/types/travel'
import {
  canSwapDayContents,
  dayBaseSpan,
  dayContentHasBookings,
  swapDayContents,
  swapDismissedRouteSigs,
  swapLockedIndices
} from '~/utils/dayEdits'
import { plannerDayCost } from '~/utils/dayBudget'

const BASE = new Set(['hotelA', 'hotelB', 'airport'])
// 測試用：hotelA2 是同一間 hotelA 複製出來的站（id 不同、身分相同）
const isBase = (id: string) => (id === 'hotelA2' ? 'hotelA' : BASE.has(id) ? id : null)
const day = (n: number, placeIds: string[], extra: Partial<PlannerDayData> = {}): PlannerDayData => ({
  dayNumber: n,
  title: `第${n}天`,
  placeIds,
  ...extra
})

describe('dayBaseSpan', () => {
  it('只有一站固定站時算開頭', () => {
    expect(dayBaseSpan(['hotelA'], isBase)).toEqual({ lead: 1, trail: 0 })
    expect(dayBaseSpan(['hotelA', 'x', 'hotelA'], isBase)).toEqual({ lead: 1, trail: 1 })
    expect(dayBaseSpan(['x', 'y'], isBase)).toEqual({ lead: 0, trail: 0 })
  })
})

describe('canSwapDayContents', () => {
  it('同住宿的中間天可以換；抵達日、回程日、換住宿日不行', () => {
    const arrive = day(1, ['airport', 'hotelA', 'a'])
    const d2 = day(2, ['hotelA', 'b', 'c'])
    const d3 = day(3, ['hotelA', 'd'])
    const move = day(4, ['hotelA', 'e', 'hotelB'])
    const leave = day(5, ['hotelB', 'airport'])
    expect(canSwapDayContents(d2, d3, isBase)).toBe(true)
    expect(canSwapDayContents(d2, arrive, isBase)).toBe(false)
    expect(canSwapDayContents(d2, move, isBase)).toBe(false)
    expect(canSwapDayContents(d2, leave, isBase)).toBe(false)
    expect(canSwapDayContents(d2, d2, isBase)).toBe(false)
  })
  it('同一間住宿每天 id 不同也認得', () => {
    expect(canSwapDayContents(day(2, ['hotelA', 'b']), day(3, ['hotelA2', 'c']), isBase)).toBe(true)
    const a = day(2, ['hotelA', 'b'])
    const b = day(3, ['hotelA2', 'c'])
    swapDayContents(a, b, isBase)
    expect(a.placeIds).toEqual(['hotelA', 'c'])
    expect(b.placeIds).toEqual(['hotelA2', 'b'])
  })
  it('住不同間不行；晚上回同一間（收尾多一站住宿）可以', () => {
    expect(canSwapDayContents(day(2, ['hotelA', 'b']), day(3, ['hotelB', 'c']), isBase)).toBe(false)
    expect(canSwapDayContents(day(2, ['hotelA', 'b', 'hotelA']), day(3, ['hotelA', 'c']), isBase)).toBe(true)
  })
  it('當地路線沒有固定站，每天都能換；兩天都空就不用換', () => {
    expect(canSwapDayContents(day(1, ['a', 'b']), day(2, ['c']), isBase)).toBe(true)
    expect(canSwapDayContents(day(2, ['hotelA']), day(3, ['hotelA']), isBase)).toBe(false)
    expect(canSwapDayContents(day(2, ['hotelA']), day(3, ['hotelA', 'c']), isBase)).toBe(true)
  })
})

describe('swapDayContents', () => {
  it('固定站留原位，內容與逐站資料、整天設定跟著走，交界的交通段丟掉', () => {
    const a = day(2, ['hotelA', 'b', 'c'], {
      title: '京都東山',
      startTime: '08:30',
      stopNotes: { 0: '早餐在飯店', 2: 'c 的備註' },
      stopStartOverrides: { 1: '10:00' },
      segmentOverrides: { 0: { minutes: 15 }, 1: { mode: 'walk' } },
      meals: { lunch: '湯豆腐' },
      transportMode: 'taxi'
    })
    const b = day(3, ['hotelA', 'd', 'hotelA'], {
      title: '大阪城',
      tickets: { 1: { purchased: true } },
      segmentOverrides: { 1: { minutes: 25 } }
    })
    const res = swapDayContents(a, b, isBase)
    expect(res).not.toBeNull()
    expect(a.dayNumber).toBe(2)
    expect(b.dayNumber).toBe(3)
    expect(a.placeIds).toEqual(['hotelA', 'd'])
    expect(b.placeIds).toEqual(['hotelA', 'b', 'c', 'hotelA'])
    expect(a.title).toBe('大阪城')
    expect(b.title).toBe('京都東山')
    expect(b.startTime).toBe('08:30')
    expect(a.startTime).toBeUndefined()
    expect(b.meals).toEqual({ lunch: '湯豆腐' })
    expect(b.transportMode).toBe('taxi')
    // 住宿那站的備註留在原本那天
    expect(a.stopNotes).toEqual({ 0: '早餐在飯店' })
    expect(b.stopNotes).toEqual({ 2: 'c 的備註' })
    expect(b.stopStartOverrides).toEqual({ 1: '10:00' })
    expect(a.tickets).toEqual({ 1: { purchased: true, movedFromDay: 3 } })
    // b→c 那段跟著走；住宿→第一站、最後一站→住宿換了鄰居，丟掉
    expect(b.segmentOverrides).toEqual({ 1: { mode: 'walk' } })
    expect(a.segmentOverrides).toBeUndefined()
  })
  it('預設標題「第 N 天」的天數跟著位置改', () => {
    const a = day(2, ['hotelA', 'b'], { title: '第 2 天' })
    const b = day(3, ['hotelA', 'c'], { title: '第 3 天探索路線' })
    swapDayContents(a, b, isBase)
    expect(a.title).toBe('第 2 天探索路線')
    expect(b.title).toBe('第 3 天')
  })
  it('已訂的站換到別天記下原本第幾天；換回原本那天就清掉；沒訂的不記', () => {
    const a = day(2, ['hotelA', 'b', 'c'], { tickets: { 1: { purchased: false, ticketUrl: 'x' }, 2: { purchased: false, entryTime: '10:00' } } })
    const b = day(3, ['hotelA', 'd'])
    const c = day(4, ['hotelA', 'e'])
    swapDayContents(a, b, isBase)
    expect(b.tickets).toEqual({ 1: { purchased: false, ticketUrl: 'x' }, 2: { purchased: false, entryTime: '10:00', movedFromDay: 2 } })
    // 再換一次到第 4 天：記最早那天
    swapDayContents(b, c, isBase)
    expect(c.tickets?.[2]?.movedFromDay).toBe(2)
    // 換回第 2 天：不用提醒
    swapDayContents(c, a, isBase)
    expect(a.tickets?.[2]).toEqual({ purchased: false, entryTime: '10:00' })
  })
  it('不能換時不動', () => {
    const a = day(2, ['hotelA', 'b'])
    const b = day(3, ['hotelB', 'c'])
    expect(swapDayContents(a, b, isBase)).toBeNull()
    expect(a.placeIds).toEqual(['hotelA', 'b'])
  })
  it('鎖定站跟著站走', () => {
    const a = day(2, ['hotelA', 'b', 'c'])
    const b = day(3, ['hotelA', 'd'])
    const res = swapDayContents(a, b, isBase)!
    expect(swapLockedIndices([2], [1], res)).toEqual({ a: [1], b: [2] })
  })
})

describe('dayContentHasBookings', () => {
  it('內容有已購票或入場時段才算；指定時間（自動排會加）與住宿那站不算', () => {
    expect(dayContentHasBookings(day(2, ['hotelA', 'b'], { tickets: { 1: { purchased: true } } }), isBase)).toBe(true)
    expect(dayContentHasBookings(day(2, ['hotelA', 'b'], { tickets: { 1: { purchased: false, entryTime: '16:30' } } }), isBase)).toBe(true)
    expect(dayContentHasBookings(day(2, ['hotelA', 'b'], { stopStartOverrides: { 1: '18:00' } }), isBase)).toBe(false)
    expect(dayContentHasBookings(day(2, ['hotelA', 'b'], { tickets: { 0: { purchased: true } } }), isBase)).toBe(false)
    expect(dayContentHasBookings(day(2, ['hotelA', 'b']), isBase)).toBe(false)
  })
})

describe('swapDismissedRouteSigs', () => {
  it('確認過的順序跟著內容換到新天數', () => {
    const before = { a: 'd2:h>b', b: 'd3:h>c' }
    const after = { a: 'd2:h>c', b: 'd3:h>b' }
    expect(swapDismissedRouteSigs(['d1:x', 'd2:h>b'], before, after)).toEqual(['d1:x', 'd3:h>b'])
    expect(swapDismissedRouteSigs(['d1:x'], before, after)).toEqual(['d1:x'])
    expect(swapDismissedRouteSigs(undefined, before, after)).toBeUndefined()
  })
})

describe('plannerDayCost', () => {
  it('逐站加估價；查證景點 0 元算免費，自訂站 0 元算沒資料', () => {
    const cost = plannerDayCost([
      { name: '味贊王鹽烤肉（海雲台）', estimatedCostTwd: 700, verified: true },
      { name: '海雲台海水浴場', estimatedCostTwd: 0, verified: true },
      { name: '朋友推薦的咖啡廳', estimatedCostTwd: 0, verified: false },
      { name: '釜山天空膠囊', estimatedCostTwd: 455, verified: true }
    ])
    expect(cost.totalTwd).toBe(1160)
    expect(cost.unpricedCount).toBe(1)
    expect(cost.items).toEqual([
      { name: '味贊王鹽烤肉', amountTwd: 700 },
      { name: '釜山天空膠囊', amountTwd: 455 }
    ])
  })
  it('沒有站就是 0', () => {
    expect(plannerDayCost([])).toEqual({ totalTwd: 0, unpricedCount: 0, items: [] })
  })
})
