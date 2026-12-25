import { describe, it, expect } from 'vitest'
import { CITY_PASSES, CUSTOM_DESTINATION_PASSES } from '~/data/cityPasses'
import { shortPassName, isStoredValueCard, passCoverageNote } from '~/utils/ticketBinding'
import { resolvePassRule } from '~/utils/passRules'
import { buildTicketTrial } from '~/utils/ticketTrial'
import type { ItineraryPassItem } from '~/types/travel'

const ALL_PASSES: ItineraryPassItem[] = [
  ...Object.values(CITY_PASSES as Record<string, ItineraryPassItem[]>).flat(),
  ...CUSTOM_DESTINATION_PASSES.flatMap((group) => group.passes),
]
const findPass = (id: string): ItineraryPassItem => {
  const pass = ALL_PASSES.find((p) => p.id === id)
  if (!pass) throw new Error(`找不到票券 ${id}`)
  return pass
}

describe('票券短名：rail 是子字串，不能讓 JR 那條吃掉別人', () => {
  it('沖繩單軌電車 Yui Rail 不是 JR PASS', () => {
    expect(shortPassName(findPass('pass-okinawa-monorail'))).toBe('單軌電車券')
  })
  it('KORAIL PASS 不是 JR PASS', () => {
    expect(shortPassName(findPass('pass-korea-korail'))).toBe('KORAIL PASS')
  })
  it('真的 JR 券還是 JR PASS', () => {
    expect(shortPassName(findPass('pass-kansai-rail'))).toBe('JR PASS')
    expect(shortPassName(findPass('pass-shikoku-jr'))).toBe('JR PASS')
    expect(shortPassName(findPass('pass-hokkaido-jr'))).toBe('JR北海道券')
  })
})

describe('有效天數要對齊「起」價的那一版', () => {
  it('Visit Busan Pass 24H/48H：起價是 24H，天數就不能算 2 天', () => {
    const pass = findPass('pass-busan-vbp')
    expect(pass.priceText).toContain('起')
    expect(resolvePassRule(pass).validDays).toBe(1)
  })
  it('多天數名稱一律取最短的那個', () => {
    const make = (name: string, useDays = '') =>
      resolvePassRule({ id: 'x', name, useDays, priceText: 'NT$ 100 起' } as any).validDays
    expect(make('測試券（24H / 48H / 72H）')).toBe(1)
    expect(make('測試券 1 日／2 日券')).toBe(1)
    expect(make('測試券（3 / 4 / 5 日）')).toBe(3)
    expect(make('測試周遊券')).toBe(1)
  })
  it('一日券不能拿兩天的門票總額去跟 24H 的價格比', () => {
    const pass = findPass('pass-busan-vbp')
    const stops = [
      { dayNumber: 1, index: 0, placeId: 'busan-x-the-sky', name: '釜山 X the SKY', estimatedCostTwd: 700 },
      { dayNumber: 2, index: 0, placeId: 'busan-songdo-cable', name: '松島海上纜車', estimatedCostTwd: 700 },
    ]
    const row = buildTicketTrial({ passes: [pass], stops, segments: [] }).rows.find(
      (r) => r.pass.id === pass.id,
    )!
    expect(row.suggestedDayNumbers.length).toBeLessThanOrEqual(1)
  })
})

describe('儲值卡判斷只留一份，而且看得懂資料自己寫的話', () => {
  it('胡志明地鐵交通卡名稱沒有「儲值卡」，但 reason 寫了逐段扣款', () => {
    const pass = findPass('pass-hcmc-metro')
    expect(pass.reason).toMatch(/逐段扣款/)
    expect(isStoredValueCard(pass)).toBe(true)
    expect(passCoverageNote(pass)).toContain('搭幾段扣幾段')
    expect(passCoverageNote(pass)).not.toContain('期間不用再逐段買票')
  })
  it('一日券不會被誤判成儲值卡', () => {
    expect(isStoredValueCard(findPass('pass-busan-vbp'))).toBe(false)
    expect(isStoredValueCard(findPass('pass-okinawa-monorail'))).toBe(false)
  })
})
