import { describe, expect, it } from 'vitest'
import { funnelMirror } from '~/utils/analyticsEvents'

describe('GA 漏斗事件鏡射', () => {
  it('分潤點擊帶平台與位置', () => {
    expect(funnelMirror('click_affiliate', { provider: 'Klook', source_page: 'planner_step4:tokyo', offer_id: 'x' }))
      .toEqual(['affiliate_click', { platform: 'Klook', placement: 'planner_step4:tokyo', offer_id: 'x' }])
  })
  it('生成帶城市天數，換一組標 regenerate', () => {
    expect(funnelMirror('quick_generate_trip', { city: 'busan', days: 5, mode: 'auto_sheet' })?.[0]).toBe('trip_generate')
    expect(funnelMirror('auto_generate_variant', { city: 'busan', days: 5 })?.[1].mode).toBe('regenerate')
  })
  it('分享/匯出/複製攻略/匯入都有漏斗名', () => {
    expect(funnelMirror('click_share_link', {})?.[0]).toBe('trip_share')
    expect(funnelMirror('export_png', {})?.[1].format).toBe('png')
    expect(funnelMirror('copy_itinerary', {})?.[0]).toBe('guide_copy')
    expect(funnelMirror('paste_check_apply', { days: 4 })?.[0]).toBe('import_success')
  })
  it('沒對照的事件不鏡射', () => {
    expect(funnelMirror('trip_create_start', {})).toBeNull()
  })
})
