import { describe, expect, it } from 'vitest'
import { flightEventsForDay } from '~/utils/flightTimeline'

// 這個模組的註解寫著「沒填班號也沒填時間就不產生事件」，但條件被改成 if (true)，
// 於是只要有 flight 物件就會長出「時間待填」的航班列。
const days = (flight: any) =>
  [1, 4].flatMap((d) => flightEventsForDay(flight, d, 4, '東京'))

describe('航班列只在有東西可講時出現', () => {
  it('完全沒填就不產生', () => {
    expect(days({})).toEqual([])
  })
  it('有班號沒時間：仍然出現，寫「時間待填」', () => {
    const events = days({ outboundFlightNo: 'BR198' })
    expect(events).toHaveLength(1)
    expect(events[0].detail).toContain('待填')
  })
  it('新建行程表單問的兩個時間：各自是完整的一句話，沒有待填', () => {
    const events = days({ arrivalTime: '09:30', departureTime: '18:00' })
    expect(events.map((e) => e.detail)).toEqual(['09:30 抵達 東京', '18:00 東京 出發'])
    expect(events.some((e) => e.detail.includes('待填'))).toBe(false)
  })
})
