import { describe, it, expect } from 'vitest'
import { getRecommendedPassesFor } from '~/utils/destination'
import { buildTicketTrial } from '~/utils/ticketTrial'
import { isStoredValueCard, passCoverageNote } from '~/utils/ticketBinding'
import { resolvePassRule } from '~/utils/passRules'
import type { ItineraryPassItem } from '~/types/travel'

const SEOUL = getRecommendedPassesFor('seoul' as any, null)
const pick = (list: ItineraryPassItem[], id: string) => {
  const pass = list.find((p) => p.id === id)
  if (!pass) throw new Error(`找不到票券 ${id}`)
  return pass
}

const ride = (index: number) => ({
  dayNumber: 1, index, fromName: `首爾站${index}`, toName: `明洞${index}`,
  modeLabel: '地鐵', distanceKm: 5, fromCity: '首爾', toCity: '首爾',
})

const climateVerdict = (rides: number) => {
  const trial = buildTicketTrial({
    passes: SEOUL, stops: [],
    segments: Array.from({ length: rides }, (_, i) => ride(i)),
    fareContext: { cityId: 'seoul', customDestination: null, placeHint: '' } as any,
  })
  return trial.rows.find((r) => r.pass.id === 'pass-seoul-climate')!
}

describe('氣候同行卡與 WOWPASS 是兩張卡', () => {
  it('氣候同行卡是無限搭通票，不是儲值卡，要算回本', () => {
    const climate = pick(SEOUL, 'pass-seoul-climate')
    expect(isStoredValueCard(climate)).toBe(false)
    expect(resolvePassRule(climate).category).toBe('SUPPLEMENT_PASS')
    expect(passCoverageNote(climate)).not.toContain('搭幾段扣幾段')
  })
  it('WOWPASS 是逐段扣款的儲值卡', () => {
    const wow = pick(SEOUL, 'pass-seoul-wowpass')
    expect(isStoredValueCard(wow)).toBe(true)
    expect(resolvePassRule(wow).category).toBe('ESSENTIAL')
    expect(passCoverageNote(wow)).toContain('搭幾段扣幾段')
  })
  it('兩張卡各自獨立存在', () => {
    expect(pick(SEOUL, 'pass-seoul-climate').name).not.toMatch(/wowpass/i)
    expect(pick(SEOUL, 'pass-seoul-wowpass').name).not.toMatch(/氣候同行卡/)
  })
  it('起價對齊 1 日券韓幣 5,000 ＋ 空卡費韓幣 3,000', () => {
    const rule = resolvePassRule(pick(SEOUL, 'pass-seoul-climate'))
    expect(rule.validDays).toBe(1)
    expect(rule.versionLabel).toContain('空卡費')
    expect(pick(SEOUL, 'pass-seoul-climate').priceText).toContain('200')
  })
  it('回本點落在官方說的「約 6 趟」', () => {
    expect(climateVerdict(3).verdictTone).toBe('single')
    expect(climateVerdict(6).verdictTone).toBe('worth')
  })
})

describe('Paris Museum Pass 沒有 1 日版', () => {
  const PARIS = getRecommendedPassesFor('tokyo' as any, '巴黎')
  const museum = pick(PARIS, 'pass-paris-museum')

  it('最短是連續 48 小時的 2 日券', () => {
    expect(resolvePassRule(museum).validDays).toBe(2)
    expect(resolvePassRule(museum).versionLabel).toContain('2 日')
  })
  it('起價是 2 日券 €85（匯率 34）', () => {
    expect(museum.priceText).toContain('2,890')
  })
  it('只排一天博物館時拿 2 日券門檻去比', () => {
    const trial = buildTicketTrial({
      passes: PARIS,
      stops: [{ dayNumber: 1, index: 0, placeId: 'louvre', name: '羅浮宮', estimatedCostTwd: 800 }],
      segments: [],
    })
    const row = trial.rows.find((r) => r.pass.id === 'pass-paris-museum')!
    expect(row.verdictTone).toBe('single')
    expect(row.passPriceTwd).toBe(2890)
  })
})
