import { describe, expect, it } from 'vitest'
import type { PlannerState } from '~/types/travel'
import { suggestOptimizedDayOrder } from '~/utils/routeMath'
import { reorderTimeIssueDiff } from '~/utils/stopTimeIssues'
import { TIME_HINT_TAG } from '~/utils/ownTripImport'
import { reorderBlockNotice } from '~/composables/usePlannerStopReorder'
import { clearStayNameOverrides } from '~/composables/usePlannerHotels'
import { makePlace } from './fixtures'

// 一直線上的四站，原本排成 S → C → A → B（先衝到最遠再折回來）
const S = makePlace('s', 35.1, 129.0)
const A = makePlace('a', 35.11, 129.0)
const B = makePlace('b', 35.12, 129.0)
const C = makePlace('c', 35.13, 129.0)
const zigzag = [S, C, A, B]
const ids = (list: { id: string }[]) => list.map((p) => p.id)

describe('suggestOptimizedDayOrder 的 acceptOrder：挑順序時就避開不行的走法', () => {
  it('沒給 acceptOrder：照舊挑最短的', () => {
    expect(ids(suggestOptimizedDayOrder(zigzag, 'transit').optimizedPlaces)).toEqual(['s', 'a', 'b', 'c'])
  })

  it('最短那組被擋：改推下一組可以、而且仍比原本短的', () => {
    const r = suggestOptimizedDayOrder(zigzag, 'transit', { acceptOrder: (o) => o[1].id !== 'a' })
    expect(r.optimizedPlaces[1].id).not.toBe('a')
    expect(r.hasImprovement).toBe(true)
    expect(r.optimizedKm).toBeLessThan(r.originalKm)
    expect(ids(r.rejectedPlaces!)).toEqual(['s', 'a', 'b', 'c'])
  })

  it('每一組都不行：維持原順序、不推薦，並交出被擋的最短走法', () => {
    const r = suggestOptimizedDayOrder(zigzag, 'transit', { acceptOrder: () => false })
    expect(r.hasImprovement).toBe(false)
    expect(ids(r.optimizedPlaces)).toEqual(['s', 'c', 'a', 'b'])
    expect(ids(r.rejectedPlaces!)).toEqual(['s', 'a', 'b', 'c'])
  })
})

describe('reorderTimeIssueDiff：點名重排後才出問題的站', () => {
  const M = makePlace('market', 35.103, 129.0, { name: '系滿魚市場', tags: [`${TIME_HINT_TAG}早上`] })
  const P = makePlace('p', 35.106, 129.0)
  const Q = makePlace('q', 35.109, 129.0)
  const day = { dayNumber: 1, title: '第 1 天', placeIds: ['s', 'market', 'p', 'q'], startTime: '09:00' } as PlannerState['days'][number]
  it('市場被推過 11 點：多一個問題，點名市場', () => {
    const d = reorderTimeIssueDiff({ day, places: [S, M, P, Q], optimizedPlaces: [S, P, Q, M], transportMode: 'transit' })!
    expect(d.after - d.before).toBe(1)
    expect(d.newlyAffected.map((p) => p.name)).toEqual(['系滿魚市場'])
  })
})

describe('reorderBlockNotice：按「只重排」卻不換時照原因說', () => {
  it('省很少', () => {
    expect(reorderBlockNotice({ kind: 'small', savedMinutes: 6, savedKm: 1.2 })).toBe('只省 6 分鐘，維持原樣就好。')
    expect(reorderBlockNotice({ kind: 'small', savedMinutes: 0, savedKm: 1.2 })).toBe('只少走 1.2 公里，維持原樣就好。')
  })
  it('還沒定位', () => {
    expect(reorderBlockNotice({ kind: 'unlocated', count: 2 })).toBe('有 2 站還沒定位，先補定位才排得出最順的順序。')
  })
  it('會多出時間衝突：點名站', () => {
    expect(reorderBlockNotice({ kind: 'time', names: ['系滿魚市場'] })).toContain('「系滿魚市場」排到營業時間或你寫的時段外')
    expect(reorderBlockNotice({ kind: 'time', names: [] })).toContain('多出營業時間或時段的衝突')
  })
  it('不會再說「已經是最順」', () => {
    for (const b of [
      { kind: 'worse' as const },
      { kind: 'small' as const, savedMinutes: 3, savedKm: 0.5 },
      { kind: 'time' as const, names: [] },
    ]) {
      expect(reorderBlockNotice(b)).not.toContain('最順')
    }
  })
})

describe('clearStayNameOverrides：飯店改名同步後清掉各天的舊名字', () => {
  it('同一間住好幾天：每天的舊名字都清掉，其他站的自訂名留著', () => {
    const days = [
      { dayNumber: 1, title: '', placeIds: ['hotel-1', 'a', 'hotel-1'], stopNameOverrides: { 0: '舊名', 1: '我的咖啡店' } },
      { dayNumber: 2, title: '', placeIds: ['hotel-1', 'b'], stopNameOverrides: { 0: '舊名' } },
      { dayNumber: 3, title: '', placeIds: ['hotel-2', 'c'], stopNameOverrides: { 0: '第二間' } },
    ] as PlannerState['days']
    clearStayNameOverrides(days, ['hotel-1'])
    expect(days[0].stopNameOverrides).toEqual({ 1: '我的咖啡店' })
    expect(days[1].stopNameOverrides).toBeUndefined()
    // 不同飯店不受影響
    expect(days[2].stopNameOverrides).toEqual({ 0: '第二間' })
  })
})
