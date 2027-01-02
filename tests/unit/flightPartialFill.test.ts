import { describe, expect, it } from 'vitest'
import { computeDayTimeline, defaultDayStartMin, evaluateDayFlightWindow } from '~/utils/routeMath'
import { getPlacesByCity } from '~/data/places'
import type { FlightSchedule, Place } from '~/types/travel'

// 表單的「去程大概抵達」有「還沒決定」這個選項，所以填了班號、時間沒選是正常路徑。
// 原本 parseTimeToMinutes 第一行就 timeStr.split()，這種狀態會讓整個規劃器 500。
const places = () => [getPlacesByCity('okinawa' as never).find((p) => p.id === 'okinawa-kokusai-dori')!] as Place[]

describe('班機只填一半', () => {
  const partial: Array<[string, Partial<FlightSchedule>]> = [
    ['空物件', {}],
    ['只有去程班號', { outboundFlightNo: 'BR112' }],
    ['只有回程班號', { returnFlightNo: 'BR111' }],
    ['只有回程時間', { departureTime: '14:00' }],
    ['班號都有、時間都沒有', { outboundFlightNo: 'BR112', returnFlightNo: 'BR111' }]
  ]

  it.each(partial)('%s 不會讓時間軸爆掉', (_n, flight) => {
    expect(() => computeDayTimeline(places(), 1, 'transit', flight as FlightSchedule)).not.toThrow()
  })

  it.each(partial)('%s 第一天照一般時間出發，不假裝落地', (_n, flight) => {
    // 沒有落地時間就不該推算落地，09:30 是一般的出發時間
    expect(defaultDayStartMin(1, flight as FlightSchedule)).toBe(9 * 60 + 30)
  })

  it('有落地時間才按落地算', () => {
    const f = { arrivalTime: '19:30' } as FlightSchedule
    expect(defaultDayStartMin(1, f)).toBe(19 * 60 + 30)
  })

  it('完全沒有班機資料跟以前一樣', () => {
    expect(defaultDayStartMin(1, undefined)).toBe(9 * 60 + 30)
    expect(defaultDayStartMin(2, { arrivalTime: '19:30' } as FlightSchedule)).toBe(9 * 60 + 30)
  })

  it('只填班號沒填時間時，頂部班機檢核不啟用，也不會印出 undefined', () => {
    const onlyNo = { outboundFlightNo: 'BR112', returnFlightNo: 'BR111' } as FlightSchedule
    expect(evaluateDayFlightWindow(1, 4, places(), 'transit', onlyNo).active).toBe(false)
    expect(evaluateDayFlightWindow(4, 4, places(), 'transit', onlyNo).active).toBe(false)
    expect(evaluateDayFlightWindow(1, 1, places(), 'transit', onlyNo).active).toBe(false)
  })

  it('單日行程只填回程時間時只顯示回程檢核，不印出 undefined 落地', () => {
    const res = evaluateDayFlightWindow(1, 1, places(), 'transit', { departureTime: '18:00' } as FlightSchedule)
    expect(res.active).toBe(true)
    expect(res.roleLabel).toBe('回程班機 18:00 起飛')
    expect(res.roleLabel).not.toContain('undefined')
    expect(res.timelineText).not.toContain('undefined')
  })

  it('多日行程只填回程時間時，第一天不啟用、最後一天正常檢核', () => {
    const f = { departureTime: '18:00' } as FlightSchedule
    expect(evaluateDayFlightWindow(1, 4, places(), 'transit', f).active).toBe(false)
    const last = evaluateDayFlightWindow(4, 4, places(), 'transit', f)
    expect(last.active).toBe(true)
    expect(last.roleLabel).toBe('回程班機 18:00 起飛')
  })
})
