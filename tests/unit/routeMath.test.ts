import { describe, expect, it } from 'vitest'
import {
  computeDayTimeline,
  describeSegmentShort,
  estimateTravelMinutes,
  formatMinutesToTime,
  formatTripDayDate,
  sanitizeSegmentMinutes,
  segmentDistanceSuffix,
  tripDayDateString
} from '~/utils/routeMath'
import { makePlace } from './fixtures'

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

// 釜山市區三個點，彼此相距數公里
const seomyeon = makePlace('t-seomyeon', 35.1578, 129.0593, { stayMinutes: 90 })
const nampo = makePlace('t-nampo', 35.0979, 129.0307, { stayMinutes: 60 })
const haeundae = makePlace('t-haeundae', 35.1587, 129.1604, { stayMinutes: 120 })

describe('formatTripDayDate／tripDayDateString：每天的日期', () => {
  it('第 1 天就是出發日', () => {
    expect(tripDayDateString('2026-12-14', 1)).toBe('2026-12-14')
    expect(formatTripDayDate('2026-12-14', 1)).toEqual({ shortLabel: '12月14日 (一)', weekdayChar: '一', month: 12 })
  })

  it('跨月、跨年都算對', () => {
    expect(tripDayDateString('2026-12-30', 3)).toBe('2027-01-01')
    expect(formatTripDayDate('2026-12-30', 3)?.weekdayChar).toBe('五')
  })

  it('閏年 2 月 29 日', () => {
    expect(tripDayDateString('2028-02-28', 2)).toBe('2028-02-29')
  })

  it('沒有日期或格式錯誤時回傳 null', () => {
    expect(tripDayDateString(undefined, 1)).toBeNull()
    expect(formatTripDayDate('', 1)).toBeNull()
    expect(formatTripDayDate('2026/12/14', 1)).toBeNull()
  })
})

describe('formatMinutesToTime', () => {
  it('分鐘轉 HH:MM', () => {
    expect(formatMinutesToTime(9 * 60 + 5)).toBe('09:05')
    expect(formatMinutesToTime(0)).toBe('00:00')
  })
})

describe('sanitizeSegmentMinutes：擋掉不合理的移動分鐘數', () => {
  it('合理的分鐘數原樣保留', () => {
    expect(sanitizeSegmentMinutes(30, 10, 'transit')).toEqual({ minutes: 30, corrected: false })
  })

  it('快到不可能的分鐘數會被拉到速度上限', () => {
    // 90 公里開車 5 分鐘不可能，上限 90km/h → 至少 60 分鐘
    expect(sanitizeSegmentMinutes(5, 90, 'car')).toEqual({ minutes: 60, corrected: true })
  })

  it('計程車和自駕用同一個速度上限', () => {
    expect(sanitizeSegmentMinutes(5, 90, 'taxi')).toEqual(sanitizeSegmentMinutes(5, 90, 'car'))
  })

  it('負數或非數字回傳 0', () => {
    expect(sanitizeSegmentMinutes(-5, 10, 'walk').minutes).toBe(0)
    expect(sanitizeSegmentMinutes(Number.NaN, 10, 'walk').minutes).toBe(0)
  })
})

describe('estimateTravelMinutes', () => {
  it('座標異常時回傳待確認的上限估算', () => {
    const bad = makePlace('bad', 0, 0)
    const result = estimateTravelMinutes(bad, nampo, 'transit')
    expect(result.isCapped).toBe(true)
    expect(result.isVerified).toBe(false)
  })

  it('熊本→長崎跨城段寫明路線，不只寫大眾運輸', () => {
    const kumamoto = makePlace('kyushu-jr-kumamoto', 32.7897, 130.6888, { name: 'JR 熊本站' })
    const nagasaki = makePlace('kyushu-jr-nagasaki', 32.7523, 129.8692, { name: 'JR 長崎站' })
    const result = estimateTravelMinutes(kumamoto, nagasaki, 'transit')
    expect(result.minutes).toBe(106)
    expect(result.modeLabel).toContain('熊本→長崎')
    expect(result.modeLabel).toContain('西九州新幹線')
  })

  it('同一段的距離不隨交通方式改變', () => {
    const transit = estimateTravelMinutes(seomyeon, haeundae, 'transit')
    const car = estimateTravelMinutes(seomyeon, haeundae, 'car')
    expect(transit.distanceKm).toBeGreaterThan(0)
    expect(car.distanceKm).toBeCloseTo(transit.distanceKm, 5)
  })
})

describe('computeDayTimeline：當天時間軸', () => {
  it('沒有站點回傳空陣列', () => {
    expect(computeDayTimeline([], 2, 'transit')).toEqual([])
  })

  it('第 2 天以後預設 09:30 出發，離開時間 = 抵達 + 停留', () => {
    const timeline = computeDayTimeline([seomyeon, nampo, haeundae], 2, 'transit')
    expect(timeline).toHaveLength(3)
    expect(timeline[0].arrivalTime).toBe('09:30')
    timeline.forEach((item, i) => {
      expect(toMin(item.departTime) - toMin(item.arrivalTime)).toBe(item.stayMinutes)
      if (i > 0) expect(toMin(item.arrivalTime)).toBeGreaterThan(toMin(timeline[i - 1].departTime))
    })
    expect(timeline[0].stayMinutes).toBe(90)
  })

  it('自訂出發時間與停留覆寫', () => {
    const timeline = computeDayTimeline([seomyeon, nampo], 2, 'transit', undefined, { 0: 30 }, '08:00')
    expect(timeline[0].arrivalTime).toBe('08:00')
    expect(timeline[0].departTime).toBe('08:30')
  })

  it('指定開始時間會蓋過推算，差額記成空檔', () => {
    const timeline = computeDayTimeline([seomyeon, nampo], 2, 'transit', undefined, undefined, undefined, { 1: '15:00' })
    expect(timeline[1].arrivalTime).toBe('15:00')
    expect(timeline[1].gapMinutesBefore).toBeGreaterThan(0)
  })

  it('單段改計程車時照道路估，和單段改自駕一樣', () => {
    const places = [seomyeon, haeundae]
    const taxi = computeDayTimeline(places, 2, 'transit', undefined, undefined, undefined, undefined, { 0: { mode: 'taxi' } })
    const car = computeDayTimeline(places, 2, 'transit', undefined, undefined, undefined, undefined, { 0: { mode: 'car' } })
    expect(taxi[1].arrivalTime).toBe(car[1].arrivalTime)
  })

  it('全程計程車和全程自駕時間軸一樣', () => {
    const places = [seomyeon, nampo, haeundae]
    expect(computeDayTimeline(places, 2, 'taxi')).toEqual(computeDayTimeline(places, 2, 'car'))
  })

  it('單段指定移動分鐘數會被採用', () => {
    const timeline = computeDayTimeline([seomyeon, nampo], 2, 'transit', undefined, undefined, undefined, undefined, { 0: { minutes: 40 } })
    expect(toMin(timeline[1].arrivalTime) - toMin(timeline[0].departTime)).toBe(40)
  })

  it('交通段後的緩衝空檔加在下一站前面', () => {
    const base = computeDayTimeline([seomyeon, nampo], 2, 'transit', undefined, undefined, undefined, undefined, { 0: { minutes: 40 } })
    const withBuffer = computeDayTimeline([seomyeon, nampo], 2, 'transit', undefined, undefined, undefined, undefined, { 0: { minutes: 40, bufferMinutes: 15 } })
    expect(toMin(withBuffer[1].arrivalTime) - toMin(base[1].arrivalTime)).toBe(15)
    expect(withBuffer[1].gapMinutesBefore).toBe(15)
  })
})

describe('describeSegmentShort', () => {
  it('只留交通方式、時間、距離，估算時加「約」', () => {
    expect(describeSegmentShort({ modeLabel: '計程車（估算）', minutes: 14, distanceKm: 3.24 })).toBe(
      '計程車・約 14 分鐘・3.2 公里'
    )
  })
  it('已驗證不加「約」，步行可達改成步行，斜線換成「或」', () => {
    expect(describeSegmentShort({ modeLabel: '步行可達', minutes: 6, isVerified: true })).toBe('步行・6 分鐘')
    expect(describeSegmentShort({ modeLabel: '公車／計程車', minutes: 0, distanceKm: null })).toBe('公車 或 計程車')
  })
  it('includeDistance: false 時距離要留給呼叫端自己排版', () => {
    // 手冊時間軸那一行在 390px 放不下，距離得能單獨藏起來
    expect(
      describeSegmentShort({ modeLabel: '計程車（估算）', minutes: 14, distanceKm: 3.24, includeDistance: false })
    ).toBe('計程車・約 14 分鐘')
    // 沒給 includeDistance 時維持原本行為，其他呼叫端不受影響
    expect(describeSegmentShort({ modeLabel: '計程車（估算）', minutes: 14, distanceKm: 3.24 })).toBe(
      '計程車・約 14 分鐘・3.2 公里'
    )
  })
})

describe('segmentDistanceSuffix', () => {
  it('帶前置「・」，沒有距離就回空字串', () => {
    expect(segmentDistanceSuffix(3.24)).toBe('・3.2 公里')
    expect(segmentDistanceSuffix(0)).toBe('')
    expect(segmentDistanceSuffix(null)).toBe('')
    expect(segmentDistanceSuffix(undefined)).toBe('')
  })
  it('接回 describeSegmentShort 要跟原本的整句一字不差', () => {
    const input = { modeLabel: '計程車（估算）', minutes: 14, distanceKm: 3.24 }
    expect(describeSegmentShort({ ...input, includeDistance: false }) + segmentDistanceSuffix(input.distanceKm)).toBe(
      describeSegmentShort(input)
    )
  })
})
