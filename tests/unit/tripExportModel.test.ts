import { describe, expect, it } from 'vitest'
import { buildTripExportModel } from '~/utils/tripExportModel'
import { makePlace, makeState } from './fixtures'

// 用自訂景點，不依賴內建景點資料庫的內容變動
const stopA = makePlace('custom-a', 35.1578, 129.0593, { name: '西面' })
const stopB = makePlace('custom-b', 35.0979, 129.0307, { name: '南浦洞' })

function threeDayState(startDate?: string) {
  return makeState({
    startDate,
    customPlaces: [stopA, stopB],
    days: [
      { dayNumber: 1, title: '', placeIds: ['custom-a', 'custom-b'] },
      { dayNumber: 2, title: '', placeIds: ['custom-b'] },
      { dayNumber: 3, title: '', placeIds: [] }
    ]
  })
}

describe('buildTripExportModel：匯出用的行程 model', () => {
  it('有出發日期時，每天都有日期、ISO 日期與星期', () => {
    const model = buildTripExportModel(threeDayState('2026-12-30'))
    expect(model.days.map((d) => d.isoDate)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
    expect(model.days.map((d) => d.weekday)).toEqual(['三', '四', '五'])
    expect(model.days[0].dateLabel).toBe('12月30日 (三)')
  })

  it('沒有出發日期時，日期欄位是空字串', () => {
    const model = buildTripExportModel(threeDayState())
    for (const day of model.days) {
      expect(day.isoDate).toBe('')
      expect(day.weekday).toBe('')
      expect(day.dateLabel).toBe('')
    }
  })

  it('天數與預設標題', () => {
    const model = buildTripExportModel(threeDayState('2026-12-30'))
    expect(model.daysCount).toBe(3)
    expect(model.days.map((d) => d.dayNumber)).toEqual([1, 2, 3])
    expect(model.days[2].title).toBe('第 3 天')
  })

  it('交通方式標籤', () => {
    expect(buildTripExportModel(makeState({ transportMode: 'taxi' })).transportModeLabel).toBe('計程車')
    expect(buildTripExportModel(makeState({ transportMode: 'car' })).transportModeLabel).toBe('自駕')
    expect(buildTripExportModel(makeState({ transportMode: 'transit' })).transportModeLabel).toBe('大眾運輸')
  })
})
