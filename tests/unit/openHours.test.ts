import { describe, expect, it } from 'vitest'
import {
  cleanOpenHours,
  formatOpenHoursLabel,
  isClosedOnWeekday,
  parseClosedWeekdays,
  summarizeWeekdayDescriptions,
} from '~/utils/openHours'

describe('英文／OSM 營業時間轉中文', () => {
  it('福岡市博物館格式：星期清單、範圍與最後入場', () => {
    const raw = 'Su, Tu–Th 09:30–17:00; Fr–Sa 09:30–20:00; "last admission: 16:30"'
    expect(cleanOpenHours(raw)).toBe(
      '週日、週二至週四 09:30–17:00；週五至週六 09:30–20:00；最後入場 16:30',
    )
    expect(formatOpenHoursLabel(raw)).toBe(
      '營業時間 週日、週二至週四 09:30–17:00；週五至週六 09:30–20:00；最後入場 16:30',
    )
  })

  it('OSM 公休與分段營業', () => {
    expect(cleanOpenHours('Mo-Fr 09:00-12:00,13:00-17:00; Sa 10:00-14:00; Su off')).toBe(
      '週一至週五 09:00–12:00、13:00–17:00；週六 10:00–14:00；週日公休',
    )
    expect(parseClosedWeekdays('Tu-Th off')).toEqual(['二', '三', '四'])
    expect(isClosedOnWeekday('Monday closed', '一')).toBe(true)
  })

  it('Google 英文逐日格式與 AM/PM', () => {
    expect(summarizeWeekdayDescriptions([
      'Monday: 9:00 AM – 5:00 PM',
      'Tuesday: 9:00 AM – 5:00 PM',
      'Wednesday: Closed',
    ])).toBe('週一 09:00–17:00；週二 09:00–17:00；週三公休')
    expect(summarizeWeekdayDescriptions([
      'Monday: Open 24 hours',
      'Tuesday: Open 24 hours',
    ])).toBe('24 小時營業')
  })

  it('其他英文格式：24/7、月份、假日、入住退房', () => {
    expect(cleanOpenHours('24/7')).toBe('24 小時營業')
    expect(cleanOpenHours('Jul-Aug: Mo-Su 09:00-20:00; PH off')).toBe(
      '7月至8月：週一至週日 09:00–20:00；國定假日公休',
    )
    expect(cleanOpenHours('Check-in 15:00 / Check-out 11:00')).toBe('入住 15:00／退房 11:00')
    expect(cleanOpenHours('Weekdays 10:00-18:00; Weekends 10:00-20:00')).toBe(
      '平日 10:00–18:00；週末 10:00–20:00',
    )
  })

  it('中文格式不被改壞', () => {
    expect(cleanOpenHours('09:30 - 17:00（週一公休，16:30 最後入場）')).toBe(
      '09:30–17:00（週一公休，16:30 最後入場）',
    )
    expect(formatOpenHoursLabel('週三公休')).toBe('週三公休')
  })
})
