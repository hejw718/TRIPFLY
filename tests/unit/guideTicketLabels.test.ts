import { describe, expect, it } from 'vitest'
import { passCoversStop, stopTicketPillLabel } from '~/utils/ticketBinding'
import { matchStopAffiliateHint } from '~/utils/stopAffiliateHints'
import type { ItineraryPassItem } from '~/types/travel'

const vbp = {
  id: 'pass-busan-vbp',
  name: 'Visit Busan Pass 釜山通行證（48H）',
  provider: 'Klook',
  tag: '',
  useDays: 'Day 1',
  priceText: 'NT$ 1,780 起',
  reason: '',
  url: 'https://www.klook.com/'
} as ItineraryPassItem

describe('攻略票券標籤校正（2026-12-23）', () => {
  it('天空膠囊列車 Pass 不含、海岸列車有含', () => {
    expect(passCoversStop(vbp, { placeId: 'busan-blueline-mipo', name: '海雲台藍線公園（尾浦天空膠囊列車）' })).toBe(false)
    expect(passCoversStop(vbp, { placeId: 'busan-cheongsapo-beach-train', name: '青沙浦站・海雲台海岸列車' })).toBe(true)
    expect(passCoversStop(vbp, { name: 'ARTE MUSEUM 釜山' })).toBe(true)
  })

  it('午餐站備註提到膠囊列車，不掛票券提示也不標需購票', () => {
    const hint = matchStopAffiliateHint({
      text: '午餐吃豬肉湯飯，吃完去搭天空膠囊列車',
      stopName: '松亭三代豬肉湯飯',
      cityName: '釜山'
    })
    expect(hint).toBeNull()
    expect(stopTicketPillLabel(null, { name: '海雲台豬肉湯飯', category: '餐廳', note: '附近有纜車站' })).toBeNull()
  })

  it('膠囊站本身仍有票券提示', () => {
    const hint = matchStopAffiliateHint({ text: '尾浦天空膠囊列車', stopName: '尾浦天空膠囊列車', cityName: '釜山' })
    expect(hint?.label).toContain('天空膠囊')
  })
})
