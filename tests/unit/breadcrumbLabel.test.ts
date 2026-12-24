import { describe, expect, it } from 'vitest'
import { breadcrumbDestinationLabel } from '~/utils/breadcrumbLabel'

describe('breadcrumbDestinationLabel：公開頁麵包屑短名', () => {
  it('去掉國家前綴與括號城市清單', () => {
    expect(breadcrumbDestinationLabel('日本北九州（熊本・長崎・佐世保・福岡）')).toBe('北九州')
    expect(breadcrumbDestinationLabel('韓國首爾（明洞・弘大）')).toBe('首爾')
  })

  it('一般城市與複合目的地保留主名', () => {
    expect(breadcrumbDestinationLabel('釜山')).toBe('釜山')
    expect(breadcrumbDestinationLabel('大阪・京都（京阪神）')).toBe('大阪・京都')
    expect(breadcrumbDestinationLabel('首爾＋釜山')).toBe('首爾＋釜山')
  })

  it('只寫國家或地名本身含國家字樣時不誤切', () => {
    expect(breadcrumbDestinationLabel('日本')).toBe('日本')
    expect(breadcrumbDestinationLabel('日本橋')).toBe('日本橋')
  })

  it('空白與空值安全處理', () => {
    expect(breadcrumbDestinationLabel('  日本 東京 （淺草） ')).toBe('東京')
    expect(breadcrumbDestinationLabel('')).toBe('')
    expect(breadcrumbDestinationLabel(null)).toBe('')
    expect(breadcrumbDestinationLabel(undefined)).toBe('')
  })
})
