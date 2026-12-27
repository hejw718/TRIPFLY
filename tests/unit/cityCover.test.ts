import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_OG_IMAGE, getDestinationCover, getOgCoverImage } from '~/utils/cityCover'
import { allPoolPlaces, poolCities } from '~/utils/poolBrowse'

describe('getOgCoverImage', () => {
  it('京阪神分享圖是伏見稻荷千本鳥居代表圖', () => {
    expect(getOgCoverImage('京阪神', 'kansai')).toBe(DEFAULT_OG_IMAGE)
    expect(DEFAULT_OG_IMAGE).toContain('Fushimi_Inari_Taisha_Senbon_Torii')
  })

  it('每個景點餐廳清單城市都有 https 分享圖，不落回 data URI 佔位圖', () => {
    for (const c of poolCities(allPoolPlaces())) {
      const img = getOgCoverImage(c.cityName, c.slug)
      expect(img, c.cityName).toMatch(/^https:\/\//)
    }
  })

  it('每個清單城市封面都是本地近年實景圖，檔案真的存在', () => {
    for (const c of poolCities(allPoolPlaces())) {
      const cover = getDestinationCover(c.cityName, c.cityId as never)
      expect(cover, c.cityName).toBe(`/covers/pool-${c.slug}.webp`)
      expect(existsSync(join(process.cwd(), 'public', cover)), cover).toBe(true)
    }
  })

  it('不認識的目的地也給預設代表圖，不給破圖', () => {
    expect(getOgCoverImage('某個沒聽過的地方')).toBe(DEFAULT_OG_IMAGE)
  })
})
