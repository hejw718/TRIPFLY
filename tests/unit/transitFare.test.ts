import { describe, expect, it } from 'vitest'
import { dayTransportCost, transitFareLocal, type TransportLeg } from '~/utils/transitFare'
import { plannerDayCost } from '~/utils/dayBudget'

const leg = (over: Partial<TransportLeg>): TransportLeg => ({
  modeLabel: '大眾運輸', distanceKm: 5, fromName: 'A', toName: 'B', fromCity: '釜山', toCity: '釜山',
  fromLat: 35.15, fromLng: 129.06, toLat: 35.16, toLng: 129.1, ...over,
})
const busan = { cityId: 'busan' as const, placeHint: '釜山' }

describe('transitFareLocal', () => {
  it('釜山地鐵：10 km 內 1 區、以上 2 區', () => {
    expect(transitFareLocal(leg({ distanceKm: 8 }))).toEqual({ currency: 'KRW', amount: 1600 })
    expect(transitFareLocal(leg({ distanceKm: 12 }))).toEqual({ currency: 'KRW', amount: 1800 })
  })
  it('首爾：10 km 內 1,550，之後每 5 km +100，超過 50 km 不算', () => {
    const s = (km: number) => transitFareLocal(leg({ fromCity: '首爾', toCity: '首爾', distanceKm: km }))?.amount
    expect(s(9)).toBe(1550)
    expect(s(12)).toBe(1650)
    expect(s(50)).toBe(2350)
    expect(s(60)).toBeUndefined()
  })
  it('京阪神：大阪市區用大阪 Metro、京都市區用市巴士，範圍外不算', () => {
    const osaka = leg({ fromCity: '京阪神', toCity: '京阪神', distanceKm: 5, fromLat: 34.67, fromLng: 135.5, toLat: 34.7, toLng: 135.5 })
    expect(transitFareLocal(osaka)).toEqual({ currency: 'JPY', amount: 240 })
    const kyoto = leg({ fromCity: '京阪神', toCity: '京阪神', distanceKm: 5, fromLat: 35.0, fromLng: 135.77, toLat: 34.99, toLng: 135.78 })
    expect(transitFareLocal(kyoto)).toEqual({ currency: 'JPY', amount: 230 })
    // 大阪 → 京都、奈良：沒有票價資料
    expect(transitFareLocal({ ...osaka, toLat: 35.0, toLng: 135.77, distanceKm: 45 })).toBeNull()
    expect(transitFareLocal({ ...osaka, toLat: 34.68, toLng: 135.83 })).toBeNull()
  })
  it('暫定住宿沒寫城市時看另一端', () => {
    expect(transitFareLocal(leg({ fromCity: '' }))).toEqual({ currency: 'KRW', amount: 1600 })
  })
  it('跨城、機場不算', () => {
    expect(transitFareLocal(leg({ toCity: '首爾' }))).toBeNull()
    expect(transitFareLocal(leg({ fromName: '金海機場' }))).toBeNull()
  })
})

describe('dayTransportCost', () => {
  it('搭車＋計程車換台幣，走路不算段，自駕不算，沒資料的段另計', () => {
    const cost = dayTransportCost(
      [
        leg({ distanceKm: 5 }),
        leg({ modeLabel: '步行', distanceKm: 0.5 }),
        leg({ modeLabel: '計程車', distanceKm: 4 }),
        leg({ modeLabel: '自駕', distanceKm: 20 }),
        leg({ toCity: '首爾', distanceKm: 300, modeLabel: '大眾運輸（釜山→首爾）' }),
        leg({ modeLabel: '尚未定位（可補貼 Google Maps 連結）', distanceKm: 0 }),
      ],
      busan,
    )
    // 1,600 + 計程車 4,800+4×750=7,800 → ₩9,400 × 0.025（1 台幣 = 40 韓幣）= 235
    expect(cost).toEqual({ amountTwd: 235, legCount: 2, unpricedCount: 2 })
  })
  it('沒有票價資料的目的地全部算沒資料', () => {
    const cost = dayTransportCost([leg({ fromCity: '台北', toCity: '台北' })], { cityId: 'busan', customDestination: '冰島', placeHint: '冰島' })
    expect(cost.legCount).toBe(0)
    expect(cost.unpricedCount).toBe(1)
  })
  it('併進每日花費合計', () => {
    const day = plannerDayCost([{ name: 'X', estimatedCostTwd: 500, verified: true }], { amountTwd: 221, legCount: 2, unpricedCount: 0 })
    expect(day.totalTwd).toBe(720)
    expect(day.transport?.legCount).toBe(2)
  })
})
