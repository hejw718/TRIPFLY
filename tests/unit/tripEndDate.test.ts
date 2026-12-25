import { describe, expect, it } from 'vitest'
import { addDaysToDateStr } from '~/utils/scheduleDelay'

describe('addDaysToDateStr：結束日與跨月跨年', () => {
  const endDate = (start: string, days: number) => addDaysToDateStr(start, Math.max(1, days) - 1)

  it('一天的行程，結束日就是出發日', () => {
    expect(endDate('2026-04-10', 1)).toBe('2026-04-10')
  })
  it('五天的行程結束在第五天，不是第六天', () => {
    expect(endDate('2026-04-10', 5)).toBe('2026-04-14')
  })
  it('跨月', () => {
    expect(endDate('2026-04-28', 5)).toBe('2026-05-02')
  })
  it('跨年', () => {
    expect(endDate('2026-12-29', 5)).toBe('2027-01-02')
  })
  it('閏年的二月', () => {
    expect(endDate('2028-02-26', 5)).toBe('2028-03-01')
    expect(addDaysToDateStr('2028-02-28', 1)).toBe('2028-02-29')
  })
  it('平年的二月沒有 29 號', () => {
    expect(addDaysToDateStr('2026-02-28', 1)).toBe('2026-03-01')
  })
  it('壞掉的日期回 null', () => {
    expect(addDaysToDateStr('', 1)).toBeNull()
    expect(addDaysToDateStr('2026-04', 1)).toBeNull()
    expect(addDaysToDateStr('not-a-date', 1)).toBeNull()
  })
})
