import { describe, expect, it } from 'vitest'
import { isClosedOnWeekday, parseClosedWeekdays } from '~/utils/openHours'

describe('公休星期解析', () => {
  it('多天公休每個日子都判定（首里そば案例）', () => {
    const h = '11:30 - 14:00（賣完就收，週四、週日公休）'
    expect(parseClosedWeekdays(h)).toEqual(['四', '日'])
    expect(isClosedOnWeekday(h, '四')).toBe(true)
    expect(isClosedOnWeekday(h, '日')).toBe(true)
    expect(isClosedOnWeekday(h, '五')).toBe(false)
  })
  it('單天公休維持原行為', () => {
    expect(parseClosedWeekdays('09:00 - 17:00（週一公休）')).toEqual(['一'])
    expect(isClosedOnWeekday('09:00 - 17:00（週一公休）', '一')).toBe(true)
  })
  it('星期寫法與不確定寫法', () => {
    expect(parseClosedWeekdays('星期二、星期三公休')).toEqual(['二', '三'])
    expect(parseClosedWeekdays('週四可能公休，出發前確認')).toEqual([])
    expect(parseClosedWeekdays('09:00 - 17:00')).toEqual([])
  })
})
