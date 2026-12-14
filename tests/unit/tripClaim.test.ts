import { describe, expect, it } from 'vitest'
import { buildClaimRecord } from '~/server/utils/tripClaim'

describe('buildClaimRecord：認領行程放進帳號清單的摘要', () => {
  it('站數依每天的 placeIds 計算（以前讀不存在的 stops 欄位，永遠是 0）', () => {
    const plan = {
      title: '釜山三天',
      cityId: 'busan',
      startDate: '2027-03-01',
      days: [
        { dayNumber: 1, placeIds: ['airport', 'A', 'B', 'hotel-1'] },
        { dayNumber: 2, placeIds: ['hotel-1', 'C', 'hotel-1'] },
        { dayNumber: 3, placeIds: [] }
      ]
    }
    const record = buildClaimRecord('trip-1', 'key-1', plan, '2026-12-14T00:00:00.000Z')
    expect(record).toEqual({
      id: 'trip-1',
      editKey: 'key-1',
      title: '釜山三天',
      cityId: 'busan',
      daysCount: 3,
      stopsCount: 7,
      startDate: '2027-03-01',
      updatedAt: '2026-12-14T00:00:00.000Z'
    })
  })

  it('還沒填的住宿佔位卡不算站，和規劃器頁首的站數一致', () => {
    const plan = {
      days: [{ dayNumber: 1, placeIds: ['hotel-placeholder-1', 'A', 'B', 'hotel-placeholder-1'] }]
    }
    expect(buildClaimRecord('t', 'k', plan).stopsCount).toBe(2)
  })

  it('資料不完整時用預設值，不會壞掉', () => {
    const record = buildClaimRecord('t', 'k', {})
    expect(record.title).toBe('未命名行程')
    expect(record.cityId).toBe('busan')
    expect(record.daysCount).toBe(1)
    expect(record.stopsCount).toBe(0)
    expect(record.startDate).toBeUndefined()
  })
})
