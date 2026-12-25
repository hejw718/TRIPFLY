import { describe, expect, it } from 'vitest'
import { buildHandbookShareUrl, parseTripTheme, resolveHandbookTheme } from '../../utils/tripTheme'
import { decodePlannerSharePayload, encodePlannerSharePayload } from '../../utils/routeMath'
import { makeState } from './fixtures'

describe('resolveHandbookTheme', () => {
  it('網址 > 這台裝置 > 行程存的，無效值略過', () => {
    expect(resolveHandbookTheme({ query: 'squishy', local: 'blueprint', saved: 'crayon' })).toBe('squishy')
    expect(resolveHandbookTheme({ query: 'nope', local: 'blueprint', saved: 'crayon' })).toBe('blueprint')
    expect(resolveHandbookTheme({ local: '', saved: 'crayon' })).toBe('crayon')
    expect(resolveHandbookTheme({})).toBeNull()
  })
})

describe('舊風格代號對應新四款', () => {
  it.each([
    ['timetable', 'bento'],
    ['maproute', 'blueprint'],
    ['picturebook', 'crayon'],
    ['journal', 'crayon']
  ])('%s → %s', (legacy, next) => {
    expect(parseTripTheme(legacy)).toBe(next)
    expect(resolveHandbookTheme({ saved: legacy })).toBe(next)
  })
  it('無效值、非字串回 null', () => {
    expect(parseTripTheme('nope')).toBeNull()
    expect(parseTripTheme(3)).toBeNull()
    expect(parseTripTheme(['crayon'])).toBe('crayon')
  })
})

describe('buildHandbookShareUrl', () => {
  const encode = () => 'TOKEN'
  it('雲端行程：風格跟行程存的一樣就給乾淨網址', () => {
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'crayon', savedTheme: 'crayon', encode })
    ).toBe('https://x/trip/a1')
    // 沒存過風格等同小物標本；存的是舊代號也照對應比
    expect(buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'bento', encode })).toBe(
      'https://x/trip/a1'
    )
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'crayon', savedTheme: 'picturebook', encode })
    ).toBe('https://x/trip/a1')
  })
  it('雲端行程：選了不同風格才加 ?theme=', () => {
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'blueprint', savedTheme: 'crayon', encode })
    ).toBe('https://x/trip/a1?theme=blueprint')
  })
  it('雲端行程：季節款式跟行程存的不同才加 ?season=，與 theme 正確串接', () => {
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'bento', season: null, encode })
    ).toBe('https://x/trip/a1?season=off')
    expect(
      buildHandbookShareUrl('https://x', {
        tripId: 'a1', cloudUrl: 'https://x/trip/a1?day=2', theme: 'blueprint', savedTheme: 'crayon',
        season: 'sticker', savedSeason: 'off', encode
      })
    ).toBe('https://x/trip/a1?day=2&theme=blueprint&season=sticker')
    // 跟行程存的一樣（含沒存過＝繪本風）就不加
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'bento', season: 'cozy', encode })
    ).toBe('https://x/trip/a1')
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'bento', season: null, savedSeason: 'off', encode })
    ).toBe('https://x/trip/a1')
  })
  it('沒有雲端：用 ?data= 快照', () => {
    expect(buildHandbookShareUrl('https://x', { tripId: 'local 1', theme: 'crayon', encode })).toBe('https://x/trip/local%201?data=TOKEN')
  })
})

describe('分享快照帶著手冊風格', () => {
  it('編碼再解碼保留 handbookTheme，沒選就沒有', () => {
    const withTheme = decodePlannerSharePayload(encodePlannerSharePayload(makeState({ handbookTheme: 'squishy' })), 'x')
    expect(withTheme?.handbookTheme).toBe('squishy')
    const without = decodePlannerSharePayload(encodePlannerSharePayload(makeState()), 'x')
    expect(without?.handbookTheme).toBeUndefined()
    // 季節款式（含明確不用）一起帶；舊快照沒有 ss 安靜落回未設定
    const off = decodePlannerSharePayload(encodePlannerSharePayload(makeState({ handbookSeasonStyle: 'off' })), 'x')
    expect(off?.handbookSeasonStyle).toBe('off')
    expect(without?.handbookSeasonStyle).toBeUndefined()
  })
  // 喜好從 2026-12-25 起在 STEP 1 改得到，分享快照要帶著，
  // 不然對方打開再按「換一組」會用不同的條件重排。
  it('編碼再解碼保留 interestIds，舊快照沒有 ii 安靜落回未設定', () => {
    const withIds = decodePlannerSharePayload(
      encodePlannerSharePayload(makeState({ interestIds: ['sakura', 'onsen'] })),
      'x'
    )
    expect(withIds?.interestIds).toEqual(['sakura', 'onsen'])
    const without = decodePlannerSharePayload(encodePlannerSharePayload(makeState()), 'x')
    expect(without?.interestIds).toBeUndefined()
  })
})
