import { describe, expect, it } from 'vitest'
import { activeCoupons, couponHref, matchCouponForStop } from '../../data/koreaCoupons'
import { JAPAN_COUPONS } from '../../data/japanCoupons'

const before = new Date('2026-12-18T12:00:00')
const after = new Date('2027-01-12T12:00:00')

describe('Alpen Group 免稅優惠券', () => {
  it('關鍵字命中：Alpen / SPORTS DEPO / GOLF5 / 日文名', () => {
    expect(matchCouponForStop('Alpen TOKYO 新宿', before)?.id).toBe('alpen-group-tax-free-coupon')
    expect(matchCouponForStop('SPORTS DEPO 梅田店', before)?.id).toBe('alpen-group-tax-free-coupon')
    expect(matchCouponForStop('GOLF5', before)?.id).toBe('alpen-group-tax-free-coupon')
    expect(matchCouponForStop('アルペンアウトドアーズ', before)?.id).toBe('alpen-group-tax-free-coupon')
  })

  it('2027/1/11 後過期自動隱藏', () => {
    expect(activeCoupons(before).some((c) => c.id === 'alpen-group-tax-free-coupon')).toBe(true)
    expect(activeCoupons(after).some((c) => c.id === 'alpen-group-tax-free-coupon')).toBe(false)
    expect(matchCouponForStop('Alpen TOKYO', after)).toBeNull()
  })

  it('連結直連券面圖（不經 KKday 舊版 5% 頁）', () => {
    const coupon = JAPAN_COUPONS[0]
    expect(coupon.url).toBe('/coupons/alpen-group-2027-01-11.png')
    expect(couponHref(coupon)).toBe('/coupons/alpen-group-2027-01-11.png')
    expect(coupon.expiresAt).toBe('2027-01-11')
    expect(coupon.cities).toContain('tokyo')
    expect(coupon.cities).toContain('osaka-kyoto')
  })
})
