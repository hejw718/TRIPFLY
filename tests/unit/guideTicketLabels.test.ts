import { describe, expect, it } from 'vitest'
import { dedupeCoveredStops, getStopTicketStatus, passCoversStop } from '~/utils/ticketBinding'
import { dayBudgetBreakdown } from '~/utils/dayBudget'
import { getItineraryBySlug } from '~/data/itineraries'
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
    expect(
      getStopTicketStatus({ name: '海雲台豬肉湯飯', category: '餐廳', note: '附近有纜車站' }).label,
    ).toBeNull()
  })

  it('Pass 涵蓋站都要顯示需購票＋適用膠囊，名稱關鍵字猜不到也不能漏', () => {
    // 2026-12-31 滑車站卡沒膠囊：涵蓋名單有它，但需購票關鍵字沒有斜坡滑車
    const stops = [
      { placeId: 'busan-skyline-luge', name: 'Skyline Luge 斜坡滑車（機張）', category: '景點', tags: ['親子', 'Visit Busan Pass'] },
      { placeId: 'busan-arte-museum', name: 'ARTE MUSEUM 釜山（沉浸式光影展）', category: '景點', tags: ['Visit Busan Pass'] },
      { placeId: 'busan-running-man', name: 'Running Man 體驗館（西面三井塔）', category: '文化體驗', tags: ['Visit Busan Pass'] },
      { placeId: 'busan-samjeong-laser-arena', name: '雷射槍對戰 Laser Arena（西面三井塔店）', category: '文化體驗', tags: ['Visit Busan Pass'] },
      { placeId: 'busan-x-the-sky', name: 'BUSAN X the SKY 觀景台', category: '景點', tags: ['Visit Busan Pass'] },
    ]
    for (const stop of stops) {
      const status = getStopTicketStatus(stop, [vbp], [])
      expect(status.label, stop.name).toBe('需購票')
      expect(status.hint, stop.name).toBe('適用：Visit Busan Pass')
    }
  })

  it('膠囊站本身仍有票券提示', () => {
    const hint = matchStopAffiliateHint({ text: '尾浦天空膠囊列車', stopName: '尾浦天空膠囊列車', cityName: '釜山' })
    expect(hint?.label).toContain('天空膠囊')
  })
})

describe('攻略殘留三處（2026-12-23）', () => {
  it('海岸列車站導購標海岸列車，不誤標天空膠囊', () => {
    const hint = matchStopAffiliateHint({ text: '青沙浦海岸列車', stopName: '青沙浦站・海雲台海岸列車', cityName: '釜山' })
    expect(hint?.label).toBe('海岸列車票券')
    expect(hint?.searchKeyword).toContain('海岸列車')
  })

  it('換票站＋入場站同一景點去重，計數與明細一致', () => {
    const stops = [
      { placeId: 'custom-lotte-ticket', name: '樂天世界換票' },
      { placeId: 'busan-lotte-world', name: '樂天世界' },
      { placeId: 'busan-arte-museum', name: 'ARTE MUSEUM 釜山' },
      { placeId: 'custom-arte', name: 'ARTE MUSEUM 入場' },
    ]
    expect(dedupeCoveredStops(stops)).toHaveLength(2)
  })

  it('京阪神 5 天 USJ 08:30 入園全日、預算明細有午餐無早餐', () => {
    const kansai = getItineraryBySlug('kansai-5-days-classic')!
    const day3 = kansai.days[2]
    const usj = day3.stops[0]
    expect(usj.startTime).toBe('08:30')
    expect(usj.stayMinutes).toBeGreaterThanOrEqual(600)
    const items = dayBudgetBreakdown(
      [{ name: '日本環球影城（USJ）', category: '景點', tags: ['主題樂園', '全日行程'], startTime: usj.startTime, note: usj.note, estimatedCostTwd: 2600 }],
      day3.estimatedFoodTicketTwd!,
    )
    expect(items.map((i) => i.label)).toContain('午餐')
    expect(items.map((i) => i.label)).not.toContain('早餐')
    expect(items.reduce((sum, i) => sum + i.amountTwd, 0)).toBe(day3.estimatedFoodTicketTwd)
  })
})
