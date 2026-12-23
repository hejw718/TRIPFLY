import { describe, expect, it } from 'vitest'
import { pickTripTrinkets, shortTrinketLabel } from '~/utils/tripTrinkets'
import type { TripExportDay, TripExportStop } from '~/utils/tripExportModel'

function stop(displayName: string, extra: Partial<TripExportStop> = {}): TripExportStop {
  return {
    displayName,
    mealLabel: null,
    isHotel: false,
    isPlaceholderHotel: false,
    isAirport: false,
    stayMinutes: 60,
    ...extra
  } as TripExportStop
}
const day = (stops: TripExportStop[]) => ({ dayNumber: 1, exportStops: stops }) as unknown as TripExportDay

describe('shortTrinketLabel', () => {
  it('去掉括號、太長截斷', () => {
    expect(shortTrinketLabel('本錢豬肉湯飯（본전돼지국밥）')).toBe('本錢豬肉湯飯')
    expect(shortTrinketLabel('雷射槍對戰 Laser Arena（西面三井塔店）')).toBe('雷射槍對戰 Las…')
  })
})

describe('pickTripTrinkets', () => {
  it('從站點挑美食、交通、景點、停最久的拍照點', () => {
    const t = pickTripTrinkets(
      [
        day([
          stop('金海國際機場', { isAirport: true, mealLabel: null }),
          stop('西面商圈', { stayMinutes: 120 }),
          stop('本錢豬肉湯飯（본전돼지국밥）', { mealLabel: '晚餐' }),
          stop('海雲台海水浴場', { stayMinutes: 90 }),
          stop('釜山樂天世界', { stayMinutes: 300 })
        ])
      ],
      '大眾運輸'
    )
    expect(t).toEqual([
      { kind: 'food', label: '本錢豬肉湯飯' },
      { kind: 'ticket', label: '交通票卡' },
      { kind: 'sight', label: '西面商圈' },
      { kind: 'camera', label: '釜山樂天世界' }
    ])
  })

  it('有套票用套票名；自駕畫車；沒站點用預設字', () => {
    const withPass = pickTripTrinkets(
      [day([stop('A', { segmentPass: { name: 'VISIT BUSAN PASS（24 小時）' } as TripExportStop['segmentPass'] })])],
      '大眾運輸'
    )
    expect(withPass[1]).toEqual({ kind: 'ticket', label: 'VISIT BUS…' })
    expect(pickTripTrinkets([day([])], '自駕')).toEqual([
      { kind: 'food', label: '在地美食' },
      { kind: 'car', label: '租車自駕' },
      { kind: 'sight', label: '城市散步' },
      { kind: 'camera', label: '拍照留念' }
    ])
  })
})
