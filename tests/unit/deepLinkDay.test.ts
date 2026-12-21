import { describe, expect, it } from 'vitest'
import { parseDayQuery, withDayQuery } from '~/utils/deepLinkDay'

describe('parseDayQuery：深連結 ?day=N', () => {
  const days = [1, 2, 3]
  it('合法天數', () => {
    expect(parseDayQuery('2', days)).toBe(2)
    expect(parseDayQuery(['3'], days)).toBe(3)
    expect(parseDayQuery(1, days)).toBe(1)
  })
  it('超出範圍或格式錯誤回 null，頁面照常開', () => {
    expect(parseDayQuery('99', days)).toBeNull()
    expect(parseDayQuery('0', days)).toBeNull()
    expect(parseDayQuery('abc', days)).toBeNull()
    expect(parseDayQuery('2.5', days)).toBeNull()
    expect(parseDayQuery('-1', days)).toBeNull()
    expect(parseDayQuery('', days)).toBeNull()
    expect(parseDayQuery(undefined, days)).toBeNull()
    expect(parseDayQuery(null, days)).toBeNull()
  })
})

describe('withDayQuery：寫回 day 時保留 UTM', () => {
  it('utm 參數不被吃掉', () => {
    const q = withDayQuery(
      { utm_source: 'threads', utm_medium: 'social', utm_campaign: 'busan-pass' },
      2
    )
    expect(q).toEqual({
      utm_source: 'threads',
      utm_medium: 'social',
      utm_campaign: 'busan-pass',
      day: '2'
    })
  })
  it('舊 day 被新天數取代', () => {
    expect(withDayQuery({ day: '1', utm_source: 'ig' }, 3)).toEqual({
      day: '3',
      utm_source: 'ig'
    })
  })
})
