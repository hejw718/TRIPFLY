import { describe, expect, it } from 'vitest'
import { CITY_GUIDES } from '~/data/guides'
import { CITY_GUIDE_LINKS } from '~/data/guideLinks'

describe('首頁懶人包城市入口', () => {
  it('跟 CITY_GUIDES 同一組城市、同樣順序，連結不會壞', () => {
    expect(CITY_GUIDE_LINKS.map((g) => [g.citySlug, g.cityId])).toEqual(CITY_GUIDES.map((g) => [g.citySlug, g.cityId]))
  })
})
