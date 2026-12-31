import { describe, expect, it } from 'vitest'
import { carRentalTimesText } from '~/utils/carRentalText'
import { uncoveredHotelNights, uncoveredNightsText } from '~/utils/tripReadiness'

describe('第 2、4 步共用的行程資訊文字', () => {
  it('租車寫「取車／還車」，不寫成像同一天的「11:30–14:00」', () => {
    expect(carRentalTimesText({ pickupTime: '11:30', returnTime: '14:00' })).toBe('取車 11:30・還車 14:00')
    expect(carRentalTimesText({ pickupTime: '11:30', returnTime: '14:00' }, ' / ')).toBe('取車 11:30 / 還車 14:00')
    expect(carRentalTimesText({ pickupTime: '11:30', returnTime: '' })).toBe('取車 11:30')
  })

  it('沒住宿的晚上：最後一天不算，連續的合成一段', () => {
    const hotels = [{ checkInDay: 1, checkOutDay: 2 }, { checkInDay: 5, checkOutDay: 6 }]
    expect(uncoveredHotelNights(7, hotels)).toEqual([2, 3, 4, 6])
    expect(uncoveredNightsText([2, 3, 4, 6])).toBe('D2–D4、D6 晚上還沒住宿')
    expect(uncoveredNightsText([])).toBe('')
    expect(uncoveredHotelNights(3, [{ checkInDay: 1, checkOutDay: 3 }])).toEqual([])
  })
})
