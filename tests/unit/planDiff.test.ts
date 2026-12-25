import { describe, expect, it } from 'vitest'
import { describePlanDifferences, plansHaveSameContent } from '~/utils/planDiff'
import { makeState } from './fixtures'

const base = () =>
  makeState({
    title: '沖繩',
    days: [
      { dayNumber: 1, title: 'D1', placeIds: ['a', 'b'] },
      { dayNumber: 2, title: 'D2', placeIds: ['c'] },
    ],
  })

describe('describePlanDifferences：共編衝突時兩邊哪裡不一樣', () => {
  it('一樣的內容：沒有差異；id、編輯時間、個人票券資訊、空值寫法不同都不算', () => {
    const a = base()
    const b = { ...base(), id: 'other', updatedAt: '2026-01-01', draftTouched: true, ownedPassLinks: { p: 'https://x' }, travelStyles: [] }
    b.days[0].tickets = { 0: { purchased: true, ticketUrl: 'https://t', note: '訂單 1' } } as any
    a.days[0].tickets = { 0: { purchased: true } } as any
    expect(describePlanDifferences(a, b)).toEqual([])
    expect(plansHaveSameContent(a, b)).toBe(true)
  })

  it('列出改到的地方，用使用者看得懂的名稱、依畫面順序', () => {
    const mine = base()
    const theirs = base()
    theirs.title = '沖繩 改'
    theirs.startDate = '2027-01-01'
    theirs.days[1].placeIds = ['c', 'd']
    theirs.days[0].stopNotes = { 0: '出口 2' }
    expect(describePlanDifferences(mine, theirs)).toEqual(['行程名稱', '出發日期', 'D1 備註', 'D2 景點'])
  })

  it('天數不同：說兩邊各幾天，重疊的天照常比', () => {
    const mine = base()
    const theirs = base()
    theirs.days.push({ dayNumber: 3, title: 'D3', placeIds: [] })
    theirs.days[0].stayOverrides = { 0: 90 }
    expect(describePlanDifferences(mine, theirs)).toEqual(['天數（2 天／3 天）', 'D1 時間與交通'])
  })

  it('住宿、航班、已買票券各算一項', () => {
    const mine = base()
    const theirs = { ...base(), hotels: [{ id: 'h' } as any], flight: { outbound: { code: 'XX1' } } as any, ownedPassIds: ['p'] }
    expect(describePlanDifferences(mine, theirs)).toEqual(['航班', '住宿', '已買的票券'])
  })

  it('季節裝飾改了看得到名稱', () => {
    const theirs = { ...base(), handbookSeasonStyle: 'off' as const }
    expect(describePlanDifferences(base(), theirs)).toEqual(['季節裝飾'])
  })

  it('只差在沒列名的欄位：至少回「其他設定」，不會說沒差異', () => {
    const theirs = { ...base(), dismissedRouteDays: ['d1:a>b'] }
    expect(describePlanDifferences(base(), theirs)).toEqual(['其他設定'])
  })
})
