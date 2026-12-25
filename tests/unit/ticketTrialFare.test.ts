import { describe, expect, it } from 'vitest'
import { buildTicketTrial, type TrialSegment } from '~/utils/ticketTrial'
import { CITY_PASSES } from '~/data/cityPasses'

/** 票券試算的單程票價要用官方票價（跟每日交通費同一份），粗估偏高會叫人買用不到的票。 */
const TOKYO_PASSES = (CITY_PASSES as Record<string, typeof CITY_PASSES.tokyo>).tokyo
const CTX = { cityId: 'tokyo' as const, customDestination: null, placeHint: '' }

const legs = (count: number, km: number): TrialSegment[] =>
  Array.from({ length: count }, (_, i) => ({
    dayNumber: 1, index: i, fromName: '淺草站', toName: '新宿站', modeLabel: '東京地鐵',
    distanceKm: km, fromCity: '東京', toCity: '東京',
    fromLat: 35.68, fromLng: 139.76, toLat: 35.69, toLng: 139.7
  }))

const subwayRow = (segments: TrialSegment[], withContext: boolean) => {
  const trial = buildTicketTrial({
    passes: TOKYO_PASSES, stops: [], segments,
    ...(withContext ? { fareContext: CTX } : {})
  })
  return trial.rows.find((r) => r.pass.id === 'pass-tokyo-subway')
}

describe('票券試算的單程票價', () => {
  it('給了 fareContext 就用官方票價，比粗估級距低', () => {
    const rough = subwayRow(legs(6, 20), false)
    const official = subwayRow(legs(6, 20), true)
    expect(rough?.singleBuyEstimateTwd).toBeGreaterThan(0)
    expect(official?.singleBuyEstimateTwd).toBeGreaterThan(0)
    expect(official!.singleBuyEstimateTwd!).toBeLessThan(rough!.singleBuyEstimateTwd!)
  })

  it('高估會把「單買就好」講成「建議買」', () => {
    expect(subwayRow(legs(2, 20), false)?.verdictTone).toBe('worth')
    expect(subwayRow(legs(2, 20), true)?.verdictTone).toBe('single')
  })

  it('沒給 fareContext 時行為不變', () => {
    const a = subwayRow(legs(3, 20), false)
    const b = subwayRow(legs(3, 20), false)
    expect(a?.singleBuyEstimateTwd).toBe(b?.singleBuyEstimateTwd)
    expect(a?.verdictTone).toBe('worth')
  })

  it('官方票價查不到級距時退回粗估，不是算 0', () => {
    expect(subwayRow(legs(3, 60), true)?.singleBuyEstimateTwd ?? 0).toBeGreaterThan(0)
  })

  it('跨城段不再被東京地鐵券認領', () => {
    const crossCity = legs(3, 20).map((l) => ({ ...l, toCity: '京阪神', toLat: 34.69, toLng: 135.5 }))
    expect(subwayRow(crossCity, true)?.coveredCount).toBe(0)
  })

  it('近郊（鎌倉、江之島）不再被東京地鐵券認領', () => {
    const satellite = legs(3, 8).map((l) => ({
      ...l, fromLat: 35.3192, fromLng: 139.5467, toLat: 35.2996, toLng: 139.4817
    }))
    expect(subwayRow(satellite, true)?.coveredCount).toBe(0)
  })
})
