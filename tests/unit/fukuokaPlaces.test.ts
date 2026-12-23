import { describe, expect, it } from 'vitest'
import { getRecommendedPlacesForDestination } from '~/data/recommendedPlaces'

const NEW_IDS = [
  'kyushu-nakasu-yatai', 'kyushu-kawabata', 'kyushu-fukuoka-art-museum',
  'kyushu-momochi', 'kyushu-hakozaki', 'kyushu-uminonakamichi',
  'kyushu-yanagawa', 'kyushu-itoshima-oyster', 'kyushu-futamigaura',
  'kyushu-miyajidake'
]

describe('福岡補池 2026-12-23', () => {
  const pool = getRecommendedPlacesForDestination('kansai', '福岡')
  it('新站都在福岡池、座標合理、已查證', () => {
    for (const id of NEW_IDS) {
      const p = pool.find((x) => x.id === id)
      expect(p, id).toBeTruthy()
      expect(p!.lat).toBeGreaterThan(33)
      expect(p!.lat).toBeLessThan(34)
      expect(p!.lng).toBeGreaterThan(130)
      expect(p!.lng).toBeLessThan(131)
      expect(p!.checkedAt).toBe('2026-12-23')
      expect(p!.openHours).not.toBe('依官方公告')
    }
  })
  it('既有五站不重複', () => {
    const ids = pool.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ['kyushu-dazaifu', 'kyushu-ohori-park', 'kyushu-canal-city', 'kyushu-fukuoka-tower', 'kyushu-kushida-shrine']) {
      expect(ids.filter((x) => x === id)).toHaveLength(1)
    }
  })
  it('牡蠣小屋只在冬季月份、屋台傍晚', () => {
    expect(pool.find((p) => p.id === 'kyushu-itoshima-oyster')!.openMonths).toEqual([10, 11, 12, 1, 2, 3, 4])
    expect(pool.find((p) => p.id === 'kyushu-nakasu-yatai')!.bestTime).toBe('evening')
  })
})
