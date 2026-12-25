import { describe, expect, it } from 'vitest'
import { getRecommendedPlacesForDestination } from '~/data/recommendedPlaces'
import { getCityGuideBySlug } from '~/data/guides'

describe('銀山溫泉補池 2026-12-26', () => {
  it('打銀山溫泉只拿銀山組，90 分鐘規則寫清楚', () => {
    const pool = getRecommendedPlacesForDestination('tokyo', '銀山溫泉')
    expect(pool.map((p) => p.id)).toEqual(['ginzan-onsen-street', 'ginzan-taisho-romankan'])
    for (const p of pool) {
      expect(p.checkedAt, p.id).toBe('2026-12-26')
      expect(p.lat).toBeGreaterThan(38.5)
      expect(p.lat).toBeLessThan(38.6)
    }
    const street = pool[0]
    // 90 分鐘是自駕接駁回程優先，不是停留上限；花笠路線巴士不適用
    expect(street.tips).toContain('不是停留上限')
    expect(street.tips).toContain('花笠路線巴士直達')
    expect(street.tips).toContain('不適用 90 分鐘規則')
    expect(street.tips).toContain('¥1,000')
    expect(street.tips).toContain('出發前再看官網')
  })
  it('東京攻略有銀山溫泉 FAQ', () => {
    const faq = getCityGuideBySlug('tokyo')!.faqs.find((f) => f.question.includes('銀山溫泉'))
    expect(faq).toBeTruthy()
    expect(faq!.answer).toContain('90 分鐘只管自駕')
    expect(faq!.answer).toContain('末班 18:21')
  })
})
