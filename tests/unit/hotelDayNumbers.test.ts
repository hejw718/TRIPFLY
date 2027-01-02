import { describe, expect, it } from 'vitest'
import { hotelDayNumbers, replaceHotelPlaceholdersOnDay } from '~/utils/dayEdits'

// 實際症狀：只上傳頭尾兩間飯店的訂房截圖，中途城市那幾晚也變成頭尾的飯店。
// 原因是填入飯店時不看入住範圍，直接把「每一天」的佔位卡都換成這一間，
// 第一間吃光所有佔位卡，第二間進來已經沒得換——即使截圖日期是對的、
// state.hotels 也記對了區間。
const days = [1, 2, 3, 4, 5, 6, 7]

describe('哪幾天該換成這間飯店', () => {
  it('頭尾飯店只蓋自己住的那幾天', () => {
    // 大阪 D1–D3、京都 D3–D5、大阪 D5–D7
    expect(hotelDayNumbers(days, 1, 3)).toEqual([1, 2, 3])
    expect(hotelDayNumbers(days, 3, 5)).toEqual([3, 4, 5])
    expect(hotelDayNumbers(days, 5, 7)).toEqual([5, 6, 7])
  })

  it('退房當天也算：早上人還在飯店，那天的時間軸要有它', () => {
    expect(hotelDayNumbers(days, 2, 4)).toContain(4)
  })

  it('截圖沒寫日期時呼叫端給整趟，行為跟以前一樣', () => {
    expect(hotelDayNumbers(days, 1, 7)).toEqual(days)
  })

  it('範圍超出行程天數也不會多出不存在的天', () => {
    expect(hotelDayNumbers(days, 5, 99)).toEqual([5, 6, 7])
    expect(hotelDayNumbers(days, -3, 2)).toEqual([1, 2])
  })

  it('範圍完全落在行程外就不換任何一天', () => {
    expect(hotelDayNumbers(days, 9, 12)).toEqual([])
  })

  it('兩間接力的飯店只在交接那天重疊', () => {
    const a = hotelDayNumbers(days, 1, 4)
    const b = hotelDayNumbers(days, 4, 7)
    expect(a.filter((d) => b.includes(d))).toEqual([4])
    expect([...new Set([...a, ...b])].sort((x, y) => x - y)).toEqual(days)
  })

  it('換飯店交接日：退房當天只換開頭，非第 1 天入住只換後面，中間京都補入時能完整接上', () => {
    const PH = 'placeholder-hotel'
    const isPh = (id: string) => id === PH
    // 7 天行程：D1 機場→住，D2–D6 住→景點→住，D7 住→機場
    let plan: string[][] = [
      ['airport', 's1', PH],
      [PH, 's2', PH],
      [PH, 's3', PH],
      [PH, 's4', PH],
      [PH, 's5', PH],
      [PH, 's6', PH],
      [PH, 'airport'],
    ]
    const applyStay = (checkIn: number, checkOut: number, id: string) => {
      plan = plan.map((ids, i) => replaceHotelPlaceholdersOnDay(ids, i + 1, checkIn, checkOut, isPh, id))
    }

    // 先匯入頭尾兩間大阪飯店（D1–D3 與 D5–D7）
    applyStay(1, 3, 'osaka-1')
    applyStay(5, 7, 'osaka-2')

    // D3 晚上（住京都）、D4 整天、D5 早上（從京都出發）都保留佔位卡
    expect(plan[2]).toEqual(['osaka-1', 's3', PH])
    expect(plan[3]).toEqual([PH, 's4', PH])
    expect(plan[4]).toEqual([PH, 's5', 'osaka-2'])

    // 之後再補京都飯店（D3–D5），交接日頭尾都能正確接上
    applyStay(3, 5, 'kyoto')
    expect(plan).toEqual([
      ['airport', 's1', 'osaka-1'],
      ['osaka-1', 's2', 'osaka-1'],
      ['osaka-1', 's3', 'kyoto'],
      ['kyoto', 's4', 'kyoto'],
      ['kyoto', 's5', 'osaka-2'],
      ['osaka-2', 's6', 'osaka-2'],
      ['osaka-2', 'airport'],
    ])
  })
})
