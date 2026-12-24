import { describe, expect, it } from 'vitest'
import {
  compactForecastPoints,
  isWithinForecast,
  isRainyDay,
  rainAlert,
  rainAmountText,
  summarizeDayWeather,
  tripDayYmd,
  type ForecastPoint,
} from '~/utils/dayWeather'

// 釜山 UTC+9：當地 12/26 08:00–21:00 ＝ UTC 12/25 23:00 – 12/26 12:00
const hourly = (startUtc: string, n: number, rain: (i: number) => number, temp = 5): ForecastPoint[] =>
  Array.from({ length: n }, (_, i) => ({
    t: new Date(Date.parse(startUtc) + i * 3600e3).toISOString(),
    temp: temp + (i % 3),
    rainMm: rain(i),
    hours: 1 as const,
  }))

describe('compactForecastPoints', () => {
  it('逐時有 next_1_hours 用逐時，後面只有 6 小時的用 6 小時，都沒有的丟掉', () => {
    const pts = compactForecastPoints({
      properties: {
        timeseries: [
          { time: '2026-12-25T00:00:00Z', data: { instant: { details: { air_temperature: 3 } }, next_1_hours: { details: { precipitation_amount: 0.4 } }, next_6_hours: { details: { precipitation_amount: 2 } } } },
          { time: '2026-12-28T06:00:00Z', data: { instant: { details: { air_temperature: 1 } }, next_6_hours: { details: { precipitation_amount: 3 } } } },
          { time: '2027-01-03T00:00:00Z', data: { instant: { details: { air_temperature: 0 } } } },
        ],
      },
    })
    expect(pts).toEqual([
      { t: '2026-12-25T00:00:00Z', temp: 3, rainMm: 0.4, hours: 1 },
      { t: '2026-12-28T06:00:00Z', temp: 1, rainMm: 3, hours: 6 },
    ])
    expect(compactForecastPoints(null)).toEqual([])
  })
})

describe('summarizeDayWeather', () => {
  it('只算當地白天的雨量和氣溫', () => {
    // 從 UTC 12/25 20:00 起 24 小時，每小時 0.5 mm；白天 13 小時 → 6.5 mm
    const pts = hourly('2026-12-25T20:00:00Z', 24, () => 0.5)
    const s = summarizeDayWeather(pts, '2026-12-26', 9)
    expect(s?.rainMm).toBe(6.5)
    expect(s?.minTemp).toBe(5)
    expect(s?.maxTemp).toBe(7)
  })
  it('6 小時一筆的照重疊比例分', () => {
    const pts: ForecastPoint[] = ['2026-12-25T18:00:00Z', '2026-12-26T00:00:00Z', '2026-12-26T06:00:00Z', '2026-12-26T12:00:00Z'].map((t) => ({ t, rainMm: 6, hours: 6 }))
    // 白天 UTC 23:00–12:00：第一筆重疊 1 小時（1 mm）、第二、三筆整段（12 mm）
    expect(summarizeDayWeather(pts, '2026-12-26', 9)?.rainMm).toBe(13)
  })
  it('預報沒涵蓋大部分白天就不回答', () => {
    expect(summarizeDayWeather(hourly('2026-12-26T06:00:00Z', 6, () => 1), '2026-12-26', 9)).toBeNull()
    expect(summarizeDayWeather([], '2026-12-26', 9)).toBeNull()
  })
})

describe('rainAlert', () => {
  it('雨量不到 1 mm 不提醒', () => {
    expect(rainAlert({ rainMm: 0.6 }, ['海雲台'])).toBeNull()
    expect(rainAlert(null, [])).toBeNull()
  })
  it('有可換的站：列出來並給換室內按鈕，附資料出處', () => {
    const a = rainAlert({ rainMm: 6.5, minTemp: 5, maxTemp: 7 }, ['海雲台藍線公園', '甘川洞'])!
    expect(a.title).toBe('這天預報會下雨')
    expect(a.items).toEqual([
      { label: '白天', text: '雨量約 7 mm・5–7°C' },
      { label: '可換室內', text: '海雲台藍線公園、甘川洞' },
    ])
    expect(a.tip).toBe('可以一鍵換成室內景點')
    expect(a.action).toEqual({ key: 'rain-swap', label: '換室內' })
    expect(a.source).toContain('挪威氣象局')
  })
  it('都是室內站：只提醒帶傘', () => {
    const a = rainAlert({ rainMm: 2 }, [])!
    expect(a.tip).toBe('記得帶傘')
    expect(a.action).toBeUndefined()
    expect(a.items).toEqual([{ label: '白天', text: '雨量約 2 mm' }])
  })
})

describe('手冊用的文字', () => {
  it('到 1 mm 才算下雨；雨量與氣溫文字跟規劃器同一套', () => {
    expect(isRainyDay({ rainMm: 0.9 })).toBe(false)
    expect(isRainyDay(null)).toBe(false)
    expect(isRainyDay({ rainMm: 1 })).toBe(true)
    expect(rainAmountText({ rainMm: 6.5, minTemp: 4, maxTemp: 4 })).toBe('雨量約 7 mm・4°C')
  })
})

describe('日期', () => {
  it('出發日＋第幾天，跨月跨年', () => {
    expect(tripDayYmd('2026-12-30', 3)).toBe('2027-01-01')
    expect(tripDayYmd(undefined, 1)).toBeNull()
  })
  it('今天起 0–9 天內才查', () => {
    const now = new Date(2026, 11, 24, 15)
    expect(isWithinForecast('2026-12-24', now)).toBe(true)
    expect(isWithinForecast('2027-01-02', now)).toBe(true)
    expect(isWithinForecast('2027-01-03', now)).toBe(false)
    expect(isWithinForecast('2026-12-23', now)).toBe(false)
  })
})
