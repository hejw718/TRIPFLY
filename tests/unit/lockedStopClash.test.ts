import { describe, expect, it } from 'vitest'
import { checkTripBeforePublish } from '~/utils/publishChecks'
import { computeDayTimeline } from '~/utils/routeMath'
import { openHoursClash } from '~/utils/openHours'
import type { Place, PlannerState } from '~/types/travel'
import { makePlace } from './fixtures'

// 手動鎖定的站可以合法地比前一站早（「這家我要一開門就到」）。
// 以前的程式把顯示字串反解析回分鐘，再用「比前一站早就 +24 小時」自己還原跨日，
// 於是多加 1440／2880 分，把「還沒開門」算成「已經打烊」。
const shop = (id: string, name: string, lat: number, lng: number) =>
  makePlace(id, lat, lng, { name, stayMinutes: 90, openHours: '09:00 - 18:00' })

describe('手動鎖定比前一站早的時間', () => {
  const places: Place[] = [
    shop('a', '站A', 35.68, 139.76),
    shop('b', '站B', 35.69, 139.7),
    shop('c', '站C', 35.66, 139.73),
  ]

  it('時間軸給的分鐘不會被多加一天', () => {
    const timeline = computeDayTimeline(places, 1, 'transit', undefined, {}, '09:00', { 1: '08:00' })
    expect(timeline[1].arrivalTime).toBe('08:00')
    expect(timeline[1].arrivalMin).toBe(8 * 60)
    // 反解析顯示字串再自己還原會得到 1920（隔天 08:00），差整整一天
    expect(timeline[1].arrivalMin).not.toBe(8 * 60 + 24 * 60)
  })

  it('09:00 開門的店、鎖在 08:00 → 是「還沒開」不是「已打烊」', () => {
    expect(openHoursClash('09:00 - 18:00', 8 * 60, 9 * 60 + 30)?.kind).toBe('early')
    // 多加一天之後會變成 late，正好講反
    expect(openHoursClash('09:00 - 18:00', 8 * 60 + 1440, 9 * 60 + 30 + 1440)?.kind).toBe('late')
  })

  it('發布前檢查講「還沒開」，不是「已經關了」', () => {
    const state = {
      title: '測試', startDate: '2027-03-10', transportMode: 'transit',
      days: [{ dayNumber: 1, placeIds: ['a', 'b', 'c'], startTime: '09:00', stopStartOverrides: { 1: '08:00' } }],
    } as unknown as PlannerState
    const byId = new Map(places.map((p) => [p.id, p]))
    const issues = checkTripBeforePublish({ state, resolvePlace: (id) => byId.get(id) || null })
    // 只看營業時間那條結論。「趕不上站B 的 08:00」是另一個合法檢查，不在這題範圍。
    const hours = issues.filter((i) => i.message.includes('站B') && /就關了|才開/.test(i.message))
    // 多加一天時會變成「08:00 才到，但 18:00 就關了」；正確的是「08:00 就到，但 09:00 才開」
    expect(hours.map((i) => i.message.replace(/^Day \d+/, ''))).toEqual([
      '「站B」08:00 就到，但 09:00 才開',
    ])
  })
})
