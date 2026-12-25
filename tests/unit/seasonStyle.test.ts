import { describe, expect, it } from 'vitest'
import { parseSeasonStyle, resolveSeasonStyle, SEASON_STYLE_OPTIONS } from '~/utils/seasonStyle'

describe('parseSeasonStyle', () => {
  it('有效值照回，沒選過或亂寫回 undefined（跟明確關掉分開）', () => {
    expect(parseSeasonStyle('cozy')).toBe('cozy')
    expect(parseSeasonStyle('sticker')).toBe('sticker')
    expect(parseSeasonStyle('off')).toBe('off')
    expect(parseSeasonStyle(null)).toBeUndefined()
    expect(parseSeasonStyle(undefined)).toBeUndefined()
    expect(parseSeasonStyle('亂寫')).toBeUndefined()
    expect(parseSeasonStyle(['sticker'])).toBe('sticker')
  })

  it('選項有兩款加「不用」', () => {
    expect(SEASON_STYLE_OPTIONS.map((o) => o.id)).toEqual(['cozy', 'sticker', null])
  })
})

describe('resolveSeasonStyle：網址 > 這台裝置 > 行程存的 > 預設繪本風', () => {
  it('三層優先序', () => {
    expect(resolveSeasonStyle({ query: 'sticker', local: 'cozy', saved: 'off' })).toBe('sticker')
    expect(resolveSeasonStyle({ local: 'sticker', saved: 'cozy' })).toBe('sticker')
    expect(resolveSeasonStyle({ saved: 'sticker' })).toBe('sticker')
    expect(resolveSeasonStyle({})).toBe('cozy')
    expect(resolveSeasonStyle({ query: '亂寫', saved: 'sticker' })).toBe('sticker')
  })

  it('明確選「不用」解析成 null，不落回預設（旅伴打開不能變回繪本風）', () => {
    expect(resolveSeasonStyle({ query: 'off', local: 'cozy', saved: 'cozy' })).toBeNull()
    expect(resolveSeasonStyle({ local: 'off', saved: 'cozy' })).toBeNull()
    expect(resolveSeasonStyle({ saved: 'off' })).toBeNull()
  })
})
