import { describe, expect, it } from 'vitest'
import { AI_PROMPT_STYLE_BY_THEME, buildTripExportModel, formatTripAsAiImagePrompt, formatTripAsLineText } from '~/utils/tripExportModel'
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

describe('formatTripAsLineText：複製文字版行程（貼 LINE）', () => {
it('多天＋空天＋未填住宿＋附手冊連結', () => {
const text = formatTripAsLineText(
buildTripExportModel(threeDayState('2026-12-30')),
'https://tripfly.pages.dev/trip/abc'
)
expect(text).toContain('')
expect(text).toContain('2026-12-30～2027-01-01（共 3 天）')
expect(text).toContain('西面')
expect(text).toContain('（尚未安排站點）')
// 未填住宿：非最後一天明說，最後一天不寫
expect(text.split('今晚住：尚未填寫住宿').length - 1).toBe(2)
expect(text).toContain('完整行程看這裡：\nhttps://tripfly.pages.dev/trip/abc')
})

it('私人備註、費用、訂房人、電話、住宿備註都不進文字版；公開備註可以', () => {
const hotel = makePlace('hotel-1', 35.15, 129.05, { name: '測試飯店', category: '住宿'})
const state = makeState({
startDate: '2027-01-14',
customPlaces: [stopA, hotel],
hotels: [
{
id: 'stay-1',
place: hotel,
checkInDay: 1,
checkOutDay: 2,
note: '訂房確認碼 SECRETCODE'
}
],
privateNotes: {
note: '總費用 SECRETAMOUNT',
stopNotes: { 'custom-a': '電話 SECRETPHONE'},
hotelBookings: {
'stay-1': { booker: 'SECRETBOOKER', amount: '¥99,999', phone: '0900-SECRET'}
}
},
days: [
{
dayNumber: 1,
title: '',
placeIds: ['custom-a'],
stopNotes: { 0: '公開備註可以看'}
},
{ dayNumber: 2, title: '', placeIds: []}
]
} as never)
const text = formatTripAsLineText(buildTripExportModel(state))
expect(text).toContain('今晚住：測試飯店')
expect(text).toContain('公開備註可以看')
for (const secret of ['SECRETCODE', 'SECRETAMOUNT', 'SECRETPHONE', 'SECRETBOOKER', '¥99,999', '0900-SECRET']) {
expect(text).not.toContain(secret)
}
})

it('沒給手冊連結就不附連結段', () => {
const text = formatTripAsLineText(buildTripExportModel(threeDayState()))
expect(text).not.toContain('完整行程看這裡')
})
})

describe('只排當地的行程：匯出不提「尚未填寫住宿」、航班', () => {
  const localState = () => ({ ...threeDayState('2026-12-30'), tripKind: 'local' as const })

  it('model 標記 isLocal', () => {
    expect(buildTripExportModel(localState()).isLocal).toBe(true)
    expect(buildTripExportModel(threeDayState('2026-12-30')).isLocal).toBe(false)
  })

  it('LINE 文字不寫「今晚住：尚未填寫住宿」', () => {
    const text = formatTripAsLineText(buildTripExportModel(localState()))
    expect(text).not.toContain('今晚住')
    expect(text).toContain('西面')
  })

  it('AI 提示詞不寫住宿、不要航班卡片；一般行程照舊', () => {
    for (const theme of Object.keys(AI_PROMPT_STYLE_BY_THEME) as Array<keyof typeof AI_PROMPT_STYLE_BY_THEME>) {
      const local = formatTripAsAiImagePrompt(buildTripExportModel(localState()), theme)
      expect(local).not.toContain('住宿：')
      expect(local).not.toContain('航班卡片')
      expect(local).not.toContain('住宿資訊')
      const normal = formatTripAsAiImagePrompt(buildTripExportModel(threeDayState('2026-12-30')), theme)
      expect(normal).toContain('住宿：尚未指定（不要自己編飯店）')
    }
  })
})
