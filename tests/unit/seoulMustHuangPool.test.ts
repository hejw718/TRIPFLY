import { describe, expect, it } from 'vitest'
import { RAW_PLACES_KOREA } from '~/data/places-korea'

const ids = [
  'seoul-gop-mapo', 'seoul-alla-prima', 'seoul-july', 'seoul-negi-dining',
  'seoul-ilpyeon-myeongdong', 'seoul-hanyeosa-gejang', 'seoul-pungcheon-eel',
  'seoul-heukdonga-myeongdong', 'seoul-mapo-mandu', 'seoul-sinsajeon',
  'seoul-front-seoul', 'seoul-reve-doux', 'seoul-bbq-myeongdong', 'seoul-jogaedo',
]

describe('首爾 22 家清單補池', () => {
  it('新增 14 家資料齊全、咖啡甜點不當正餐', () => {
    for (const id of ids) {
      const p = RAW_PLACES_KOREA.find((x) => x.id === id)
      expect(p, id).toBeTruthy()
      expect(p!.cityId).toBe('seoul')
      expect(p!.nearestStation).toBeTruthy()
      expect(p!.openHours).toBeTruthy()
      expect(p!.checkedAt).toBe('2026-12-27')
      expect(p!.lat).toBeGreaterThan(37.4)
      expect(p!.lng).toBeGreaterThan(126.8)
    }
    for (const id of ['seoul-front-seoul', 'seoul-reve-doux']) {
      expect(RAW_PLACES_KOREA.find((x) => x.id === id)!.category).toBe('景點')
    }
  })

  it('米其林高價有標價格與訂位、不會被當平價餐', () => {
    const alla = RAW_PLACES_KOREA.find((x) => x.id === 'seoul-alla-prima')!
    expect(alla.estimatedCostTwd).toBeGreaterThanOrEqual(8000)
    expect(alla.tips).toContain('390,000')
    expect(alla.bookingUrl).toContain('catchtable')
    const july = RAW_PLACES_KOREA.find((x) => x.id === 'seoul-july')!
    expect(july.estimatedCostTwd).toBeGreaterThanOrEqual(3000)
    expect(july.openHours).toContain('週日、週一公休')
  })
})
