import { describe, expect, it } from 'vitest'
import { getPlaceById } from '~/data/places'

// 京都 10 家（2026-12-19 查證補入）：正餐進餐廳池，咖啡甜點不當正餐
const KYOTO_IDS = [
  'kansai-kyoami-shu',
  'kansai-gokago',
  'kansai-here-kiyomizu',
  'kansai-riko-kimono-gion',
  'kansai-sagano-tofu',
  'kansai-arabica-arashiyama',
  'kansai-mamemono-taiyaki',
  'kansai-ramen-daisenso',
  'kansai-naruto-taiyaki',
  'kansai-sticks-coffee'
]

describe('京都地點資料庫', () => {
  it('10 家都在 kansai、座標落在京都市區、地址已查證', () => {
    for (const id of KYOTO_IDS) {
      const place = getPlaceById(id)
      expect(place, id).toBeTruthy()
      expect(place!.cityId).toBe('kansai')
      expect(place!.lat).toBeGreaterThan(34.9)
      expect(place!.lat).toBeLessThan(35.1)
      expect(place!.lng).toBeGreaterThan(135.6)
      expect(place!.lng).toBeLessThan(135.85)
      expect(place!.localName).toBeTruthy()
      expect(place!.localAddress).toContain('京都')
      expect(place!.checkedAt).toBe('2026-12-19')
    }
  })

  it('只有正餐三家是知名餐廳，咖啡甜點不進正餐池', () => {
    const meals = KYOTO_IDS.filter((id) => getPlaceById(id)!.category === '知名餐廳')
    expect(meals).toEqual(['kansai-sagano-tofu', 'kansai-ramen-daisenso', 'kansai-sticks-coffee'])
  })

  it('璃光和服是文化體驗且有官方預約連結', () => {
    const kimono = getPlaceById('kansai-riko-kimono-gion')!
    expect(kimono.category).toBe('文化體驗')
    expect(kimono.bookingUrl).toBe('https://booking.rikokimono.com/gion/')
  })
})
