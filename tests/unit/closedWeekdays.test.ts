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

  it('只寫一個「休」：主時段算；附屬設施和每月一次不算每週公休', () => {
    expect(parseClosedWeekdays('08:30 - 14:00（週三、週日休）')).toEqual(['三', '日'])
    expect(parseClosedWeekdays('10:00 - 21:00（週三休）')).toEqual(['三'])
    expect(parseClosedWeekdays('境內自由參拜（交流館 09:00 - 17:00，週二休）')).toEqual([])
    expect(parseClosedWeekdays('07:00 - 20:00（每月第一個週一休）')).toEqual([])
    expect(parseClosedWeekdays('08:00 - 22:00（每月第 4 個週日休）')).toEqual([])
    expect(parseClosedWeekdays('10:00 - 22:00（每月第 2 個週二公休）')).toEqual([])
    expect(parseClosedWeekdays('08:00 - 18:00（週六、週日至 19:00，年中無休）')).toEqual([])
  })
})
