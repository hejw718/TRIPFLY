import { describe, expect, it } from 'vitest'
import { PLACES } from '~/data/places'
import { DAY_TRIP_AREAS } from '~/data/dayTripAreas'
import { directTicketLinksFor } from '~/config/affiliates'
import { dayTourHint, stopAffiliateHintsForDay } from '~/utils/stopAffiliateHints'

const place = (id: string) => {
  const p = PLACES.find((x) => x.id === id)
  if (!p) throw new Error(`missing ${id}`)
  return p
}
const stop = (id: string) => {
  const p = place(id)
  return { text: `${p.name} ${p.summary}`, stopName: p.name, lat: p.lat, lng: p.lng }
}

describe('近郊一日遊跟團比價', () => {
  it('鎌倉、姬路、富士山、有馬的站給跟團一日遊', () => {
    expect(dayTourHint([stop('tokyo-kamakura-daibutsu')])?.hint.searchKeyword).toBe('鎌倉 江之島 一日遊')
    expect(dayTourHint([stop('kansai-himeji-castle')])?.hint.searchKeyword).toBe('姬路城 一日遊')
    expect(dayTourHint([stop('tokyo-fuji-kosaku')])?.hint.label).toContain('富士山')
    expect(dayTourHint([stop('kansai-arima-tosanjin')])?.hint.label).toContain('有馬溫泉')
  })

  it('掛在第一個進入近郊區的站', () => {
    const r = dayTourHint([{ lat: 35.68, lng: 139.76 }, stop('tokyo-kamakura-tsurugaoka'), stop('tokyo-kamakura-daibutsu')])
    expect(r?.stopIdx).toBe(1)
  })

  it('奈良、神戶（市區電車就到）與一般市區站不給', () => {
    expect(dayTourHint([stop('kansai-nara-park'), stop('kansai-kobe-harbor')])).toBeNull()
    expect(dayTourHint([{ lat: 35.68, lng: 139.76 }, {}])).toBeNull()
  })

  it('每個有跟團搜尋字的近郊區都對得到直達商品頁（不用搜尋頁充數）', () => {
    for (const a of DAY_TRIP_AREAS.filter((x) => x.tourKeyword)) {
      expect(directTicketLinksFor(a.tourKeyword!).map((l) => l.provider)).toEqual(['Klook', 'KKday'])
    }
  })

  it('整天提示：跟團佔一條額度，同站不重複', () => {
    const stops = [stop('tokyo-kamakura-tsurugaoka'), stop('tokyo-kamakura-daibutsu')]
    const hints = stopAffiliateHintsForDay(stops, '東京')
    expect(hints.get(0)?.ruleId).toBe('day-tour')
    expect(hints.size).toBeLessThanOrEqual(2)
    expect([...hints.values()].filter((h) => h.ruleId === 'day-tour')).toHaveLength(1)
  })
})
