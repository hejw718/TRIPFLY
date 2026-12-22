import { describe, expect, it } from 'vitest'
import { findSimilarTrip, titleSimilarity, type MyTripSummary } from '~/utils/myTrips'

const trip = (over: Partial<MyTripSummary>): MyTripSummary => ({
  id: 'a',
  title: '名古屋高山白川鄉六日遊',
  cityId: 'busan',
  destination: '名古屋',
  daysCount: 6,
  stopsCount: 20,
  isCloud: false,
  ...over,
})

describe('重複匯入檢查：AI 標題每次差幾個字也抓得到', () => {
  it('同段行程、標題不同（白川鄉 vs 吉卜力）：提醒已有一份差不多的', () => {
    const found = findSimilarTrip([trip({})], {
      title: '名古屋高山吉卜力六日遊',
      destination: '名古屋',
      daysCount: 6,
      excludeId: 'current',
    })
    expect(found?.id).toBe('a')
  })

  it('完全同名同天數：抓得到（舊行為不退步）', () => {
    expect(
      findSimilarTrip([trip({})], { title: '名古屋高山白川鄉六日遊', daysCount: 6 })?.id,
    ).toBe('a')
  })

  it('天數不同不算重複', () => {
    expect(
      findSimilarTrip([trip({ daysCount: 5 })], { title: '名古屋高山吉卜力六日遊', destination: '名古屋', daysCount: 6 }),
    ).toBeNull()
  })

  it('同天數但完全不同的行程不誤報', () => {
    expect(
      findSimilarTrip([trip({ title: '首爾吃吃喝喝六日遊', destination: '首爾' })], {
        title: '名古屋高山吉卜力六日遊',
        destination: '名古屋',
        daysCount: 6,
      }),
    ).toBeNull()
  })

  it('排除目前這份行程自己', () => {
    expect(
      findSimilarTrip([trip({ id: 'current' })], {
        title: '名古屋高山白川鄉六日遊',
        daysCount: 6,
        excludeId: 'current',
      }),
    ).toBeNull()
  })

  it('未命名／預設標題的行程不拿來比', () => {
    expect(
      findSimilarTrip([trip({ title: '我的新行程' })], { title: '我的新行程', daysCount: 6 }),
    ).toBeNull()
  })

  it('titleSimilarity：相同=1、無關接近 0', () => {
    expect(titleSimilarity('名古屋六日遊', '名古屋六日遊')).toBe(1)
    expect(titleSimilarity('名古屋六日遊', '首爾五日遊')).toBeLessThan(0.5)
  })
})
