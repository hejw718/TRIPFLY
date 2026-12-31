import { describe, expect, it } from 'vitest'
import { allPoolPlaces } from '~/utils/poolBrowse'
import {
  buildPoolQuickPlanInput,
  generateTripFromPoolPocket,
  suggestDaysForPocketCount
} from '~/utils/poolQuickPlan'

const ALL = allPoolPlaces()

describe('景點餐廳清單「放口袋一鍵排順」', () => {
  it('依勾選家數推薦合理天數', () => {
    expect(suggestDaysForPocketCount(1)).toBe(2)
    expect(suggestDaysForPocketCount(2)).toBe(2)
    expect(suggestDaysForPocketCount(3)).toBe(3)
    expect(suggestDaysForPocketCount(5)).toBe(4)
    expect(suggestDaysForPocketCount(8)).toBe(5)
  })

  it('內建城市（釜山）勾 3 家餐廳直接生成 3 天順路行程，且口袋餐廳進排程', () => {
    const busanMeals = ALL.filter((p) => p.poolSlug === 'busan' && p.category === '知名餐廳').slice(0, 3)
    expect(busanMeals).toHaveLength(3)

    const trip = generateTripFromPoolPocket({
      slug: 'busan',
      cityName: '釜山',
      pickedPlaces: busanMeals,
      days: 3,
      startDate: '2027-02-10'
    })

    expect(trip.cityId).toBe('busan')
    expect(trip.days).toHaveLength(3)
    const allIds = new Set(trip.days.flatMap((d) => d.placeIds))
    const hitCount = busanMeals.filter((p) => allIds.has(p.id)).length
    expect(hitCount).toBeGreaterThanOrEqual(2)
  })

  it('推薦池城市（福岡）勾 2 家店能正確走 customDestination 管線生成', () => {
    const fukuokaPlaces = ALL.filter((p) => p.poolSlug === 'fukuoka').slice(0, 2)
    expect(fukuokaPlaces).toHaveLength(2)

    const input = buildPoolQuickPlanInput({
      slug: 'fukuoka',
      cityName: '福岡',
      pickedPlaces: fukuokaPlaces,
      days: 3,
      startDate: '2027-02-10'
    })
    expect(input.customDestination).toBe('福岡')
    expect(input.wishlist).toHaveLength(2)

    const trip = generateTripFromPoolPocket({
      slug: 'fukuoka',
      cityName: '福岡',
      pickedPlaces: fukuokaPlaces,
      days: 3,
      startDate: '2027-02-10'
    })
    expect(trip.days).toHaveLength(3)
    expect(trip.days.some((d) => d.placeIds.length >= 2)).toBe(true)
  })
})
