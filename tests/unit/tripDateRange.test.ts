import { describe, expect, it } from 'vitest'
import { daysForRange, daysNightsLabel, returnDateFor } from '~/utils/tripDateRange'

describe('出發日＋回程日換天數', () => {
  it('1/7 出發 3 天 → 1/9 回程', () => {
    expect(returnDateFor('2027-01-07', 3)).toBe('2027-01-09')
    expect(returnDateFor('2027-01-07', 1)).toBe('2027-01-07')
  })
  it('跨月跨年', () => {
    expect(returnDateFor('2026-12-30', 4)).toBe('2027-01-02')
    expect(daysForRange('2026-12-30', '2027-01-02')).toBe(4)
  })
  it('幾號到幾號算天數（含頭尾）', () => {
    expect(daysForRange('2027-01-07', '2027-01-09')).toBe(3)
    expect(daysForRange('2027-01-07', '2027-01-07')).toBe(1)
  })
  it('回程早於出發、日期不對回 null；超過 14 天截在 14', () => {
    expect(daysForRange('2027-01-07', '2027-01-06')).toBeNull()
    expect(daysForRange('2027-01-07', '')).toBeNull()
    expect(daysForRange('2027-01-01', '2027-02-01')).toBe(14)
  })
  it('天數夜數文字', () => {
    expect(daysNightsLabel(3)).toBe('3 天 2 夜')
    expect(daysNightsLabel(1)).toBe('1 天 0 夜')
  })
})
