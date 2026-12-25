import { describe, expect, it } from 'vitest'
import { getRecommendedPlacesForDestination } from '~/data/recommendedPlaces'
import { findKnownTransitSegment } from '~/data/knownTransit'

describe('名古屋建池 2026-12-25', () => {
  const pool = getRecommendedPlacesForDestination('kansai', '名古屋')
  it('20 站都在池、座標合理、已查證、不重複', () => {
    expect(pool).toHaveLength(20)
    const ids = pool.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const p of pool) {
      expect(p.lat, p.id).toBeGreaterThan(35)
      expect(p.lat, p.id).toBeLessThan(35.5)
      expect(p.lng, p.id).toBeGreaterThan(136.8)
      expect(p.lng, p.id).toBeLessThan(137)
      expect(p.checkedAt, p.id).toBe('2026-12-25')
      expect(p.openHours, p.id).not.toBe('依官方公告')
    }
  })
  it('正餐與甜點咖啡分流', () => {
    const cat = (id: string) => pool.find((p) => p.id === id)!.category
    expect(cat('nagoya-unafuji')).toBe('知名餐廳')
    expect(cat('nagoya-houraiken')).toBe('知名餐廳')
    expect(cat('nagoya-soba-matsui')).toBe('知名餐廳')
    expect(cat('nagoya-piyorin')).toBe('景點')
    expect(cat('nagoya-glitch-coffee')).toBe('景點')
  })
  it('犬山交通段有名鐵', () => {
    const seg = findKnownTransitSegment('nagoya-unafuji', 'nagoya-inuyama-castle')
    expect(seg?.transitLine).toContain('名鐵')
  })
})
