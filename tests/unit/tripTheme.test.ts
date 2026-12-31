import { describe, expect, it } from 'vitest'
import { buildHandbookShareUrl, parseTripTheme, resolveHandbookTheme } from '../../utils/tripTheme'
import { decodePlannerSharePayload, encodePlannerSharePayload } from '../../utils/routeMath'
import { makeState } from './fixtures'

describe('resolveHandbookTheme', () => {
  it('網址 > 這台裝置 > 行程存的，無效值略過', () => {
    expect(resolveHandbookTheme({ query: 'cinema', local: 'papercut', saved: 'boarding-pass' })).toBe('cinema')
    expect(resolveHandbookTheme({ query: 'nope', local: 'papercut', saved: 'boarding-pass' })).toBe('papercut')
    expect(resolveHandbookTheme({ local: '', saved: 'boarding-pass' })).toBe('boarding-pass')
    expect(resolveHandbookTheme({})).toBeNull()
  })
})

describe('舊風格代號向下相容對應 5 款主打風格', () => {
  it.each([
    ['bento', 'kawaii-craft'],
    ['squishy', 'kawaii-craft'],
    ['crayon', 'kawaii-craft'],
    ['sticker-journal', 'kawaii-craft'],
    ['korean-diary', 'kawaii-craft'],
    ['washi', 'editorial-line'],
    ['blueprint', 'boarding-pass'],
    ['timetable', 'kawaii-craft'],
    ['maproute', 'boarding-pass'],
    ['picturebook', 'kawaii-craft'],
    ['journal', 'editorial-line']
  ])('%s → %s', (legacy, next) => {
    expect(parseTripTheme(legacy)).toBe(next)
    expect(resolveHandbookTheme({ saved: legacy })).toBe(next)
  })
  it('5 款主打風格可正常解析', () => {
    for (const id of ['editorial-line', 'kawaii-craft', 'papercut', 'boarding-pass', 'cinema'] as const) {
      expect(parseTripTheme(id)).toBe(id)
      expect(resolveHandbookTheme({ query: id })).toBe(id)
    }
  })
  it('無效值、非字串回 null', () => {
    expect(parseTripTheme('nope')).toBeNull()
    expect(parseTripTheme(3)).toBeNull()
    expect(parseTripTheme(['cinema'])).toBe('cinema')
  })
})

describe('buildHandbookShareUrl', () => {
  const encode = () => 'TOKEN'
  it('雲端行程：風格跟行程存的一樣就給乾淨網址', () => {
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'papercut', savedTheme: 'papercut', encode })
    ).toBe('https://x/trip/a1')
    // 沒存過風格等同預設 Q版文創；存的是舊代號也照對應比
    expect(buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'kawaii-craft', encode })).toBe(
      'https://x/trip/a1'
    )
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'kawaii-craft', savedTheme: 'bento', encode })
    ).toBe('https://x/trip/a1')
  })
  it('雲端行程：選了不同風格才加 ?theme=', () => {
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'cinema', savedTheme: 'papercut', encode })
    ).toBe('https://x/trip/a1?theme=cinema')
  })
  it('雲端行程：季節款式跟行程存的不同才加 ?season=，與 theme 正確串接', () => {
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'kawaii-craft', season: null, savedSeason: 'cozy', encode })
    ).toBe('https://x/trip/a1?season=off')
    expect(
      buildHandbookShareUrl('https://x', {
        tripId: 'a1', cloudUrl: 'https://x/trip/a1?day=2', theme: 'boarding-pass', savedTheme: 'papercut',
        season: 'sticker', savedSeason: 'off', encode
      })
    ).toBe('https://x/trip/a1?day=2&theme=boarding-pass&season=sticker')
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'kawaii-craft', season: 'cozy', savedSeason: 'cozy', encode })
    ).toBe('https://x/trip/a1')
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'kawaii-craft', season: null, savedSeason: 'off', encode })
    ).toBe('https://x/trip/a1')
  })
  it('沒有雲端：用 ?data= 快照', () => {
    expect(buildHandbookShareUrl('https://x', { tripId: 'local 1', theme: 'cinema', encode })).toBe('https://x/trip/local%201?data=TOKEN')
  })
})

describe('分享快照帶著手冊風格', () => {
  it('編碼再解碼保留 handbookTheme，沒選就沒有', () => {
    const withTheme = decodePlannerSharePayload(encodePlannerSharePayload(makeState({ handbookTheme: 'cinema' })), 'x')
    expect(withTheme?.handbookTheme).toBe('cinema')
    const without = decodePlannerSharePayload(encodePlannerSharePayload(makeState()), 'x')
    expect(without?.handbookTheme).toBeUndefined()
    const off = decodePlannerSharePayload(encodePlannerSharePayload(makeState({ handbookSeasonStyle: 'off' })), 'x')
    expect(off?.handbookSeasonStyle).toBe('off')
    expect(without?.handbookSeasonStyle).toBeUndefined()
  })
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
