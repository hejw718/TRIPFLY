import { describe, expect, it } from 'vitest'
import { fxFromInput, fxInputValue, fxLabel, fxPerTwd } from '~/utils/fxDisplay'

describe('匯率顯示方向', () => {
  it('韓幣寫成 1 台幣 = 40 韓幣', () => {
    expect(fxPerTwd(0.025)).toBe(true)
    expect(fxInputValue(0.025)).toBe('40')
    expect(fxLabel(0.025, '韓幣')).toBe('1 台幣 = 40 韓幣')
    expect(fxLabel(0.0235, '韓幣')).toBe('1 台幣 = 42.55 韓幣')
  })

  it('日幣照舊寫 1 日幣 = 0.21 台幣', () => {
    expect(fxPerTwd(0.21)).toBe(false)
    expect(fxInputValue(0.21)).toBe('0.21')
    expect(fxLabel(0.21, '日幣')).toBe('1 日幣 = 0.21 台幣')
    expect(fxLabel(34, '歐元')).toBe('1 歐元 = 34 台幣')
  })

  it('輸入換回 rateToTwd', () => {
    expect(fxFromInput('40', true)).toBe(0.025)
    expect(fxFromInput('0.21', false)).toBe(0.21)
    expect(fxFromInput('0', true)).toBeNull()
    expect(fxFromInput('abc', false)).toBeNull()
  })
})
