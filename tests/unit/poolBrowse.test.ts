import { describe, expect, it } from 'vitest'
import { allPoolPlaces, filterPool, poolCities, resolvePoolSlug } from '~/utils/poolBrowse'

const ALL = allPoolPlaces()

describe('poolBrowse', () => {
  it('每個城市都有 slug、站數與餐廳數，依站數排序', () => {
    const cities = poolCities(ALL)
    expect(cities.length).toBeGreaterThan(10)
    for (const c of cities) {
      expect(c.slug, c.cityName).toMatch(/^[a-z0-9-]+$/)
      expect(c.total).toBeGreaterThan(0)
      expect(c.restaurants).toBeLessThanOrEqual(c.total)
      expect(c.checked).toBeLessThanOrEqual(c.total)
    }
    const totals = cities.map((c) => c.total)
    expect([...totals].sort((a, b) => b - a)).toEqual(totals)
    // 推薦池城市用英文 slug，不再是 ?city=橫濱
    expect(cities.find((c) => c.cityName === '橫濱')?.slug).toBe('yokohama')
    expect(cities.find((c) => c.cityName === '名古屋・犬山')?.slug).toBe('nagoya')
  })

  it('餐廳篩選只回知名餐廳，景點不含餐廳', () => {
    const city = poolCities(ALL)[0]
    const food = filterPool(ALL, { slug: city.slug, kind: 'restaurant', query: '' })
    expect(food.every((p) => p.category === '知名餐廳')).toBe(true)
    const spots = filterPool(ALL, { slug: city.slug, kind: 'spot', query: '' })
    expect(spots.every((p) => p.category !== '知名餐廳')).toBe(true)
    expect(food.length + spots.length).toBe(city.total)
  })

  it('搜尋比對名稱、標籤與車站，最新查證排序', () => {
    const rows = filterPool(ALL, { slug: 'busan', kind: 'all', query: '豬肉湯飯', newestFirst: true })
    expect(rows.length).toBeGreaterThan(0)
    const dates = rows.map((p) => p.checkedAt || '')
    expect([...dates].sort().reverse()).toEqual(dates)
    // 卡片上看得到的車站要搜得到（港未來站）
    const byStation = filterPool(ALL, { slug: 'yokohama', kind: 'all', query: '港未來' })
    expect(byStation.length).toBeGreaterThan(0)
    expect(byStation.every((p) => p.poolSlug === 'yokohama')).toBe(true)
  })

  it('舊網址 city 參數轉 slug', () => {
    expect(resolvePoolSlug(ALL, '橫濱')).toBe('yokohama')
    expect(resolvePoolSlug(ALL, 'tokyo')).toBe('tokyo')
    expect(resolvePoolSlug(ALL, '犬山')).toBe('nagoya')
    expect(resolvePoolSlug(ALL, '不存在的城市')).toBeNull()
  })
})
