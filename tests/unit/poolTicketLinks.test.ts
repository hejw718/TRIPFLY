import { describe, expect, it } from 'vitest'
import { allPoolPlaces } from '~/utils/poolBrowse'
import { isPaidAttractionStop } from '~/utils/ticketBinding'
import { directTicketLinksFor, isDirectAffiliateProductUrl } from '~/config/affiliates'

const ALL = allPoolPlaces()
const paid = ALL.filter((p) =>
  isPaidAttractionStop({
    placeId: p.id,
    name: p.name,
    category: p.category,
    tags: p.tags,
    estimatedCostTwd: p.estimatedCostTwd,
  }),
)
const linksFor = (p: (typeof ALL)[number]) =>
  directTicketLinksFor(p.name, `pool_${p.poolSlug}`, p.affiliate ? { provider: p.affiliate.provider, url: p.affiliate.url } : null)

describe('清單卡的購票連結', () => {
  it('需購票的地點有一批，但連結只給查過直達商品頁的', () => {
    expect(paid.length).toBeGreaterThan(50)
    const withLinks = paid.filter((p) => linksFor(p).length)
    expect(withLinks.length).toBeGreaterThan(0)
    // 沒有直達商品就不給連結，不用搜尋頁充數
    expect(withLinks.length).toBeLessThan(paid.length)
  })
  it('給出來的每一條都是直達商品頁，不是搜尋頁', () => {
    for (const p of paid) {
      for (const link of linksFor(p)) {
        expect(link.url).toMatch(/^https:\/\//)
        expect(link.url).not.toMatch(/[?&](q|query|keyword|search)=/)
      }
    }
  })
  it('餐廳與免費景點不會被標成需購票', () => {
    const ramen = ALL.find((p) => p.category === '知名餐廳')
    if (ramen) {
      expect(isPaidAttractionStop({ placeId: ramen.id, name: ramen.name, category: ramen.category, tags: ramen.tags })).toBe(false)
    }
  })
  it('同一個地點不會同時給同一家的兩條連結', () => {
    for (const p of paid) {
      const providers = linksFor(p).map((l) => l.provider)
      expect(new Set(providers).size).toBe(providers.length)
    }
  })
  it('資料填了非直達商品頁的網址時，不會因此多出連結', () => {
    const withAff = ALL.filter((p) => p.affiliate?.url && !isDirectAffiliateProductUrl(p.affiliate.url))
    expect(withAff.length).toBeGreaterThan(0)
    for (const p of withAff) {
      // 傳與不傳資料自帶的網址，結果要一模一樣（真正的連結只能來自查證過的商品表）
      const withOwn = directTicketLinksFor(p.name, 'x', { provider: p.affiliate!.provider, url: p.affiliate!.url })
      const withoutOwn = directTicketLinksFor(p.name, 'x', null)
      expect(withOwn).toEqual(withoutOwn)
    }
  })
  it('熱門名店線上訂位覆蓋多城市，且每條都是繁中直達商品頁', () => {
    const restaurants = ALL.filter((p) => p.category === '知名餐廳')
    const bookable = restaurants.filter((p) => directTicketLinksFor(p.name, `pool_dining_${p.poolSlug}`).length > 0)
    expect(bookable.length).toBeGreaterThanOrEqual(15)
    for (const p of bookable) {
      for (const link of directTicketLinksFor(p.name, `pool_dining_${p.poolSlug}`)) {
        expect(link.url).toMatch(/^https:\/\/www\.(klook|kkday)\.com\/(zh-TW\/activity|zh-tw\/product)\/\d+/)
        expect(link.url).not.toContain('s.klook.com')
      }
    }
  })
})
