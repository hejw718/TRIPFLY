import { describe, expect, it } from 'vitest'
import { parseSeasonStyle, SEASON_STYLE_OPTIONS } from '~/utils/seasonStyle'

describe('parseSeasonStyle', () => {
  it('沒選過預設繪本風', () => {
    expect(parseSeasonStyle(null)).toBe('cozy')
    expect(parseSeasonStyle(undefined)).toBe('cozy')
    expect(parseSeasonStyle('亂寫')).toBe('cozy')
  })

  it('選過的款式照用，選「不用」回 null', () => {
    expect(parseSeasonStyle('sticker')).toBe('sticker')
    expect(parseSeasonStyle('cozy')).toBe('cozy')
    expect(parseSeasonStyle('off')).toBeNull()
  })

  it('選項有兩款加「不用」', () => {
    expect(SEASON_STYLE_OPTIONS.map((o) => o.id)).toEqual(['cozy', 'sticker', null])
  })
})
