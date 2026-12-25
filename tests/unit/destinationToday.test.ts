import { describe, expect, it } from 'vitest'
import { getDestinationNow } from '~/utils/scheduleDelay'

/**
 * 首頁個人化帶、規劃器時間軸、出門手冊都要回答同一個問題：「今天是第幾天」。
 * 三個地方必須用同一個基準（目的地時區），不然同一趟行程會在兩個畫面顯示不同天數。
 */
describe('目的地時區的「今天」', () => {
  const deviceDateStr = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

  it('台北 23:30 的時候，東京已經是隔天', () => {
    const now = new Date('2026-04-10T15:30:00Z')
    expect(getDestinationNow('tokyo', now).dateStr).toBe('2026-04-11')
  })

  it('台北 08:00 的時候，東京還是同一天', () => {
    const now = new Date('2026-04-10T00:00:00Z')
    expect(getDestinationNow('tokyo', now).dateStr).toBe('2026-04-10')
  })

  it('首爾跟東京同時區，釜山也是', () => {
    const now = new Date('2026-04-10T15:30:00Z')
    expect(getDestinationNow('busan', now).dateStr).toBe(getDestinationNow('tokyo', now).dateStr)
  })

  it('回傳的時間字串跟日期是同一個時區算出來的', () => {
    const now = new Date('2026-04-10T15:30:00Z')
    const r = getDestinationNow('tokyo', now)
    expect(r.dateStr).toBe('2026-04-11')
    expect(r.hhmm).toBe('00:30')
    expect(r.minutes).toBe(30)
  })

  it('跨日那一刻，目的地日期會跟裝置日期不同（這就是分歧的來源）', () => {
    const now = new Date('2026-04-10T15:30:00Z')
    const dest = getDestinationNow('tokyo', now).dateStr
    expect(dest).toBe('2026-04-11')
    if (deviceDateStr(now) !== dest) {
      expect(dest > deviceDateStr(now)).toBe(true)
    }
  })
})
