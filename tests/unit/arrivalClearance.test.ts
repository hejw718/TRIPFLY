import { describe, expect, it } from 'vitest'
import { computeDayTimeline, defaultDayStartMin } from '~/utils/routeMath'
import { flightEventsForDay } from '~/utils/flightTimeline'
import type { Place } from '~/types/travel'

// 手動排、匯入的行程第一站常是飯店而不是機場：以前第一站從落地那一分鐘就開始
// （11:10 落地、11:10 已在飯店），機場到飯店、出關都不見了。
const place = (id: string, name: string, lat: number, lng: number, extra: Partial<Place> = {}): Place =>
  ({ id, name, lat, lng, category: '景點', summary: '', stayMinutes: 60, tags: [], ...extra }) as Place

const hotel = place('h', '沖繩飯店', 26.214, 127.68, { category: '住宿' as Place['category'] })
const sight = place('s', '國際通', 26.216, 127.69)
const airport = place('a', '那霸機場', 26.196, 127.646, { tags: ['機場'] })
const flight = { arrivalTime: '11:10' } as any

describe('抵達日第一站不是機場：先空出出關時間', () => {
  it('第一站是飯店：落地 + 60 分鐘才開始', () => {
    expect(defaultDayStartMin(1, flight, hotel)).toBe(12 * 60 + 10)
    const tl = computeDayTimeline([hotel, sight], 1, 'car', flight)
    expect(tl[0].arrivalTime).toBe('12:10')
  })
  it('第一站是機場：落地就到（機場站自己的停留就是通關），不重複加', () => {
    expect(defaultDayStartMin(1, flight, airport)).toBe(11 * 60 + 10)
    expect(computeDayTimeline([airport, hotel], 1, 'car', flight)[0].arrivalTime).toBe('11:10')
  })
  it('自己設了出發時間就照設定', () => {
    expect(computeDayTimeline([hotel, sight], 1, 'car', flight, undefined, '10:00')[0].arrivalTime).toBe('10:00')
  })
  it('其他天不受影響', () => {
    expect(defaultDayStartMin(2, flight, hotel)).toBe(9 * 60 + 30)
  })
  it('航班列寫出為什麼第一站晚一小時；第一站是機場就不寫', () => {
    expect(flightEventsForDay(flight, 1, 3, '沖繩', hotel)[0].note).toBe('落地後出關、領行李約 60 分鐘，12:10 起排第一站')
    expect(flightEventsForDay(flight, 1, 3, '沖繩', airport)[0].note).toBeUndefined()
  })
})
