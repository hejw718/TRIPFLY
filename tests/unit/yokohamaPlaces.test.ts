import { describe, expect, it } from 'vitest'
import { getRecommendedPlacesForDestination, getRecommendedPoolPlaces } from '~/data/recommendedPlaces'
import { findKnownTransitSegment } from '~/data/knownTransit'

describe('橫濱建池 2026-12-25', () => {
  const pool = getRecommendedPlacesForDestination('tokyo', '橫濱')
  it('23 站都在池、座標合理、已查證、不重複', () => {
    expect(pool).toHaveLength(23)
    const ids = pool.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const p of pool) {
      expect(p.lat, p.id).toBeGreaterThan(35.4)
      expect(p.lat, p.id).toBeLessThan(35.48)
      expect(p.lng, p.id).toBeGreaterThan(139.6)
      expect(p.lng, p.id).toBeLessThan(139.67)
      expect(p.checkedAt, p.id).toBe('2026-12-25')
      expect(p.openHours, p.id).not.toBe('依官方公告')
    }
  })
  it('打橫濱只拿橫濱池、不整包東京；東京橫濱合併兩邊', () => {
    expect(pool.every((p) => p.id.startsWith('yokohama-'))).toBe(true)
    const merged = getRecommendedPlacesForDestination('tokyo', '東京橫濱')
    expect(merged.some((p) => p.id === 'yokohama-akarenga')).toBe(true)
    expect(merged.some((p) => p.id.startsWith('tokyo-'))).toBe(true)
  })
  it('正餐與甜點咖啡分流、早餐有著落', () => {
    const cat = (id: string) => pool.find((p) => p.id === id)!.category
    expect(cat('yokohama-manchinro')).toBe('知名餐廳')
    expect(cat('yokohama-suehiro')).toBe('知名餐廳')
    expect(cat('yokohama-jyubankan')).toBe('景點')
    expect(cat('yokohama-mutekiro-cafe')).toBe('景點')
    const breakfast = pool.filter((p) => p.tags.includes('早餐'))
    expect(breakfast.map((p) => p.id)).toContain('yokohama-shatenki2')
  })
  it('池子瀏覽頁看得到橫濱與名古屋', () => {
    const all = getRecommendedPoolPlaces()
    expect(all.filter((p) => p.cityName === '橫濱')).toHaveLength(23)
    expect(all.filter((p) => p.id.startsWith('nagoya-'))).toHaveLength(20)
  })
  it('東京⇄橫濱與市內交通段', () => {
    expect(findKnownTransitSegment('tokyo-shibuya', 'yokohama-chinatown')?.transitLine).toContain('東橫線')
    expect(findKnownTransitSegment('tokyo-station', 'yokohama-akarenga')?.transitLine).toContain('東海道線')
    expect(findKnownTransitSegment('yokohama-chinatown', 'yokohama-sankeien')?.transitLine).toContain('巴士')
  })
})
