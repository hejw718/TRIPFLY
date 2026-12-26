import { describe, expect, it } from 'vitest'
import { buildDaySanityAlerts, type DaySanityInput } from '~/utils/daySanityAlerts'
import { makePlace } from './fixtures'

// 東京 D2 富士五湖：8 站裡 2 餐、總停留 6.3 小時，移動卻有 6.7 小時。
// 問題不是站數，是「為了待 30 分鐘走 50 分鐘過去」。
const hotel = makePlace('hotel-placeholder-tokyo', 35.69, 139.70, { name: '住宿（暫以新宿西口一帶出發）', category: '住宿區域', stayMinutes: 15 })
const spot = (i: number, name: string) => makePlace(`s${i}`, 35.5 + i * 0.01, 138.7 + i * 0.01, { name, category: '景點' })

function input(places: ReturnType<typeof spot>[], segs: number[], stays: number[], stayHours = '6.3'): DaySanityInput {
  let t = 8 * 60 + 30
  const stops = places.map((_, i) => {
    if (i > 0) t += segs[i - 1]
    const start = t
    t += stays[i]
    return { actualStartMin: start, actualEndMin: t }
  })
  return {
    places, stops, day: { dayNumber: 2 }, totalDays: 5, seniors: 0, isReadonly: false, stayHours,
    getStopDisplayName: (p) => p.name, getHoursConflict: () => null,
    getSegment: (i) => (segs[i] == null ? null : { distanceKm: segs[i] / 10, minutes: segs[i] }),
    isHotelNode: (p) => p.category === '住宿區域',
  } as DaySanityInput
}
const find = (inp: DaySanityInput) => buildDaySanityAlerts(inp).find((a) => a.id === 'overpacked')

describe('走得比待得久的站', () => {
  const places = [hotel, spot(1, '道之驛'), spot(2, '餐廳'), spot(3, '忍野八海'), spot(4, '山中湖'), spot(5, '大石公園')]

  it('三站以上不划算就點名最糟的兩站', () => {
    const a = find(input(places, [130, 35, 50, 45, 51], [15, 30, 60, 30, 30, 40]))
    expect(a?.title).toBe('有 3 站路上花的時間比待在那裡還多')
    expect(a?.detail).toContain('「忍野八海」走 50 分鐘、待 30 分鐘')
    expect(a?.detail).toContain('「山中湖」走 45 分鐘、待 30 分鐘')
  })

  it('從住宿出發的第一段不算：刪掉第一站也省不下那段換宿車程', () => {
    const a = find(input(places, [130, 35, 50, 45, 51], [15, 30, 60, 30, 30, 40]))
    expect(a?.detail).not.toContain('道之驛')
  })

  it('只有兩站不划算就不吵', () => {
    expect(find(input(places, [130, 35, 50, 20, 20], [15, 30, 60, 30, 60, 60]))).toBeUndefined()
  })

  it('站很多但每站都待得比車程久：不警告（站數本身不是問題）', () => {
    const many = [hotel, ...Array.from({ length: 8 }, (_, i) => spot(i + 1, `站${i + 1}`))]
    expect(find(input(many, [20, 10, 10, 10, 10, 10, 10, 10], [15, ...Array(8).fill(60)]))).toBeUndefined()
  })

  it('總停留超過 12 小時另外提醒，跟站數無關', () => {
    const ids = buildDaySanityAlerts(input(places, [130, 35, 10, 10, 10], [15, 60, 60, 60, 60, 60], '12.5')).map((a) => a.id)
    expect(ids).toContain('overlong')
    expect(ids).not.toContain('overpacked')
  })
})
