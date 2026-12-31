import { describe, expect, it } from 'vitest'
import { getRecommendedPlacesForDestination } from '~/data/recommendedPlaces'
import { findKnownTransitSegment } from '~/data/knownTransit'

describe('名古屋建池 2026-12-25', () => {
  const pool = getRecommendedPlacesForDestination('kansai', '名古屋')
  it('至少 35 站都在池、座標合理、已查證、不重複', () => {
    expect(pool.length).toBeGreaterThanOrEqual(35)
    const ids = pool.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const p of pool) {
      // 含近郊：常滑（南）、長島麵包超人（西）、長久手吉卜力（東）、
      // 伊勢・鳥羽（西南）、白川鄉（北）
      expect(p.lat, p.id).toBeGreaterThan(34.4)
      expect(p.lat, p.id).toBeLessThan(36.4)
      expect(p.lng, p.id).toBeGreaterThan(136.6)
      expect(p.lng, p.id).toBeLessThan(137.2)
      expect(p.checkedAt, p.id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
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
    // 5 天範本補池：HARBS 甜點歸景點，矢場とん／花岡正餐
    expect(cat('nagoya-harbs-sakae')).toBe('景點')
    expect(cat('nagoya-yabaton')).toBe('知名餐廳')
    expect(cat('nagoya-hanaoka')).toBe('知名餐廳')
  })
  it('犬山交通段有名鐵', () => {
    const seg = findKnownTransitSegment('nagoya-unafuji', 'nagoya-inuyama-castle')
    expect(seg?.transitLine).toContain('名鐵')
  })
  it('範本近郊段交通具體（吉卜力 Linimo、麵包超人高速巴士）', () => {
    expect(findKnownTransitSegment('nagoya-oasis21', 'nagoya-ghibli-park')?.transitLine).toContain('Linimo')
    expect(findKnownTransitSegment('nagoya-parco', 'nagoya-anpanman')?.transitLine).toContain('高速巴士')
  })
})
