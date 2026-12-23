import { describe, expect, it } from 'vitest'
import { parseSeasonStyle, SEASON_STYLE_OPTIONS } from '~/utils/seasonStyle'

describe('parseSeasonStyle', () => {
  it('沒選過：手冊預設繪本風、圖卡預設不用（照常駐風格）', () => {
    expect(parseSeasonStyle(null, 'handbook')).toBe('cozy')
    expect(parseSeasonStyle(undefined, 'handbook')).toBe('cozy')
    expect(parseSeasonStyle('亂寫', 'handbook')).toBe('cozy')
    expect(parseSeasonStyle(null, 'card')).toBeNull()
    expect(parseSeasonStyle('亂寫', 'card')).toBeNull()
  })

  it('選過的款式照用，選「不用」回 null', () => {
    for (const scope of ['handbook', 'card'] as const) {
      expect(parseSeasonStyle('sticker', scope)).toBe('sticker')
      expect(parseSeasonStyle('cozy', scope)).toBe('cozy')
      expect(parseSeasonStyle('off', scope)).toBeNull()
    }
  })

  it('選項有兩款加「不用」', () => {
    expect(SEASON_STYLE_OPTIONS.map((o) => o.id)).toEqual(['cozy', 'sticker', null])
  })
})
