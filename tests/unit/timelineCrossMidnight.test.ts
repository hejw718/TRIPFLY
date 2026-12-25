import { describe, it, expect } from 'vitest'
import { computeDayTimeline } from '~/utils/routeMath'
import {
  buildBaseStopsFromTimeline,
  computeDelayedSchedule,
  evaluateLiveJourneyProgress
} from '~/utils/scheduleDelay'
import { buildDaySanityAlerts } from '~/utils/daySanityAlerts'
import { tripReadinessIssues } from '~/utils/tripReadiness'
import type { Place } from '~/types/travel'

const P = (id: string, name: string, lat: number, lng: number, stay: number, cat = '景點'): Place =>
  ({
    id,
    name,
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: cat,
    lat,
    lng,
    stayMinutes: stay,
    openHours: '',
    summary: '',
    estimatedCostTwd: 0,
    tags: []
  }) as unknown as Place

/** 22:00 出發、三站各兩小時：第 2、3 站會落在隔天凌晨 */
const lateNightPlaces = () => [
  P('a', '晚餐', 35.68, 139.76, 120, '知名餐廳'),
  P('b', '夜景', 35.7, 139.78, 120),
  P('c', '居酒屋', 35.66, 139.7, 120, '知名餐廳')
]

function alertsFor(places: Place[], stops: Array<{ actualStartMin: number; actualEndMin: number }>) {
  return buildDaySanityAlerts({
    places,
    stops,
    day: { dayNumber: 2 },
    gapsBefore: places.map(() => 0),
    totalDays: 3,
    seniors: 0,
    isReadonly: false,
    stayHours: '6',
    transportMode: 'transit',
    getStopDisplayName: (p: Place) => p.name,
    getHoursConflict: () => null,
    isHotelNode: (p: Place) => p.category === '飯店',
    getSegment: () => null
  } as never)
}

describe('跨午夜的時間軸分鐘數', () => {
  it('computeDayTimeline 回傳未繞回午夜的分鐘，顯示字串才取模', () => {
    const places = lateNightPlaces()
    const timeline = computeDayTimeline(places, 2, 'transit', undefined, undefined, '22:00')

    // 顯示字串取模，看起來像凌晨
    expect(timeline[1].arrivalTime).toBe('00:18')
    // 原始分鐘保留日偏移，不會被讀成當天凌晨
    expect(timeline[1].arrivalMin).toBeGreaterThan(1440)
    expect(timeline[2].arrivalMin).toBeGreaterThan(timeline[1].arrivalMin)
    expect(timeline[2].departMin).toBe(timeline[2].arrivalMin + timeline[2].stayMinutes)
  })

  it('buildBaseStopsFromTimeline 讀原始分鐘，不反解析顯示字串', () => {
    const places = lateNightPlaces()
    const timeline = computeDayTimeline(places, 2, 'transit', undefined, undefined, '22:00')
    const base = buildBaseStopsFromTimeline(places, timeline, 'transit')

    expect(base[0].baseStartMin).toBe(22 * 60)
    expect(base[1].baseStartMin).toBeGreaterThan(1440)
    expect(base[2].baseStartMin).toBeGreaterThan(base[1].baseStartMin)
  })

  it('跨午夜又鎖定時間的站不會冒出 1440 分鐘的假衝突', () => {
    const places = lateNightPlaces()
    const timeline = computeDayTimeline(places, 2, 'transit', undefined, undefined, '22:00')
    const base = buildBaseStopsFromTimeline(places, timeline, 'transit')

    // 第 3 站鎖定（例如居酒屋訂了位）
    const locked = computeDelayedSchedule(base, new Set([2]), {})
    expect(locked[2].conflictFromPrevMin ?? 0).toBe(0)

    // 鎖定與否的結果要一致
    const unlocked = computeDelayedSchedule(base, new Set(), {})
    expect(locked.map((s) => s.actualStartMin)).toEqual(unlocked.map((s) => s.actualStartMin))
  })

  it('「排到隔天凌晨」的提醒不會因為鎖定某一站就消失', () => {
    const places = lateNightPlaces()
    const timeline = computeDayTimeline(places, 2, 'transit', undefined, undefined, '22:00')
    const base = buildBaseStopsFromTimeline(places, timeline, 'transit')

    for (const lockedSet of [new Set<number>(), new Set([2])]) {
      const stops = computeDelayedSchedule(base, lockedSet, {})
      expect(stops[stops.length - 1].actualEndMin).toBeGreaterThanOrEqual(24 * 60)
      expect(alertsFor(places, stops).some((a) => a.id === 'too-late')).toBe(true)
    }
  })

  it('使用者刻意指定較早的開始時間仍算成真實衝突，不被當成跨日', () => {
    const places = [
      P('a', '展覽', 35.68, 139.76, 120),
      P('b', '訂位餐廳', 35.7, 139.78, 120, '知名餐廳')
    ]
    // 第 2 站指定 09:00，比照排的 11:30 之後還早 → 與前一站重疊
    const timeline = computeDayTimeline(places, 2, 'transit', undefined, undefined, undefined, {
      1: '09:00'
    })
    expect(timeline[1].arrivalMin).toBe(9 * 60)
    expect(timeline[1].gapMinutesBefore).toBeLessThan(0)

    const base = buildBaseStopsFromTimeline(places, timeline, 'transit')
    const stops = computeDelayedSchedule(base, new Set([1]), {})
    const conflict = stops[1].conflictFromPrevMin ?? 0
    // 真的有衝突，但是「前一站擠過來的那幾小時」，不是被誤加的一整天
    expect(conflict).toBeGreaterThan(0)
    expect(conflict).toBeLessThan(6 * 60)
  })
})

describe('跨午夜當天的即時進度', () => {
  it('晚上 23:00 還在第一站，不應該顯示成旅程已結束（含鎖定站）', () => {
    const places = lateNightPlaces()
    const timeline = computeDayTimeline(places, 2, 'transit', undefined, undefined, '22:00')
    const base = buildBaseStopsFromTimeline(places, timeline, 'transit')
    // 鎖定最後一站（訂位）：沒讀原始分鐘的話整天會被壓縮成凌晨結束
    const stops = computeDelayedSchedule(base, new Set([2]), {})

    const at2300 = evaluateLiveJourneyProgress(stops, 23 * 60)
    expect(at2300.status).toBe('at_stop')
    expect(at2300.currentStop?.place.name).toBe('晚餐')
  })
})

describe('出發前檢查的「排太晚」判定', () => {
  it('真的排到隔天凌晨才報，而且寫明是隔天', () => {
    const places = lateNightPlaces()
    const timeline = computeDayTimeline(places, 2, 'transit', undefined, undefined, '22:00')
    const issues = tripReadinessIssues({ days: [{ places, timeline }] } as never)
    const late = issues.find((i) => i.id === 'late-0')
    expect(late).toBeTruthy()
    expect(late?.title).toContain('隔天')
  })

  it('使用者指定較早的開始時間，不會被誤判成跨到隔天', () => {
    const places = [
      P('a', '展覽', 35.68, 139.76, 120),
      P('b', '訂位餐廳', 35.7, 139.78, 120, '知名餐廳')
    ]
    // 第 2 站指定 09:00（排在 09:30 開始的站之前）：這天其實上午就結束了
    const timeline = computeDayTimeline(places, 2, 'transit', undefined, undefined, undefined, {
      1: '09:00'
    })
    const issues = tripReadinessIssues({ days: [{ places, timeline }] } as never)
    expect(issues.some((i) => i.id.startsWith('late-'))).toBe(false)
  })
})
