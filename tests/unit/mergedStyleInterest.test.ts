import { describe, expect, it } from 'vitest'
import {
  getAvailableInterestTags,
  interestTagsWithoutStyleDuplicates,
  isMergedStyleChecked,
  toggleMergedStyle,
} from '~/data/interestTags'

describe('風格與想玩的類型合併顯示', () => {
  it('重複的三個類型不顯示，其他照常', () => {
    const ids = interestTagsWithoutStyleDuplicates(getAvailableInterestTags(3, 'okinawa')).map((t) => t.id)
    expect(ids).not.toContain('local-food')
    expect(ids).not.toContain('shopping')
    expect(ids).toContain('aquarium-island')
  })

  it('只勾了類型（建立問答預設）也算風格勾著', () => {
    expect(isMergedStyleChecked('food', [], ['local-food'])).toBe(true)
    expect(isMergedStyleChecked('culture', [], ['temple-heritage'])).toBe(true)
    expect(isMergedStyleChecked('slow', [], ['local-food'])).toBe(false)
  })

  it('取消時風格和對應類型一起拿掉，其他類型不動', () => {
    const r = toggleMergedStyle('food', [], ['local-food', 'aquarium-island'], ['local-food', 'aquarium-island'])
    expect(r).toEqual({ styleIds: [], interestIds: ['aquarium-island'] })
  })

  it('勾的時候一起勾，但這個城市沒有的類型不補', () => {
    expect(toggleMergedStyle('food', [], [], ['local-food'])).toEqual({ styleIds: ['food'], interestIds: ['local-food'] })
    expect(toggleMergedStyle('culture', [], [], ['local-food'])).toEqual({ styleIds: ['culture'], interestIds: [] })
  })

  it('沒有對應類型的風格只動風格', () => {
    expect(toggleMergedStyle('slow', ['food'], ['local-food'], ['local-food'])).toEqual({ styleIds: ['food', 'slow'], interestIds: ['local-food'] })
  })
})
