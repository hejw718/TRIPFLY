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

describe('東京的範圍框：近郊不能套東京 Metro 票價', () => {
  const tokyoLeg = (over: Partial<TransportLeg>): TransportLeg => ({
    modeLabel: '大眾運輸', distanceKm: 5, fromName: 'A', toName: 'B',
    fromCity: '東京', toCity: '東京',
    fromLat: 35.6812, fromLng: 139.7671, toLat: 35.6896, toLng: 139.7006, ...over,
  })

  it('23 區內照樣算得出票價', () => {
    expect(transitFareLocal(tokyoLeg({}))).toEqual({ currency: 'JPY', amount: 178 })
    expect(transitFareLocal(tokyoLeg({ distanceKm: 9 }))).toEqual({ currency: 'JPY', amount: 209 })
  })
  it('鎌倉到江之島（江ノ電）不算東京 Metro', () => {
    expect(transitFareLocal(tokyoLeg({ distanceKm: 8, fromLat: 35.3192, fromLng: 139.5467, toLat: 35.2996, toLng: 139.4817 }))).toBeNull()
  })
  it('橫濱市內不算東京 Metro', () => {
    expect(transitFareLocal(tokyoLeg({ distanceKm: 5, fromLat: 35.4558, fromLng: 139.6317, toLat: 35.4437, toLng: 139.638 }))).toBeNull()
  })
  it('河口湖不算東京 Metro', () => {
    expect(transitFareLocal(tokyoLeg({ distanceKm: 6, fromLat: 35.5006, fromLng: 138.7554, toLat: 35.4876, toLng: 138.7731 }))).toBeNull()
  })
  it('沒有座標就不猜', () => {
    expect(transitFareLocal({ ...tokyoLeg({}), fromLat: undefined, fromLng: undefined })).toBeNull()
  })
})

describe('沒有距離就是「不知道」，不是最低票價', () => {
  it('搭車段：距離缺漏或為 0 都回 null', () => {
    expect(transitFareLocal(leg({ distanceKm: undefined }))).toBeNull()
    expect(transitFareLocal(leg({ distanceKm: 0 }))).toBeNull()
    expect(transitFareLocal(leg({ distanceKm: 5 }))).toEqual({ currency: 'KRW', amount: 1600 })
  })
  it('一天的交通費：沒距離的段算進 unpricedCount', () => {
    const r = dayTransportCost([leg({ distanceKm: 5 }), leg({ distanceKm: 8 }), leg({ distanceKm: undefined })], busan)
    expect(r.legCount).toBe(2)
    expect(r.unpricedCount).toBe(1)
    expect(r.amountTwd).toBe(dayTransportCost([leg({ distanceKm: 5 }), leg({ distanceKm: 8 })], busan).amountTwd)
  })
  it('計程車段沒距離也不收起跳價', () => {
    const taxi = (km?: number) => leg({ modeLabel: '計程車（估算）', distanceKm: km })
    expect(dayTransportCost([taxi(undefined)], busan)).toEqual({ amountTwd: 0, legCount: 0, unpricedCount: 1 })
    expect(dayTransportCost([taxi(5)], busan).legCount).toBe(1)
  })
})
