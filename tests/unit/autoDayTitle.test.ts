import { describe, expect, it } from 'vitest'
import { autoDayTitle, dayTitleBody, shouldAutoRetitle } from '~/utils/autoDayTitle'
import { makePlace } from './fixtures'

const hotel = makePlace('h', 35.15, 129.05, { name: '住宿（暫以西面站出發）', category: '住宿區域' })
const sky = makePlace('s', 35.16, 129.16, { name: 'BUSAN X the SKY 觀景台' })
const park = makePlace('p', 35.16, 129.17, { name: '海雲台藍線公園（尾浦）' })
const food = makePlace('f', 35.16, 129.16, { name: '味贊王鹽烤肉（海雲台）', category: '知名餐廳' })

describe('autoDayTitle', () => {
  it('用當天前兩個景點，不算住宿和餐廳、去掉括號', () => {
    expect(autoDayTitle({ dayNumber: 2, totalDays: 5, places: [hotel, food, park, sky] })).toBe('第 2 天（海雲台藍線公園＋BUSAN X the SKY 觀景台）')
  })
  it('有航班時第一天講落地、最後一天講起飛', () => {
    const flight = { arrivalTime: '14:00', departureTime: '17:30' } as never
    expect(autoDayTitle({ dayNumber: 1, totalDays: 3, places: [sky], flight })).toBe('第 1 天（14:00 落地入境）')
    expect(autoDayTitle({ dayNumber: 3, totalDays: 3, places: [sky], flight })).toBe('第 3 天（17:30 返程起飛）')
    expect(autoDayTitle({ dayNumber: 2, totalDays: 3, places: [sky], flight })).toBe('第 2 天（BUSAN X the SKY 觀景台）')
  })
  it('沒有景點：用 fallback，再沒有就只寫天數', () => {
    expect(autoDayTitle({ dayNumber: 2, totalDays: 3, places: [hotel], fallback: '輕鬆慢遊' })).toBe('第 2 天（輕鬆慢遊）')
    expect(autoDayTitle({ dayNumber: 2, totalDays: 3, places: [hotel] })).toBe('第 2 天')
  })
})

describe('shouldAutoRetitle', () => {
  it('空白、系統預設、跟之前的自動標題一樣才換', () => {
    expect(shouldAutoRetitle('', '第 2 天（A）')).toBe(true)
    expect(shouldAutoRetitle('第 2 天', undefined)).toBe(true)
    expect(shouldAutoRetitle('第 4 天探索路線', undefined)).toBe(true)
    expect(shouldAutoRetitle('第 4 天（複製自 D2）', undefined)).toBe(true)
    expect(shouldAutoRetitle('第 2 天（A＋B）', '第 2 天（A＋B）')).toBe(true)
  })
  it('使用者自己取的不換，就算長得像自動標題', () => {
    expect(shouldAutoRetitle('海雲台看海', '第 2 天（A＋B）')).toBe(false)
    expect(shouldAutoRetitle('第 2 天（京都賞楓）', '第 2 天（A＋B）')).toBe(false)
  })
})

describe('dayTitleBody', () => {
  it('頁首只顯示內容', () => {
    expect(dayTitleBody('第 2 天（海雲台＋廣安里）')).toBe('海雲台＋廣安里')
    expect(dayTitleBody('第 1 天（14:00 落地入境）')).toBe('14:00 落地入境')
    expect(dayTitleBody('第 3 天')).toBe('')
    expect(dayTitleBody('海雲台看海')).toBe('海雲台看海')
    expect(dayTitleBody(undefined)).toBe('')
  })
})
