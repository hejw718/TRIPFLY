import { describe, expect, it } from 'vitest'
import { oldToNewIndexMap, remapDayRecords, reorderSlotsByIds } from '~/utils/dayEdits'
import type { PlannerState } from '~/types/travel'

type Day = PlannerState['days'][number]

/** 5 站的一天：0 飯店、1 A、2 B、3 C、4 飯店，每站都掛了逐站資料 */
function makeDay(): Day {
  return {
    dayNumber: 1,
    title: '第 1 天',
    placeIds: ['hotel', 'A', 'B', 'C', 'hotel'],
    stopNotes: { 1: 'A 的備註', 2: 'B 的備註' },
    tickets: { 2: { purchased: true, entryTime: '14:00' } },
    stayOverrides: { 0: 30, 4: 20 },
    stopStartOverrides: { 3: '16:00' },
    stopNameOverrides: { 1: 'A 改名' },
    segmentOverrides: { 1: { mode: 'walk' }, 2: { minutes: 25 } },
    segmentPasses: { 0: 'pass-1' }
  }
}

describe('remapDayRecords：逐站資料跟著站點搬', () => {
  it('順序不變時資料完全不動', () => {
    const day = makeDay()
    const before = JSON.parse(JSON.stringify(day))
    remapDayRecords(day, [0, 1, 2, 3, 4])
    expect(day).toEqual(before)
  })

  it('重排後備註、票券、指定時間跟著原本的站', () => {
    const day = makeDay()
    // 新順序：飯店、C、B、A、飯店
    remapDayRecords(day, [0, 3, 2, 1, 4])
    expect(day.stopNotes).toEqual({ 3: 'A 的備註', 2: 'B 的備註' })
    expect(day.stopNameOverrides).toEqual({ 3: 'A 改名' })
    expect(day.tickets).toEqual({ 2: { purchased: true, entryTime: '14:00' } })
    expect(day.stopStartOverrides).toEqual({ 1: '16:00' })
    expect(day.stayOverrides).toEqual({ 0: 30, 4: 20 })
  })

  it('被換掉的站（-1）不留舊資料給新景點', () => {
    const day = makeDay()
    // A 換成新景點，其餘不動
    remapDayRecords(day, [0, -1, 2, 3, 4])
    expect(day.stopNotes).toEqual({ 2: 'B 的備註' })
    expect(day.stopNameOverrides).toBeUndefined()
  })

  it('刪站後後面的資料往前補，且空的表變成 undefined', () => {
    const day = makeDay()
    // 刪掉 B（舊 2）
    remapDayRecords(day, [0, 1, 3, 4])
    expect(day.stopNotes).toEqual({ 1: 'A 的備註' })
    expect(day.tickets).toBeUndefined()
    expect(day.stopStartOverrides).toEqual({ 2: '16:00' })
  })

  it('交通段只保留新順序中仍相鄰且同向的段', () => {
    const day = makeDay()
    // 刪掉 B：A→B（段 1）和 B→C（段 2）合併成 A→C，兩段設定都不能套到 A→C
    remapDayRecords(day, [0, 1, 3, 4])
    expect(day.segmentOverrides).toBeUndefined()
    // 飯店→A（段 0）仍相鄰，套票保留
    expect(day.segmentPasses).toEqual({ 0: 'pass-1' })
  })

  it('換掉的站前後兩段都丟掉', () => {
    const day = makeDay()
    // 換掉 B：A→新、新→C 都不是原本的段
    remapDayRecords(day, [0, 1, -1, 3, 4])
    expect(day.segmentOverrides).toBeUndefined()
    expect(day.segmentPasses).toEqual({ 0: 'pass-1' })
  })

  it('反向後不再同向的段丟掉', () => {
    const day = makeDay()
    // 新順序：飯店、A、C、B、飯店 → 舊段 2（B→C）變成 C→B，方向相反
    remapDayRecords(day, [0, 1, 3, 2, 4])
    expect(day.segmentOverrides).toBeUndefined()
  })
})

describe('oldToNewIndexMap', () => {
  it('舊位置對到新位置，換掉的站不在表內', () => {
    const map = oldToNewIndexMap([0, 3, -1, 1])
    expect(map.get(0)).toBe(0)
    expect(map.get(3)).toBe(1)
    expect(map.get(1)).toBe(3)
    expect(map.has(2)).toBe(false)
    expect(map.has(-1)).toBe(false)
  })
})

describe('reorderSlotsByIds：依新 id 順序搬 slot', () => {
  it('起終點同一間飯店時，兩筆依序對應、不會搞混', () => {
    const slots = [
      { id: 'H', oldIdx: 0 },
      { id: 'X', oldIdx: -1 },
      { id: 'B', oldIdx: 2 },
      { id: 'Y', oldIdx: -1 },
      { id: 'H', oldIdx: 4 }
    ]
    const result = reorderSlotsByIds(slots, ['H', 'Y', 'B', 'X', 'H'])
    expect(result.map((s) => s.oldIdx)).toEqual([0, -1, 2, -1, 4])
  })

  it('新順序裡有對不上的 id 時維持原順序', () => {
    const slots = [{ id: 'A' }, { id: 'B' }]
    expect(reorderSlotsByIds(slots, ['A', 'Z'])).toBe(slots)
  })

  it('新順序少了某些 id 時維持原順序', () => {
    const slots = [{ id: 'A' }, { id: 'B' }, { id: 'C' }]
    expect(reorderSlotsByIds(slots, ['C', 'A'])).toBe(slots)
  })
})

describe('換一批情境：換站＋重排後資料仍掛在對的站', () => {
  it('保留的站帶著自己的資料，換上的新景點沒有舊資料', () => {
    const day = makeDay()
    // A、C 被換成 X、Y；B（有票、有備註）和起終點飯店保留
    let slots = [
      { id: 'hotel', oldIdx: 0 },
      { id: 'X', oldIdx: -1 },
      { id: 'B', oldIdx: 2 },
      { id: 'Y', oldIdx: -1 },
      { id: 'hotel', oldIdx: 4 }
    ]
    // 順路排序後變成 飯店、B、Y、X、飯店（B 從第 2 站移到第 1 站）
    slots = reorderSlotsByIds(slots, ['hotel', 'B', 'Y', 'X', 'hotel'])
    day.placeIds = slots.map((s) => s.id)
    remapDayRecords(day, slots.map((s) => s.oldIdx))

    expect(day.placeIds).toEqual(['hotel', 'B', 'Y', 'X', 'hotel'])
    expect(day.stopNotes).toEqual({ 1: 'B 的備註' })
    expect(day.tickets).toEqual({ 1: { purchased: true, entryTime: '14:00' } })
    // C 的指定時間不會掛到換上來的 X 或 Y
    expect(day.stopStartOverrides).toBeUndefined()
    expect(day.stayOverrides).toEqual({ 0: 30, 4: 20 })
  })
})
