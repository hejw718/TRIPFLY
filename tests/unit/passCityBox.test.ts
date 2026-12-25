import { describe, it, expect } from 'vitest'
import { getRecommendedPassesFor } from '~/utils/destination'
import { buildTicketTrial, type TrialSegment } from '~/utils/ticketTrial'
import { resolvePassRule } from '~/utils/passRules'
import { CITY_PASSES, CUSTOM_DESTINATION_PASSES } from '~/data/cityPasses'
import type { ItineraryPassItem } from '~/types/travel'

const tram = (
  dayNumber: number, index: number, fromName: string, toName: string,
  fromLat: number, fromLng: number, toLat: number, toLng: number,
): TrialSegment => ({
  dayNumber, index, fromName, toName, modeLabel: '路面電車', distanceKm: 3,
  fromLat, fromLng, toLat, toLng,
})

const HIROSHIMA = [
  tram(1, 0, '廣島站', '原爆圓頂館前', 34.3975, 132.4753, 34.3955, 132.4536),
  tram(1, 1, '原爆圓頂館前', '廣島站', 34.3955, 132.4536, 34.3975, 132.4753),
]
const OKAYAMA = [
  tram(2, 0, '岡山站', '岡山城', 34.6661, 133.918, 34.6651, 133.936),
  tram(2, 1, '岡山城', '後樂園', 34.6651, 133.936, 34.6676, 133.936),
]

const trialFor = (segments: TrialSegment[]) =>
  buildTicketTrial({
    passes: getRecommendedPassesFor('kansai' as any, '廣島 岡山'),
    stops: [], segments,
  })

describe('城市券只在自己的城市有效', () => {
  it('岡山的一日券不會認領廣島的路面電車', () => {
    const rows = trialFor([...HIROSHIMA, ...OKAYAMA]).rows
    expect(rows.find((r) => r.pass.id === 'pass-okayama-tram')!.coveredSegments.map((s) => s.dayNumber)).toEqual([2, 2])
    expect(rows.find((r) => r.pass.id === 'pass-hiroshima-tram')!.coveredSegments.map((s) => s.dayNumber)).toEqual([1, 1])
  })

  it('只排廣島時，岡山券一段都不涵蓋', () => {
    const rows = trialFor(HIROSHIMA).rows
    expect(rows.find((r) => r.pass.id === 'pass-okayama-tram')!.coveredCount).toBe(0)
    expect(rows.find((r) => r.pass.id === 'pass-hiroshima-tram')!.coveredCount).toBe(2)
  })

  it('站點尚未定位（沒有座標）時不套範圍框', () => {
    const noCoord: TrialSegment[] = [
      { dayNumber: 1, index: 0, fromName: 'A', toName: 'B', modeLabel: '路面電車', distanceKm: 3 },
    ]
    expect(trialFor(noCoord).rows.find((r) => r.pass.id === 'pass-hiroshima-tram')!.coveredCount).toBe(1)
  })
})

describe('範圍框本身', () => {
  const ALL: ItineraryPassItem[] = (() => {
    const all = [
      ...Object.values(CITY_PASSES as Record<string, ItineraryPassItem[]>).flat(),
      ...CUSTOM_DESTINATION_PASSES.flatMap((g) => g.passes),
    ]
    const seen = new Set<string>()
    return all.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
  })()

  it('共用泛用營運商的城市券都有框', () => {
    const generic = ['SUBWAY', 'CITY_BUS']
    const missing = ALL.filter((pass) => {
      const rule = resolvePassRule(pass)
      if (rule.category !== 'SUPPLEMENT_PASS') return false
      if (!rule.validOperators.some((o) => generic.includes(o))) return false
      return !rule.box
    })
    expect(missing.map((p) => p.id)).toEqual([])
  })

  it('同營運商的兩張券，範圍框不重疊', () => {
    const boxed = ALL.filter((p) => resolvePassRule(p).box)
    const clashes: string[] = []
    for (let i = 0; i < boxed.length; i++) {
      for (let j = i + 1; j < boxed.length; j++) {
        const a = resolvePassRule(boxed[i])
        const b = resolvePassRule(boxed[j])
        if (!a.validOperators.some((o) => b.validOperators.includes(o))) continue
        const overlap =
          a.box!.latMin <= b.box!.latMax && b.box!.latMin <= a.box!.latMax &&
          a.box!.lngMin <= b.box!.lngMax && b.box!.lngMin <= a.box!.lngMax
        if (overlap) clashes.push(`${boxed[i].id} ↔ ${boxed[j].id}`)
      }
    }
    expect(clashes).toEqual([])
  })
})
