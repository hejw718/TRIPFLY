import { describe, expect, it } from 'vitest'
import { findKnownTransitSegment, KNOWN_TRANSIT_SEGMENTS } from '~/data/knownTransit'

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
