import { describe, expect, it } from 'vitest'
import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { getPlaceById } from '~/data/places'
import { CITY_PASSES } from '~/data/cityPasses'
import type { PublicItinerary } from '~/types/travel'
import {
  DEFAULT_ITINERARY_FILTERS,
  filterItineraries,
  hasActiveItineraryFilters,
  itineraryFilterOptions
} from '~/utils/itineraryFilters'
import { estimateTravelMinutes } from '~/utils/routeMath'

const PASS_PLACE_IDS = [
  'busan-songdo-moving-photo',
  'busan-songdo-laser-arena',
  'busan-arte-museum',
  'busan-cheongsapo-beach-train',
  'busan-x-the-sky',
  'busan-club-d-oasis',
  'busan-skyline-luge',
  'busan-lotte-world',
  'busan-running-man',
  'busan-samjeong-laser-arena'
]

function passRoute(overrides: Partial<PublicItinerary> = {}): PublicItinerary {
  return {
    slug: 'community-busan-2d-x',
    title: '釜山 Pass 路線',
    seoTitle: '', seoDescription: '', cityId: 'busan', cityName: '釜山', country: '韓國', daysCount: 2,
    travelStyle: '', heroGradient: '', highlights: [], transportMode: '大眾運輸', updatedAt: '2026-12-22',
    isCommunity: true, editorial: true, routeKind: 'pass',
    recommendedPasses: [], days: [], faqs: [],
    ...overrides
  }
}

describe('Visit Busan Pass 設施地點', () => {
  it('10 個設施都在地點庫，標了 Visit Busan Pass', () => {
    for (const id of PASS_PLACE_IDS) {
      const place = getPlaceById(id)
      expect(place, id).toBeTruthy()
      expect(place!.tags).toContain('Visit Busan Pass')
    }
  })

  it('城市票券目錄的 Visit Busan Pass 涵蓋免費設施，Moving Photo 只是折扣不算', () => {
    const vbp = CITY_PASSES.busan.find((p) => p.id === 'pass-busan-vbp')!
    for (const id of PASS_PLACE_IDS.filter((id) => id !== 'busan-songdo-moving-photo')) {
      expect(vbp.coveredPlaceIds, id).toContain(id)
    }
    expect(vbp.coveredPlaceIds).not.toContain('busan-songdo-moving-photo')
  })
})

describe('攻略篩選：類型', () => {
  const list = [...PUBLIC_ITINERARIES, passRoute()]

  it('預設不篩類型', () => {
    expect(DEFAULT_ITINERARY_FILTERS.kind).toBe('all')
    expect(hasActiveItineraryFilters(DEFAULT_ITINERARY_FILTERS)).toBe(false)
  })

  it('選 Pass 路線只剩標了 routeKind pass 的攻略', () => {
    const filters = { ...DEFAULT_ITINERARY_FILTERS, kind: 'pass' as const }
    expect(filterItineraries(list, filters).map((i) => i.slug)).toEqual(['community-busan-2d-x'])
    expect(hasActiveItineraryFilters(filters)).toBe(true)
  })

  it('跟地區、天數一起算 faceted count', () => {
    const japan = itineraryFilterOptions(list, { ...DEFAULT_ITINERARY_FILTERS, region: '日本' })
    expect(japan.kind.find((o) => o.id === 'pass')?.count).toBe(0)
    const korea = itineraryFilterOptions(list, { ...DEFAULT_ITINERARY_FILTERS, region: '韓國' })
    expect(korea.kind.find((o) => o.id === 'pass')?.count).toBe(1)
    const passDays = itineraryFilterOptions(list, { ...DEFAULT_ITINERARY_FILTERS, kind: 'pass' })
    expect(passDays.days.find((o) => o.id === 2)?.count).toBe(1)
    expect(passDays.days.find((o) => o.id === 1)?.count).toBe(0)
  })

  it('沒有 Pass 路線時 pass 選項數量為 0（元件整組不顯示）', () => {
    const opts = itineraryFilterOptions(PUBLIC_ITINERARIES, DEFAULT_ITINERARY_FILTERS)
    expect(opts.kind.find((o) => o.id === 'pass')?.count).toBe(0)
  })
})

describe('步行距離內不借鄰近地點的路段', () => {
  it('松島 Moving Photo → Laser Arena → 纜車是步行，不是「松島纜車 ↔ 甘川洞」公車', () => {
    const a = getPlaceById('busan-songdo-moving-photo')!
    const b = getPlaceById('busan-songdo-laser-arena')!
    const c = getPlaceById('busan-songdo-cable')!
    expect(estimateTravelMinutes(a, b).modeLabel).toBe('步行')
    expect(estimateTravelMinutes(b, c).modeLabel).toBe('步行')
  })

  it('自己的 id 命中路段表仍照表', () => {
    const r = estimateTravelMinutes(getPlaceById('busan-nampo')!, getPlaceById('busan-songdo-cable')!)
    expect(r.modeLabel).toBe('市區公車 / 計程車')
  })

  it('同棟設施（規劃器複製成新 id 後）算步行，不是「尚未定位」', () => {
    const clone = (id: string) => ({ ...getPlaceById(id)!, id: `stop-${id}` })
    expect(estimateTravelMinutes(clone('busan-x-the-sky'), clone('busan-club-d-oasis')).modeLabel).toBe('步行')
    expect(estimateTravelMinutes(clone('busan-running-man'), clone('busan-samjeong-laser-arena')).modeLabel).toBe('步行')
  })
})
