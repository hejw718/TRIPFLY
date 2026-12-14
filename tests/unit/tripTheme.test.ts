import { describe, expect, it } from 'vitest'
import { buildHandbookShareUrl, resolveHandbookTheme } from '../../utils/tripTheme'
import { decodePlannerSharePayload, encodePlannerSharePayload } from '../../utils/routeMath'
import { makeState } from './fixtures'

describe('resolveHandbookTheme', () => {
  it('網址 > 這台裝置 > 行程存的，無效值略過', () => {
    expect(resolveHandbookTheme({ query: 'journal', local: 'maproute', saved: 'picturebook' })).toBe('journal')
    expect(resolveHandbookTheme({ query: 'nope', local: 'maproute', saved: 'picturebook' })).toBe('maproute')
    expect(resolveHandbookTheme({ local: '', saved: 'picturebook' })).toBe('picturebook')
    expect(resolveHandbookTheme({})).toBeNull()
  })
})

describe('buildHandbookShareUrl', () => {
  const encode = () => 'TOKEN'
  it('雲端行程：風格跟行程存的一樣就給乾淨網址', () => {
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'journal', savedTheme: 'journal', encode })
    ).toBe('https://x/trip/a1')
    // 沒存過風格等同清爽時間表
    expect(buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'timetable', encode })).toBe(
      'https://x/trip/a1'
    )
  })
  it('雲端行程：選了不同風格才加 ?theme=', () => {
    expect(
      buildHandbookShareUrl('https://x', { tripId: 'a1', cloudUrl: 'https://x/trip/a1', theme: 'picturebook', savedTheme: 'journal', encode })
    ).toBe('https://x/trip/a1?theme=picturebook')
  })
  it('沒有雲端：用 ?data= 快照', () => {
    expect(buildHandbookShareUrl('https://x', { tripId: 'local 1', theme: 'journal', encode })).toBe('https://x/trip/local%201?data=TOKEN')
  })
})

describe('分享快照帶著手冊風格', () => {
  it('編碼再解碼保留 handbookTheme，沒選就沒有', () => {
    const withTheme = decodePlannerSharePayload(encodePlannerSharePayload(makeState({ handbookTheme: 'picturebook' })), 'x')
    expect(withTheme?.handbookTheme).toBe('picturebook')
    const without = decodePlannerSharePayload(encodePlannerSharePayload(makeState()), 'x')
    expect(without?.handbookTheme).toBeUndefined()
  })
})
