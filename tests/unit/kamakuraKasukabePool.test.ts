import { describe, expect, it } from 'vitest'
import { getPlacesByCity } from '~/data/places'
import { getRecommendedPlacesForDestination } from '~/data/recommendedPlaces'
import { findKnownTransitSegment } from '~/data/knownTransit'

describe('鎌倉＋春日部補池 2026-12-25', () => {
  it('鎌倉新站入東京池且已查證', () => {
    const tokyo = getPlacesByCity('tokyo')
    for (const id of ['tokyo-kamakura-komachi', 'tokyo-kamakura-toshimaya', 'tokyo-kamakura-kokomae']) {
      const p = tokyo.find((x) => x.id === id)
      expect(p, id).toBeTruthy()
      expect(p!.checkedAt).toBe('2026-12-25')
      expect(p!.lat).toBeGreaterThan(35.29)
      expect(p!.lat).toBeLessThan(35.33)
    }
    // 既有鎌倉站不重複
    const ids = tokyo.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('春日部新組 4 站，打春日部只拿春日部、東京春日部合併', () => {
    const pool = getRecommendedPlacesForDestination('tokyo', '春日部')
    expect(pool).toHaveLength(4)
    expect(pool.every((p) => p.id.startsWith('kasukabe-'))).toBe(true)
    for (const p of pool) {
      expect(p.checkedAt, p.id).toBe('2026-12-25')
      expect(p.openHours, p.id).not.toBe('依官方公告')
    }
    expect(pool.find((p) => p.id === 'kasukabe-tsutaya')!.category).toBe('知名餐廳')
    const merged = getRecommendedPlacesForDestination('tokyo', '東京春日部')
    expect(merged.some((p) => p.id === 'kasukabe-cinema-studio')).toBe(true)
    expect(merged.some((p) => p.id.startsWith('tokyo-'))).toBe(true)
  })
  it('交通段：橫須賀線、江之電、東武伊勢崎線', () => {
    expect(findKnownTransitSegment('tokyo-station', 'tokyo-kamakura-komachi')?.transitLine).toContain('橫須賀線')
    expect(findKnownTransitSegment('tokyo-kamakura-daibutsu', 'tokyo-kamakura-kokomae')?.transitLine).toContain('江之電')
    expect(findKnownTransitSegment('tokyo-kamakura-kokomae', 'tokyo-enoshima')?.transitLine).toContain('江之電')
    expect(findKnownTransitSegment('tokyo-ueno', 'kasukabe-cinema-studio')?.transitLine).toContain('東武伊勢崎線')
  })
})
