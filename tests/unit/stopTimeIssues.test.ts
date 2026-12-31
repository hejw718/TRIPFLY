import { describe, expect, it } from 'vitest'
import type { PlannerState } from '~/types/travel'
import { TIME_HINT_TAG } from '~/utils/ownTripImport'
import { countStopTimeIssues, effectiveHoursClash, reorderAddsTimeIssues, timeHintMiss } from '~/utils/stopTimeIssues'
import { findStayForPlace } from '~/composables/usePlannerHotels'
import { makePlace } from './fixtures'

const h = (hh: number, mm = 0) => hh * 60 + mm
// 四站彼此相距約 300 公尺（步行 5 分），只差在誰排前面
const A = makePlace('a', 35.1, 129.0)
const M = makePlace('market', 35.103, 129.0, { name: '系滿魚市場', tags: [`${TIME_HINT_TAG}早上`] })
const B = makePlace('b', 35.106, 129.0)
const C = makePlace('c', 35.109, 129.0)
const day = (overrides: Partial<PlannerState['days'][number]> = {}) =>
  ({ dayNumber: 1, title: '第 1 天', placeIds: ['a', 'market', 'b', 'c'], startTime: '09:00', ...overrides }) as PlannerState['days'][number]

describe('timeHintMiss：原文寫的時段', () => {
  it('早上排在 10:00 沒事，排到 12:26 就算沒對上', () => {
    expect(timeHintMiss(M, h(10))).toBeNull()
    expect(timeHintMiss(M, h(12, 26))?.label).toBe('早上')
  })
  it('沒有原文時段的站不判', () => {
    expect(timeHintMiss(A, h(23))).toBeNull()
  })
})

describe('effectiveHoursClash：營業時間衝突', () => {
  it('打烊後才離開算衝突', () => {
    const shop = makePlace('s', 35, 129, { openHours: '10:00-18:00' })
    expect(effectiveHoursClash(shop, h(17), h(19))?.kind).toBe('late')
    expect(effectiveHoursClash(shop, h(11), h(12))).toBeNull()
  })
})

describe('countStopTimeIssues', () => {
  it('營業時間衝突和原文時段各算一個', () => {
    const shop = makePlace('s', 35, 129, { openHours: '10:00-18:00', tags: [`${TIME_HINT_TAG}早上`] })
    expect(countStopTimeIssues([shop], [{ actualStartMin: h(17), actualEndMin: h(19) }])).toBe(2)
  })
})

describe('reorderAddsTimeIssues：套用更順順序會不會多出時間問題', () => {
  it('把寫「早上」的市場推到 11 點後：會多出問題，不該推薦', () => {
    expect(
      reorderAddsTimeIssues({ day: day(), places: [A, M, B, C], optimizedPlaces: [A, B, C, M], transportMode: 'transit' }),
    ).toBe(true)
  })

  it('反過來把市場排回早上：問題變少，可以推薦', () => {
    expect(
      reorderAddsTimeIssues({
        day: day({ placeIds: ['a', 'b', 'c', 'market'] }),
        places: [A, B, C, M],
        optimizedPlaces: [A, M, B, C],
        transportMode: 'transit',
      }),
    ).toBe(false)
  })

  it('停留時間覆寫跟著站搬：B 只待 20 分，市場挪到 B 後面仍在早上', () => {
    // 不帶覆寫時 B 待 60 分，市場會被推過 11:00
    expect(
      reorderAddsTimeIssues({ day: day(), places: [A, M, B, C], optimizedPlaces: [A, B, M, C], transportMode: 'transit' }),
    ).toBe(true)
    // B 原本在第 2 格（index 2），覆寫 20 分要跟著 B 搬到第 1 格
    expect(
      reorderAddsTimeIssues({
        day: day({ stayOverrides: { 2: 20 } }),
        places: [A, M, B, C],
        optimizedPlaces: [A, B, M, C],
        transportMode: 'transit',
      }),
    ).toBe(false)
  })

  it('站點組成不同（不是單純換順序）就不判', () => {
    expect(
      reorderAddsTimeIssues({ day: day(), places: [A, M, B, C], optimizedPlaces: [A, B, C], transportMode: 'transit' }),
    ).toBe(false)
  })
})

describe('findStayForPlace：時間軸的站對回 Step 2 的住宿', () => {
  const stays = [{ id: 'stay-1', place: makePlace('hotel-okinawa', 26.2, 127.7), checkInDay: 1, checkOutDay: 3 }]
  it('用飯店站點 id 或住宿 id 都找得到', () => {
    expect(findStayForPlace(stays, 'hotel-okinawa')?.id).toBe('stay-1')
    expect(findStayForPlace(stays, 'stay-1')?.id).toBe('stay-1')
  })
  it('一般景點找不到', () => {
    expect(findStayForPlace(stays, 'a')).toBeUndefined()
  })
})
