import { describe, expect, it } from 'vitest'
import { buildDaySanityAlerts, type DaySanityInput } from '~/utils/daySanityAlerts'
import { isColocatedByDesign } from '~/utils/stopPlacement'
import { makePlace } from './fixtures'

// 產生器會把「早餐：住宿附近找吃的」放在飯店座標上（你本來就還不知道要吃哪家），
// 於是那一段是 0 公里。健檢以前把它當成「還沒定位的手動站點」，
// 叫使用者去貼 Google Maps 連結——罵他沒做好一件他從來沒做過的事。
const hotel = makePlace('hotel-placeholder-tokyo', 35.6252, 139.7254, {
  name: '住宿（暫以五反田一帶出發）', category: '住宿區域', stayMinutes: 15,
})
const breakfast = makePlace('meal-breakfast-free-d5', 35.6252, 139.7254, {
  name: '早餐：住宿附近找吃的', category: '知名餐廳', stayMinutes: 45,
})
const manual = makePlace('manual-1', 35.6252, 139.7254, { name: '朋友推薦的店' })

const input = (places: typeof hotel[], zeroAt: number[]): DaySanityInput => ({
  places,
  stops: places.map((_, i) => ({ actualStartMin: 540 + i * 60, actualEndMin: 585 + i * 60 })),
  day: { dayNumber: 1 },
  totalDays: 3,
  seniors: 0,
  isReadonly: false,
  stayHours: '5',
  getStopDisplayName: (p) => p.name,
  getHoursConflict: () => null,
  getSegment: (i) => (zeroAt.includes(i) ? { distanceKm: 0, minutes: 0 } : { distanceKm: 3, minutes: 15 }),
  isHotelNode: (p) => p.category.includes('住宿'),
})
const ids = (places: typeof hotel[], zeroAt: number[]) =>
  buildDaySanityAlerts(input(places, zeroAt)).map((a) => a.id)

describe('刻意放在同一個座標的卡不算沒定位', () => {
  it('住宿卡接早餐卡：0 公里是對的，不警告', () => {
    expect(isColocatedByDesign(breakfast)).toBe(true)
    expect(isColocatedByDesign(hotel)).toBe(true)
    expect(ids([hotel, breakfast], [0])).not.toContain('unlocated')
  })
  it('真的沒定位的手動站點照樣警告', () => {
    expect(isColocatedByDesign(manual)).toBe(false)
    expect(ids([hotel, manual], [0])).toContain('unlocated')
  })
  it('午餐版（傍晚班機）也一樣', () => {
    const lunch = makePlace('meal-lunch-free-d3', 35.6252, 139.7254, { name: '午餐：住宿附近找吃的', category: '知名餐廳' })
    expect(isColocatedByDesign(lunch)).toBe(true)
  })
  it('名字像但 id 不是產生器給的，不放行', () => {
    expect(isColocatedByDesign({ id: 'custom-9', name: '早餐：住宿附近找吃的' })).toBe(false)
  })
})
