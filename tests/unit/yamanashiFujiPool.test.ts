import { describe, expect, it } from 'vitest'
import { getPlacesByCity } from '~/data/places'
import { dayTripAreaAt } from '~/data/dayTripAreas'

const NEW_IDS = [
  'tokyo-fuji-fujiq',
  'tokyo-fuji-kitaguchi-sengen',
  'tokyo-fuji-narusawa-ice-cave',
  'tokyo-fuji-fugaku-wind-cave',
  'tokyo-fuji-kawaguchiko-museum',
  'tokyo-fuji-konohana-museum',
  'tokyo-fuji-appare-cruise',
  'tokyo-fuji-ubuyagasaki',
  'tokyo-fuji-hananomiyako'
]

describe('山梨富士五湖補池 2026-12-26', () => {
  it('9 站入東京池、已查證、座標在富士山近郊區內', () => {
    const tokyo = getPlacesByCity('tokyo')
    for (const id of NEW_IDS) {
      const p = tokyo.find((x) => x.id === id)
      expect(p, id).toBeTruthy()
      expect(p!.checkedAt, id).toBe('2026-12-26')
      expect(p!.localAddress, id).toContain('山梨県')
      expect(dayTripAreaAt(p!.lat, p!.lng)?.id, id).toBe('tokyo-fuji')
    }
    const ids = tokyo.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('公休寫進營業時間（週二休館／不定休／休園不定期）', () => {
    const tokyo = getPlacesByCity('tokyo')
    expect(tokyo.find((p) => p.id === 'tokyo-fuji-kawaguchiko-museum')!.openHours).toContain('週二休館')
    expect(tokyo.find((p) => p.id === 'tokyo-fuji-konohana-museum')!.openHours).toContain('不定休')
    expect(tokyo.find((p) => p.id === 'tokyo-fuji-fujiq')!.openHours).toContain('休園不定期')
  })
})
