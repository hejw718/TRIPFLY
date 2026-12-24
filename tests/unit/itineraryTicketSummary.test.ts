import { describe, expect, it } from 'vitest'
import { directTicketLinksFor } from '~/config/affiliates'
import { collectStopTicketSummary } from '~/utils/itineraryTicketSummary'
import type { ItineraryDay, ItineraryPassItem } from '~/types/travel'

function day(dayNumber: number, stops: Array<{ placeId: string; name: string; category?: string; note?: string }>): ItineraryDay {
  return {
    dayNumber,
    title: `第 ${dayNumber} 天`,
    summary: '',
    stops: stops.map((stop) => ({
      placeId: stop.placeId,
      name: stop.name,
      startTime: '10:00',
      endTime: '11:00',
      stayMinutes: 60,
      category: (stop.category || '景點') as ItineraryDay['stops'][number]['category'],
      note: stop.note || '',
    })),
  }
}

const busanFamilyDays = [
  day(2, [
    { placeId: 'busan-sealife', name: '海雲台 SEA LIFE 釜山水族館' },
    { placeId: 'busan-blueline-mipo', name: '海雲台藍線公園（尾浦天空膠囊列車）' },
  ]),
  day(3, [
    { placeId: 'busan-songdo-cable', name: '松島海上纜車與龍宮雲橋' },
    { placeId: 'lunch', name: '海雲台豬肉湯飯', category: '餐廳', note: '吃完去搭天空膠囊列車' },
  ]),
]

const vbp = {
  id: 'pass-busan-vbp',
  name: 'Visit Busan Pass 釜山通行證（48H）',
  provider: 'Klook',
  tag: '',
  useDays: 'Day 2 · Day 3',
  priceText: 'NT$ 1,780 起',
  reason: '',
  url: '',
} as ItineraryPassItem

describe('公開頁單點景點票彙整', () => {
  it('釜山親子：水族館、膠囊列車、松島纜車都進彙整，不只剩 eSIM', () => {
    const items = collectStopTicketSummary({ days: busanFamilyDays, cityName: '釜山', passes: [] })
    expect(items.map((item) => item.label)).toEqual(['水族館門票', '天空膠囊列車票券', '纜車票券'])
    expect(items.map((item) => item.dayNumbers)).toEqual([[2], [2], [3]])
    for (const item of items) {
      expect(item.links.map((link) => link.provider)).toEqual(['Klook', 'KKday'])
    }
  })

  it('SEA LIFE 釜山水族館有 Klook／KKday 直達商品連結', () => {
    const links = directTicketLinksFor('釜山 海雲台 SEA LIFE 釜山水族館 門票')
    expect(links.map((link) => link.provider)).toEqual(['Klook', 'KKday'])
    expect(decodeURIComponent(links[0].url)).toContain('activity/1251-sea-life-aquarium-busan')
    expect(links[1].url).toContain('product/2880-sea-life-busan-aquarium-tickets-korea')
  })

  it('已被周遊券涵蓋的站不重複列單點票，未涵蓋的照列', () => {
    const items = collectStopTicketSummary({ days: busanFamilyDays, cityName: '釜山', passes: [vbp] })
    // 松島纜車 Pass 有含；膠囊列車不含、水族館只是折扣，都要單買
    expect(items.map((item) => item.label)).toEqual(['水族館門票', '天空膠囊列車票券'])
  })

  it('福岡：福岡塔與九州國立博物館都進彙整，Klook／KKday 直達', () => {
    const items = collectStopTicketSummary({
      days: [
        day(2, [{ placeId: 'kyushu-fukuoka-tower', name: '福岡塔' }]),
        day(4, [{ placeId: 'kyushu-kyushu-national-museum', name: '九州國立博物館' }]),
      ],
      cityName: '福岡',
      passes: [],
    })
    expect(items.map((item) => item.label)).toEqual(['展望台門票', '博物館門票'])
    expect(items.map((item) => item.dayNumbers)).toEqual([[2], [4]])
    for (const item of items) {
      expect(item.links.map((link) => link.provider)).toEqual(['Klook', 'KKday'])
    }
    expect(decodeURIComponent(items[0].links[0].url)).toContain('activity/19854-tower-entrance-ticket-fukuoka')
    expect(items[0].links[1].url).toContain('product/18813-japan-fukuoka-tower-e-ticket')
    expect(decodeURIComponent(items[1].links[0].url)).toContain('activity/35833-kyushu-national-museum-admission')
    expect(items[1].links[1].url).toContain('product/568052')
  })

  it('餐廳備註提到景點不收，同票券多天出現只列一次', () => {
    const items = collectStopTicketSummary({
      days: [
        day(1, [{ placeId: 'lunch', name: '豬肉湯飯', category: '餐廳', note: '附近有天空膠囊列車' }]),
        day(2, [{ placeId: 'busan-blueline-mipo', name: '尾浦天空膠囊列車' }]),
        day(3, [{ placeId: 'busan-blueline-cheongsapo', name: '青沙浦天空膠囊列車' }]),
      ],
      cityName: '釜山',
      passes: [],
    })
    expect(items).toHaveLength(1)
    expect(items[0].dayNumbers).toEqual([2, 3])
  })
})
