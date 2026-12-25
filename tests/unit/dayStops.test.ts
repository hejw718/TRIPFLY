import { describe, expect, it } from 'vitest'
import { buildDayStops, delayStorageKey } from '~/utils/dayStops'
import { computeDayTimeline } from '~/utils/routeMath'
import { buildBaseStopsFromTimeline, computeDelayedSchedule } from '~/utils/scheduleDelay'
import type { Place } from '~/types/travel'

const P = (id: string, name: string, lat: number, lng: number, stay: number, cat = '景點'): Place =>
  ({
    id, name, cityId: 'tokyo', cityName: '東京', country: '日本', category: cat,
    lat, lng, stayMinutes: stay, openHours: '', summary: '', estimatedCostTwd: 0, tags: []
  }) as unknown as Place

const places = [
  P('a', '淺草寺', 35.7148, 139.7967, 90),
  P('b', '晴空塔', 35.7101, 139.8107, 120),
  P('c', '壽司大和', 35.6959, 139.77, 90, '知名餐廳'),
  P('d', '上野公園', 35.7156, 139.7745, 60)
]

describe('buildDayStops：共用的那條鏈', () => {
  const args = { dayNumber: 2, transportMode: 'transit' as const }
  function manual(locked: number[] = []) {
    const timeline = computeDayTimeline(places, args.dayNumber, args.transportMode)
    const base = buildBaseStopsFromTimeline(places, timeline, args.transportMode)
    return { timeline, stops: computeDelayedSchedule(base, new Set(locked), {}) }
  }

  it('沒有鎖定時，跟手動串的結果完全一樣', () => {
    const a = buildDayStops({ places, ...args })
    const b = manual()
    expect(a.timeline).toEqual(b.timeline)
    expect(a.stops).toEqual(b.stops)
  })

  it('有固定行程鎖定時也一樣', () => {
    const a = buildDayStops({ places, ...args, lockedStopIndices: [2] })
    const b = manual([2])
    expect(a.stops).toEqual(b.stops)
  })

  it('鎖定會影響結果（確認上面不是在比兩個空值）', () => {
    const free = buildDayStops({ places, ...args })
    const locked = buildDayStops({ places, ...args, stopStartOverrides: { 2: '11:00' }, lockedStopIndices: [2] })
    expect(locked.stops.map((s) => s.actualStartMin)).not.toEqual(free.stops.map((s) => s.actualStartMin))
  })

  it('timeline 帶著未繞回午夜的分鐘', () => {
    const { timeline } = buildDayStops({ places, ...args, startTime: '22:00' })
    expect(timeline[0].arrivalMin).toBe(22 * 60)
    expect(timeline[timeline.length - 1].departMin).toBeGreaterThan(24 * 60)
  })

  it('沒有站的時候回空的，不會壞', () => {
    expect(buildDayStops({ places: [], ...args })).toEqual({ timeline: [], stops: [] })
  })
})

describe('delayStorageKey', () => {
  it('格式跟規劃器原本存的一致', () => {
    expect(delayStorageKey('h4uks2qe9a', 3)).toBe('tripfly_delay_h4uks2qe9a_d3')
  })
})
