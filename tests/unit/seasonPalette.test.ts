import { describe, expect, it } from 'vitest'
import { seasonCssVars, seasonPalette } from '~/utils/seasonPalette'
import type { BookSeason } from '~/utils/bookSeason'
import type { SeasonCardStyle } from '~/utils/seasonStyle'

function luminance(hex: string): number {
  const n = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255)
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}
function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

const SEASONS: BookSeason[] = ['spring', 'summer', 'autumn', 'winter']
const STYLES: SeasonCardStyle[] = ['cozy', 'sticker']

describe('季節配色對比（文字至少 4.5:1）', () => {
  for (const season of SEASONS) {
    for (const style of STYLES) {
      it(`${season} ${style}`, () => {
        const p = seasonPalette(season, style)
        // 文字放在白卡、紙張底色、小標籤底色上
        for (const bg of ['#FFFFFF', p.bg1, p.bg2, p.soft]) {
          for (const fg of [p.ink, p.accent, p.accent2, p.muted, p.seg]) {
            expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
          }
        }
        // 天數膠囊：白字放在 accent 上
        expect(contrast('#FFFFFF', p.accent)).toBeGreaterThanOrEqual(4.5)
      })
    }
  }
})

describe('seasonCssVars', () => {
  it('輸出 --sc-* 變數', () => {
    const vars = seasonCssVars('spring', 'cozy')
    expect(vars['--sc-accent']).toBe(seasonPalette('spring', 'cozy').accent)
    expect(Object.keys(vars).every((k) => k.startsWith('--sc-'))).toBe(true)
  })
})
