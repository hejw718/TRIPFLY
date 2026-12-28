import { describe, expect, it } from 'vitest'
import { isKeyboardViewport } from '~/composables/useVisualViewport'

describe('isKeyboardViewport', () => {
  it('網址列收合的小幅度高度變化不視為鍵盤開啟', () => {
    // iPhone innerHeight 844，網址列展開時 visualViewport 約 715~760（> 78% = 658）
    expect(isKeyboardViewport(844, 844)).toBe(false)
    expect(isKeyboardViewport(760, 844)).toBe(false)
    expect(isKeyboardViewport(700, 844)).toBe(false)
  })

  it('鍵盤彈出使可視高度低於 78% 時正確判定為鍵盤開啟', () => {
    // iPhone 鍵盤約佔 300~340px，剩餘 500~540px（< 658）
    expect(isKeyboardViewport(540, 844)).toBe(true)
    expect(isKeyboardViewport(480, 844)).toBe(true)
  })

  it('無效數值一律回傳 false', () => {
    expect(isKeyboardViewport(0, 844)).toBe(false)
    expect(isKeyboardViewport(500, 0)).toBe(false)
  })
})
