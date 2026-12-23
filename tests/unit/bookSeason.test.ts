import { describe, expect, it } from 'vitest'
import { decorSeasonFor, tripSeasonFor } from '~/utils/bookSeason'

describe('手冊／圖卡季節（看出發日月份，不看今天）', () => {
  it.each([
    ['2027-03-01', 'spring'],
    ['2027-05-31', 'spring'],
    ['2027-06-01', 'summer'],
    ['2027-08-31', 'summer'],
    ['2027-09-01', 'autumn'],
    ['2027-11-30', 'autumn'],
    ['2026-12-01', 'winter'],
    ['2026-12-28', 'winter'], // 聖誕節過完也還是冬天
    ['2027-01-15', 'winter'],
    ['2027-02-28', 'winter']
  ])('%s 出發：%s', (start, expected) => {
    expect(tripSeasonFor(start)).toBe(expected)
  })

  it('沒填出發日、格式不對：沒有季節', () => {
    expect(tripSeasonFor(undefined)).toBeNull()
    expect(tripSeasonFor('')).toBeNull()
    expect(tripSeasonFor('12/20')).toBeNull()
    expect(tripSeasonFor('2027-13-01')).toBeNull()
  })

  it('四季都有裝飾，冬天整季都是冬季款', () => {
    expect(decorSeasonFor('2026-12-24')).toBe('winter')
    expect(decorSeasonFor('2027-02-10')).toBe('winter')
    expect(decorSeasonFor('2027-04-10')).toBe('spring')
    expect(decorSeasonFor('2027-07-10')).toBe('summer')
    expect(decorSeasonFor('2027-10-10')).toBe('autumn')
    expect(decorSeasonFor(undefined)).toBeNull()
  })
})
