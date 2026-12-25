import { describe, expect, it } from 'vitest'
import { allPoolPlaces, poolCities } from '~/utils/poolBrowse'

const ALL = allPoolPlaces()
const CITIES = poolCities(ALL)

describe('清單首頁的城市卡', () => {
  it('每個城市都有國家，國家膠囊加起來等於城市數', () => {
    expect(CITIES.every((c) => Boolean(c.country))).toBe(true)
    const counts = new Map<string, number>()
    for (const c of CITIES) counts.set(c.country, (counts.get(c.country) || 0) + 1)
    expect([...counts.values()].reduce((a, b) => a + b, 0)).toBe(CITIES.length)
  })
  it('內建城市帶得出 cityId，自訂目的地沒有（插畫走通用款）', () => {
    const builtin = CITIES.filter((c) => c.cityId)
    expect(builtin.length).toBeGreaterThan(0)
    expect(builtin.length).toBeLessThan(CITIES.length)
    expect(CITIES.find((c) => c.slug === 'tokyo')?.cityId).toBe('tokyo')
    expect(CITIES.find((c) => c.slug === 'yokohama')?.cityId).toBeUndefined()
  })
  it('城市卡上的地點數等於該城市實際的地點數', () => {
    for (const c of CITIES) {
      expect(c.total).toBe(ALL.filter((p) => p.poolSlug === c.slug).length)
    }
  })
  it('池子裡沒有的國家不會長出膠囊（例如台灣）', () => {
    expect(CITIES.some((c) => c.country === '台灣')).toBe(false)
  })
})
