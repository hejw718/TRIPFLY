import { describe, expect, it } from 'vitest'
import { bookSeasonFor } from '~/utils/bookSeason'

describe('繪本手冊季節主題（看行程日期，不看今天）', () => {
  it.each([
    ['2026-12-20', 5, 'christmas'],
    ['2026-12-01', 1, 'christmas'],
    ['2026-12-25', 3, 'christmas'],
    ['2026-11-28', 5, 'christmas'], // 11/28–12/2，有幾天在 12 月
    ['2027-12-10', 4, 'christmas'] // 不綁年份
  ])('%s 出發 %i 天：聖誕版', (start, days, expected) => {
    expect(bookSeasonFor(start, days)).toBe(expected)
  })

  it.each([
    ['2026-12-26', 5], // 聖誕節過完才出發
    ['2026-11-20', 5], // 11/20–11/24
    ['2027-07-01', 3]
  ])('%s 出發 %i 天：一般版', (start, days) => {
    expect(bookSeasonFor(start, days)).toBeNull()
  })

  it('沒填出發日、格式不對：一般版', () => {
    expect(bookSeasonFor(undefined, 5)).toBeNull()
    expect(bookSeasonFor('', 5)).toBeNull()
    expect(bookSeasonFor('12/20', 5)).toBeNull()
  })
})
