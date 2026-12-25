import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildCommunityItinerary, type PublishPayload } from '~/utils/publishItinerary'
import { makePlace } from './fixtures'

const seoulTrip = (rides: number): PublishPayload => {
  const places = Array.from({ length: rides + 1 }, (_, i) =>
    makePlace(`s${i}`, 37.49 + (i % 2) * 0.04, 126.85 + i * 0.02, { name: `首爾站點${i}`, cityName: '首爾' }),
  )
  return {
    title: '首爾地鐵', authorName: '旅人', cityId: 'seoul', transportMode: 'transit',
    days: [{ dayNumber: 1, placeIds: places.map((p) => p.id), passIds: ['pass-seoul-climate'] }],
    customPlaces: places,
  } as unknown as PublishPayload
}

const passEntry = (rides: number) => {
  const out: any = buildCommunityItinerary(seoulTrip(rides), new Date('2026-12-26T00:00:00Z'))
  const entry = (out.recommendedPasses || [])[0]
  if (!entry) throw new Error('公開快照沒帶出票券')
  return entry
}

describe('公開頁的票券結論由引擎決定', () => {
  it('段數太少：改推儲值卡，金額是 NT$ 不是韓幣', () => {
    const entry = passEntry(2)
    expect(entry.tag).toBe('這趟單買比較划算')
    expect(entry.name).toMatch(/WOWPASS/)
    expect(entry.priceText).toBe('依儲值金額')
    expect(entry.reason).toMatch(/NT\$/)
    expect(entry.reason).not.toMatch(/韓幣/)
  })
  it('段數夠多：照常推無限搭通票，講省多少', () => {
    const entry = passEntry(8)
    expect(entry.name).toMatch(/氣候同行卡/)
    expect(entry.reason).toMatch(/買這張省 NT\$/)
  })
  it('單程票價跟規劃器同一份官方票價（韓幣 1,550 ≈ NT$39）', () => {
    expect(passEntry(2).reason).toContain('NT$78')
  })
  it('公開頁不再自己算一套回本', () => {
    const src = readFileSync('pages/itinerary/[slug].vue', 'utf-8')
    expect(src).not.toContain('SEOUL_SINGLE_FARE_KRW')
    expect(src).not.toContain('climateCardMath')
  })
})
