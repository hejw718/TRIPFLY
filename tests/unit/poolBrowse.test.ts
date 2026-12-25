import { describe, expect, it } from 'vitest'
import { PLACES } from '~/data/places'
import { filterPool, poolCities } from '~/utils/poolBrowse'

describe('poolBrowse', () => {
  it('每個城市都有站數與餐廳數', () => {
    const cities = poolCities(PLACES)
    expect(cities.length).toBeGreaterThan(5)
    for (const c of cities) {
      expect(c.total).toBeGreaterThan(0)
      expect(c.restaurants).toBeLessThanOrEqual(c.total)
    }
  })

  it('餐廳篩選只回知名餐廳，景點不含餐廳', () => {
    const city = poolCities(PLACES)[0]
    const food = filterPool(PLACES, { cityId: city.cityId, kind: 'restaurant', query: '' })
    expect(food.every((p) => p.category === '知名餐廳')).toBe(true)
    const spots = filterPool(PLACES, { cityId: city.cityId, kind: 'spot', query: '' })
    expect(spots.every((p) => p.category !== '知名餐廳')).toBe(true)
    expect(food.length + spots.length).toBe(city.total)
  })

  it('搜尋比對名稱與標籤，最新查證排序', () => {
    const rows = filterPool(PLACES, { cityId: 'busan', kind: 'all', query: '豬肉湯飯', newestFirst: true })
    expect(rows.length).toBeGreaterThan(0)
    const dates = rows.map((p) => p.checkedAt || '')
    expect([...dates].sort().reverse()).toEqual(dates)
  })
})
