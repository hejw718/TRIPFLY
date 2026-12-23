import { describe, expect, it } from 'vitest'
import { findKnownTransitSegment, KNOWN_TRANSIT_SEGMENTS } from '~/data/knownTransit'
import { getPlaceById } from '~/data/places'
import { estimateTravelMinutes } from '~/utils/routeMath'

// 查表改用索引加速自動生成：結果要跟以前逐筆 find 一模一樣（雙向、同一對取第一筆）
describe('常見路段查表索引', () => {
  const linear = (a: string, b: string) =>
    KNOWN_TRANSIT_SEGMENTS.find((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a))
  it('每一段正反方向都查得到、跟逐筆搜尋同一筆', () => {
    for (const e of KNOWN_TRANSIT_SEGMENTS) {
      expect(findKnownTransitSegment(e.a, e.b)).toBe(linear(e.a, e.b))
      expect(findKnownTransitSegment(e.b, e.a)).toBe(linear(e.b, e.a))
    }
  })
  it('沒有的路段回 undefined', () => {
    expect(findKnownTransitSegment('busan-seomyeon', 'tokyo-asakusa-xx')).toBeUndefined()
  })
})

// 近郊日回程（2026-12-23 回報）：姬路站前午餐 → 難波晚餐，時間有查到表、標題卻只寫「大眾運輸」
describe('近郊路段線路名', () => {
  const p = (id: string) => getPlaceById(id)!
  it.each([
    ['kansai-himeji-yamayoshi', 'kansai-chibo', '姬路'],
    ['kansai-chibo', 'kansai-himeji-yamayoshi', '姬路'],
    ['kansai-arima-sojiro', 'kansai-chibo', '有馬溫泉'],
    ['tokyo-fuji-houtou-fudou', 'tokyo-ueno', '河口湖'],
  ])('%s ↔ %s 寫出線路名、不寫方向', (from, to, keyword) => {
    const est = estimateTravelMinutes(p(from), p(to))
    expect(est.modeLabel).toContain(keyword)
    expect(est.modeLabel).toContain('⇄')
    expect(est.isVerified).toBe(true)
  })
  it('沒設範圍的一般路段照舊：離端點超過 0.6km 不借線路名', () => {
    const e = KNOWN_TRANSIT_SEGMENTS.find((x) => x.a === 'tokyo-ueno' && x.b === 'tokyo-asakusa')!
    expect(e.nameRadiusKm).toBeUndefined()
  })
})

// 2026-12-23 回報：選大眾運輸卻看到「社區小巴 / 計程車」，等於沒講要搭什麼；
// Excel 匯出看到「計程車」三個字還會把整段標成計程車。計程車是另一種交通方式，不寫進大眾運輸線路名
describe('大眾運輸線路名不混計程車', () => {
  it('常見路段表的大眾運輸線路名都不含計程車', () => {
    const bad = KNOWN_TRANSIT_SEGMENTS.filter((e) => e.transitLine.includes('計程車')).map((e) => `${e.a}→${e.b}`)
    expect(bad).toEqual([])
  })
  it('甘川洞 → 南浦洞（大眾運輸）講出實際搭法', () => {
    const est = estimateTravelMinutes(getPlaceById('busan-gamcheon')!, getPlaceById('busan-nampo')!)
    expect(est.modeLabel).not.toContain('計程車')
    expect(est.modeLabel).toContain('社區小巴')
  })
})
