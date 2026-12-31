import { describe, expect, it } from 'vitest'
import { CITY_DECISION_CONFIGS, cityDecisionConfigFor } from '~/data/cityDecision'
import { CITY_GUIDES } from '~/data/guides'
import {
  decisionAlternativeRoutes,
  decisionHotelPlaceholder,
  decisionRecommendedRoute,
  decisionWishlist,
} from '~/utils/cityDecision'

describe('多城市三步決策模組', () => {
  it('已設定的城市回傳決策設定，未設定的城市回傳 null', () => {
    expect(cityDecisionConfigFor('busan')?.cityId).toBe('busan')
    expect(cityDecisionConfigFor('seoul')?.cityId).toBe('seoul')
    expect(cityDecisionConfigFor('tokyo')?.cityId).toBe('tokyo')
    expect(cityDecisionConfigFor('unknown-city')).toBeNull()
  })

  it('每個住宿區推薦的路線都對得上 guides.ts 查證過的路線（不抄設計圖示意數字）', () => {
    for (const config of CITY_DECISION_CONFIGS) {
      const guide = CITY_GUIDES.find((item) => item.citySlug === config.citySlug)
      expect(guide, config.citySlug).toBeTruthy()
      expect(config.stayAreas.length).toBeGreaterThanOrEqual(3)
      for (const area of config.stayAreas) {
        const route = decisionRecommendedRoute(guide!, area)
        expect(route, `${config.citySlug}/${area.id}`).toBeTruthy()
        expect(route!.durationMinutes).toBeGreaterThan(0)
        expect(route!.costText).toBeTruthy()
        const alternatives = decisionAlternativeRoutes(guide!, area)
        expect(alternatives.map((item) => item.name)).not.toContain(area.recommendedRouteName)
        expect(alternatives.length).toBe(guide!.airportRoutes.length - 1)
      }
    }
  })

  it('海雲台推巴士 1 號、西面推巴士 2 號、南浦推輕軌轉地鐵', () => {
    const config = cityDecisionConfigFor('busan')!
    const byId = Object.fromEntries(config.stayAreas.map((area) => [area.id, area.recommendedRouteName]))
    expect(byId.haeundae).toContain('巴士 1 號')
    expect(byId.seomyeon).toContain('巴士 2 號')
    expect(byId.nampo).toContain('輕軌')
  })

  it('排進行程的暫定住宿是虛線佔位卡，不冒充真實飯店', () => {
    const config = cityDecisionConfigFor('busan')!
    const guide = CITY_GUIDES.find((item) => item.citySlug === 'busan')!
    const hotel = decisionHotelPlaceholder(config, guide, config.stayAreas[0])
    expect(hotel.name).toBe('住宿（暫以海雲台站出發）')
    expect(hotel.category).toBe('住宿區域')
    expect(hotel.cityId).toBe('busan')
  })

  it('勾的景點帶進必去口袋，查不到的 id 略過', () => {
    const wishlist = decisionWishlist(['busan-x-the-sky', 'not-a-place', 'busan-songdo-cable'])
    expect(wishlist.map((item) => item.place.id)).toEqual(['busan-x-the-sky', 'busan-songdo-cable'])
    expect(wishlist.every((item) => item.isCustom === false)).toBe(true)
  })
})
