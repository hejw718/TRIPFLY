import { describe, expect, it } from 'vitest'
import { mergeBookingExtracts, pickOutboundReturn } from '~/utils/bookingImport'

// 「再加截圖」靠 mergeBookingExtracts([已讀到的, 新的一批]) 接上去。
// 一批最多 3 張，先丟訂房截圖的人原本沒辦法再補機票：
// 結果畫面只有「重新選截圖」（整批丟掉）跟「填入行程」。
const hotel = (name: string, checkIn?: string) => ({ name, checkInDate: checkIn })
const flight = (flightNo: string, extra: Record<string, unknown> = {}) => ({ flightNo, ...extra })

describe('再加截圖：跟已讀到的合併', () => {
  it('先訂房、後機票，兩邊都留著', () => {
    const prev = { flights: [], hotels: [hotel('大阪中之島', '2027-03-01'), hotel('京都四条')] }
    const next = { flights: [flight('BR132', { fromCode: 'TPE', toCode: 'KIX' })], hotels: [] }
    const merged = mergeBookingExtracts([prev, next])
    expect(merged.hotels.map((h) => h.name)).toEqual(['大阪中之島', '京都四条'])
    expect(merged.flights).toHaveLength(1)
    expect(pickOutboundReturn(merged.flights).outbound?.flightNo).toBe('BR132')
  })

  it('同一間飯店重複丟不會變兩筆', () => {
    const prev = { flights: [], hotels: [hotel('大阪中之島', '2027-03-01')] }
    const next = { flights: [], hotels: [hotel('大阪中之島', '2027-03-01'), hotel('札幌大通')] }
    const merged = mergeBookingExtracts([prev, next])
    expect(merged.hotels.map((h) => h.name)).toEqual(['大阪中之島', '札幌大通'])
  })

  it('已經讀到的值不會被後來的蓋掉', () => {
    const prev = { flights: [], hotels: [hotel('大阪中之島', '2027-03-01')] }
    const next = { flights: [], hotels: [hotel('大阪中之島', '2027-09-09')] }
    expect(mergeBookingExtracts([prev, next]).hotels[0].checkInDate).toBe('2027-03-01')
  })

  it('同班號不同日期視為兩段（去程與回程）', () => {
    const prev = { flights: [flight('BR132', { departDate: '2027-03-01' })], hotels: [] }
    const next = { flights: [flight('BR132', { departDate: '2027-03-07' })], hotels: [] }
    expect(mergeBookingExtracts([prev, next]).flights).toHaveLength(2)
  })

  it('補加的那批讀不到東西時，原本的不受影響', () => {
    const prev = { flights: [], hotels: [hotel('大阪中之島')] }
    const merged = mergeBookingExtracts([prev, { flights: [], hotels: [] }])
    expect(merged.hotels).toHaveLength(1)
  })
})
