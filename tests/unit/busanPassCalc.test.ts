import { describe, expect, it } from 'vitest'
import { busanPassCalcPlaces, calcBusanPass } from '~/utils/busanPassCalc'

describe('釜山 Pass 試算', () => {
  it('可勾清單不含天空膠囊列車（Pass 只含海岸列車）', () => {
    const ids = busanPassCalcPlaces().map((place) => place.id)
    expect(ids).not.toContain('busan-blueline-mipo')
    expect(ids).toContain('busan-cheongsapo-beach-train')
    expect(ids.length).toBeGreaterThanOrEqual(10)
  })

  it('只勾一個便宜景點：誠實說不用買', () => {
    const result = calcBusanPass(['busan-cheongsapo-beach-train'], '48h')
    expect(result.best).toBeNull()
    expect(result.rows.every((row) => row.savingsTwd <= 0)).toBe(true)
  })

  it('48 小時玩三個大點：48H 或 BIG5 省錢，24H 不出現', () => {
    const result = calcBusanPass(
      ['busan-lotte-world', 'busan-x-the-sky', 'busan-cheongsapo-beach-train', 'busan-songdo-cable'],
      '48h',
    )
    expect(result.rows.map((row) => row.variant.id)).not.toContain('24h')
    expect(result.best).not.toBeNull()
    expect(result.best!.savingsTwd).toBeGreaterThan(0)
  })

  it('不趕節奏只剩 BIG5，且最多涵蓋 A2＋B3', () => {
    const all = busanPassCalcPlaces().map((place) => place.id)
    const result = calcBusanPass(all, 'slow')
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0].variant.id).toBe('big5')
    expect(result.rows[0].coveredCount).toBeLessThanOrEqual(5)
    // 沒涵蓋到的要單買，總價不會只剩 BIG5 售價
    expect(result.rows[0].totalTwd).toBeGreaterThan(result.rows[0].variant.priceTwd)
  })

  it('24 小時衝很多點：24H 最划算', () => {
    const result = calcBusanPass(
      ['busan-lotte-world', 'busan-skyline-luge', 'busan-x-the-sky', 'busan-arte-museum', 'busan-songdo-cable', 'busan-cheongsapo-beach-train'],
      '24h',
    )
    expect(result.best?.variant.id).toBe('24h')
  })

  it('BIG5 超過 A2 或 B3 上限時，回報超額站數與另行單買金額', () => {
    const result = calcBusanPass(
      ['busan-lotte-world', 'busan-x-the-sky', 'busan-club-d-oasis', 'busan-songdo-cable'],
      'slow',
    )
    const big5 = result.rows[0]
    expect(big5.variant.id).toBe('big5')
    expect(big5.excessA).toBe(1)
    expect(big5.excessB).toBe(0)
    expect(big5.extraCount).toBe(1)
    expect(big5.extraCostTwd).toBeGreaterThan(0)
    expect(big5.totalTwd).toBe(big5.variant.priceTwd + big5.extraCostTwd)
  })
})
