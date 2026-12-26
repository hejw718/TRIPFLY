import { describe, expect, it } from 'vitest'
import {
  isFoodPlace, wishBrowseCounts, wishBrowseFilter, wishBrowseGroups, wishBrowsePlaces,
} from '~/utils/wishBrowse'
import { getPlacesByCity } from '~/data/places'
import type { CityId } from '~/types/travel'

const CITIES: CityId[] = ['tokyo', 'kansai', 'hokkaido', 'okinawa', 'seoul', 'busan', 'jeju', 'shikoku']

describe('新建行程「看全部地點」的篩選', () => {
  it.each(CITIES)('%s：住宿與交通樞紐不列（它們不是「想去的地方」）', (cityId) => {
    for (const p of wishBrowsePlaces(cityId)) {
      expect(p.category, p.name).not.toBe('住宿區域')
      expect(p.category, p.name).not.toBe('交通樞紐')
    }
  })

  it.each(CITIES)('%s：每個城市都有東西可看', (cityId) => {
    expect(wishBrowsePlaces(cityId).length).toBeGreaterThan(8)
  })

  it('景點與吃的加起來等於全部，不重不漏', () => {
    for (const cityId of CITIES) {
      const places = wishBrowsePlaces(cityId)
      const c = wishBrowseCounts(places)
      expect(c.sight + c.food, cityId).toBe(c.all)
      expect(wishBrowseFilter(places, { kind: 'sight' }).length).toBe(c.sight)
      expect(wishBrowseFilter(places, { kind: 'food' }).length).toBe(c.food)
    }
  })

  it('知名餐廳與美食商圈算「吃的」，景點不算', () => {
    const places = wishBrowsePlaces('tokyo')
    const sushi = places.find((p) => p.category === '知名餐廳')!
    const sight = places.find((p) => p.category === '景點')!
    expect(isFoodPlace(sushi)).toBe(true)
    expect(isFoodPlace(sight)).toBe(false)
  })

  it('搜名字', () => {
    const r = wishBrowseFilter(wishBrowsePlaces('kansai'), { keyword: '嵐山' })
    expect(r.some((p) => p.name.includes('嵐山渡月橋'))).toBe(true)
  })

  it('搜標籤：使用者會想到「雨天」「親子」這種字，不只是地名', () => {
    const r = wishBrowseFilter(wishBrowsePlaces('tokyo'), { keyword: '雨天室內' })
    expect(r.length).toBeGreaterThan(0)
    for (const p of r) expect((p.tags || []).some((t) => t.includes('雨天'))).toBe(true)
  })

  it('搜分類', () => {
    const r = wishBrowseFilter(wishBrowsePlaces('kansai'), { keyword: '文化古蹟' })
    expect(r.length).toBeGreaterThan(0)
    for (const p of r) expect(p.category).toBe('文化古蹟')
  })

  it('分類與關鍵字同時生效', () => {
    const places = wishBrowsePlaces('tokyo')
    const r = wishBrowseFilter(places, { kind: 'food', keyword: '拉麵' })
    for (const p of r) {
      expect(isFoodPlace(p)).toBe(true)
      expect(`${p.name}${p.category}${(p.tags || []).join('')}`).toContain('拉麵')
    }
  })

  it('搜不到就是空的，不要默默回傳全部', () => {
    expect(wishBrowseFilter(wishBrowsePlaces('tokyo'), { keyword: 'zzz不存在zzz' })).toEqual([])
  })

  it('空字串＝不過濾', () => {
    const places = wishBrowsePlaces('busan')
    expect(wishBrowseFilter(places, { keyword: '   ' }).length).toBe(places.length)
  })

  it('分組不重不漏，多的排前面', () => {
    const places = wishBrowsePlaces('tokyo')
    const groups = wishBrowseGroups(places)
    expect(groups.flatMap(([, items]) => items).length).toBe(places.length)
    expect(new Set(groups.map(([c]) => c)).size).toBe(groups.length)
    for (let i = 1; i < groups.length; i++) {
      expect(groups[i - 1][1].length).toBeGreaterThanOrEqual(groups[i][1].length)
    }
  })

  it('這份清單看得到自動生成排不到的地點——這正是它存在的理由', () => {
    // 實測：東京 82 個景點只用到 36 個、京阪神 59 個只用到 19 個，
    // 而勾選清單每城只有 5–9 項。瀏覽清單要能看到剩下的那些。
    const kansai = wishBrowsePlaces('kansai')
    for (const name of ['大阪城', '金閣寺', '二條城', '嵐山渡月橋']) {
      expect(kansai.some((p) => p.name.includes(name)), name).toBe(true)
    }
    const all = getPlacesByCity('kansai')
    expect(kansai.length).toBeGreaterThan(all.length * 0.5)
  })
})
