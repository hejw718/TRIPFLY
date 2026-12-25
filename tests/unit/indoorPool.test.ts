import { describe, expect, it } from 'vitest'
import { PLACES } from '~/data/places'

// 室內補池 2026-12-26：下雪最兇的北海道不能是 0，四城都要有夠多雨天室內站
describe('室內景點池', () => {
  const indoor = (city: string) =>
    PLACES.filter((p) => p.cityId === city && (p.tags || []).includes('雨天室內'))

  it('四城室內站數達標', () => {
    expect(indoor('hokkaido').length).toBeGreaterThanOrEqual(15)
    expect(indoor('okinawa').length).toBeGreaterThanOrEqual(10)
    expect(indoor('tokyo').length).toBeGreaterThanOrEqual(15)
    expect(indoor('kansai').length).toBeGreaterThanOrEqual(15)
  })

  it('新增室內站都有查證日與雨天室內標籤', () => {
    const ids = [
      'hokkaido-aoao', 'hokkaido-chikagai', 'okinawa-dmm-aquarium',
      'tokyo-science-museum', 'tokyo-sumida-aquarium', 'kansai-kaiyukan',
      'kansai-kobe-animal-kingdom'
    ]
    for (const id of ids) {
      const p = PLACES.find((x) => x.id === id)
      expect(p, id).toBeTruthy()
      expect(p!.tags).toContain('雨天室內')
      expect(p!.checkedAt).toBe('2026-12-26')
    }
  })
})
