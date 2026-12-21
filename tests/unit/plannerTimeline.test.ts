import { describe, expect, it } from 'vitest'
import { computed, effectScope, ref } from 'vue'
import { destinationTextFor, useDestinationClock, usePlannerTimeline } from '~/composables/usePlannerTimeline'
import type { Place, PlannerState } from '~/types/travel'
import { makePlace, makeState } from './fixtures'

describe('destinationTextFor', () => {
  it('有填自訂目的地就用它', () => {
    expect(destinationTextFor(makeState({ customDestination: '紐西蘭皇后鎮' }))).toContain('紐西蘭')
  })

  it('沒填時從站點國家推斷，不沿用預設城市', () => {
    const place = makePlace('x', -45.03, 168.66, { country: '紐西蘭', cityName: '皇后鎮', name: '天際線纜車' })
    expect(destinationTextFor(makeState({ customPlaces: [place] }))).toContain('紐西蘭')
  })
})

describe('useDestinationClock', () => {
  // 2026-03-01 01:00 UTC = 釜山 10:00（UTC+9）
  const now = () => new Date('2026-03-01T01:00:00Z')

  function setup(startDate?: string) {
    const state = ref<PlannerState>(
      makeState({
        startDate,
        days: [
          { dayNumber: 1, title: 'D1', placeIds: [] },
          { dayNumber: 2, title: 'D2', placeIds: [] },
        ],
      }),
    )
    const activeDay = ref(0)
    const clock = useDestinationClock({
      state,
      currentDay: computed(() => state.value.days[activeDay.value]),
      now,
    })
    return { clock, state, activeDay }
  }

  it('用目的地時區算當地日期與時間', () => {
    const { clock } = setup('2026-03-01')
    expect(clock.destinationNow.value.dateStr).toBe('2026-03-01')
    expect(clock.destinationNow.value.minutes).toBe(10 * 60)
  })

  it('出發日當天才算「今天」，換到第 2 天就不是', () => {
    const { clock, activeDay } = setup('2026-03-01')
    expect(clock.isCurrentDayToday.value).toBe(true)
    activeDay.value = 1
    expect(clock.isCurrentDayToday.value).toBe(false)
  })

  it('沒填出發日期無法證明是今天', () => {
    expect(setup().clock.isCurrentDayToday.value).toBe(false)
  })
})

describe('usePlannerTimeline', () => {
  const a = makePlace('a', 35.158, 129.16, { name: '海雲台', stayMinutes: 60 })
  const b = makePlace('b', 35.153, 129.118, { name: '廣安里', stayMinutes: 90 })
  const airport = makePlace('ap', 35.173, 128.946, { name: '金海機場', tags: ['機場'], stayMinutes: 60 })

  function setup(places: Place[], overrides: Partial<PlannerState> = {}, dayIdx = 0, segMinutes = 20) {
    const state = ref<PlannerState>(
      makeState({
        days: [
          { dayNumber: 1, title: 'D1', placeIds: places.map((p) => p.id), startTime: '09:00' },
          { dayNumber: 2, title: 'D2', placeIds: places.map((p) => p.id), startTime: '09:00' },
        ],
        ...overrides,
      }),
    )
    const locked = ref<number[]>([])
    const scope = effectScope()
    const api = scope.run(() =>
      usePlannerTimeline({
        state,
        currentDay: computed(() => state.value.days[dayIdx]),
        currentDayPlaces: computed(() => places),
        lockedStopIndices: locked,
        getSegmentBetween: () => ({ minutes: segMinutes, distanceKm: 4.04 }),
      }),
    )!
    return { api, state, locked }
  }

  it('時間表從開跑時間起算，前一站結束才開始下一站', () => {
    const { api } = setup([a, b])
    const [s0, s1] = api.delayedStops.value
    expect(s0.actualStartMin).toBe(9 * 60)
    expect(s0.actualEndMin).toBe(10 * 60)
    expect(s1.actualStartMin).toBeGreaterThanOrEqual(s0.actualEndMin)
    expect(api.currentDayTimeline.value).toHaveLength(2)
  })

  it('不套用任何手動延誤', () => {
    const { api } = setup([a, b])
    expect(api.delayedStops.value.every((s) => s.manualDelayMin === 0)).toBe(true)
  })

  it('鎖定的站標為固定行程', () => {
    const { api, locked } = setup([a, b])
    locked.value = [1]
    expect(api.delayedStops.value[1].isLocked).toBe(true)
    expect(api.delayedStops.value[0].isLocked).toBe(false)
  })

  it('回程機場等待：只在最後一天、末站是機場、有填起飛時間時才有', () => {
    const flight = { arrivalTime: '', departureTime: '18:00' }
    expect(setup([a, airport], { flight }, 0).api.lastAirportWait.value).toBeNull()
    expect(setup([a, b], { flight }, 1).api.lastAirportWait.value).toBeNull()
    expect(setup([a, airport], {}, 1).api.lastAirportWait.value).toBeNull()
    const wait = setup([a, airport], { flight }, 1).api.lastAirportWait.value
    expect(wait?.totalWaitMinutes).toBeGreaterThan(0)
  })

  it('站間時間帳：空出照寫；沒指定時間不講晚到，有指定時間才講趕不上', () => {
    const quick = setup([a, b], {}, 0, 0).api
    const gap = quick.delayedStops.value[1].actualStartMin - quick.delayedStops.value[0].actualEndMin
    expect(gap).toBeGreaterThan(0)
    const acc = quick.getSegmentAccounting(0)!
    expect(acc.gapMinutes).toBe(gap)
    expect(acc.suffix).toContain('空出')
    expect(acc.distanceText).toBe('路程約 4.0 公里')
    const slow = setup([a, b], {}, 0, 600).api.getSegmentAccounting(0)!
    expect(slow.overlapMinutes).toBeGreaterThan(0)
    expect(slow.suffix).not.toContain('晚')
    const fixed = setup([a, b], { days: [{ dayNumber: 1, title: 'D1', placeIds: ['a', 'b'], startTime: '09:00', stopStartOverrides: { 1: '10:30' } }] }, 0, 600).api.getSegmentAccounting(0)!
    expect(fixed.suffix).toContain('趕不上指定時間')
    expect(quick.getSegmentAccounting(1)).toBeNull()
  })
})
