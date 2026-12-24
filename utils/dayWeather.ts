// 天氣提醒：把挪威氣象局的逐時／逐 6 小時預報整理成「這天白天會不會下雨」，
// 會下雨就在行程提醒裡說，有戶外站時給「換室內」一鍵處理（調整今日裡的雨天換室內）。
// 預報大約只到 9–10 天後；超出範圍、資料不夠就不提醒，不猜。
import type { SanityAlert } from '~/utils/daySanityAlerts'

export interface ForecastPoint {
  /** 這段開始的時間（UTC ISO） */
  t: string
  temp?: number
  /** 這段的雨量（mm） */
  rainMm: number
  /** 這段多長：前兩天半是逐時，之後每 6 小時一筆 */
  hours: 1 | 6
}

/** 挪威氣象局 compact 回應 → 精簡的預報點（伺服器端用，只留需要的欄位） */
export function compactForecastPoints(json: unknown): ForecastPoint[] {
  const series = (json as { properties?: { timeseries?: unknown[] } })?.properties?.timeseries
  if (!Array.isArray(series)) return []
  const points: ForecastPoint[] = []
  for (const raw of series) {
    const item = raw as {
      time?: string
      data?: {
        instant?: { details?: { air_temperature?: number } }
        next_1_hours?: { details?: { precipitation_amount?: number } }
        next_6_hours?: { details?: { precipitation_amount?: number } }
      }
    }
    if (typeof item?.time !== 'string') continue
    const one = item.data?.next_1_hours?.details?.precipitation_amount
    const six = item.data?.next_6_hours?.details?.precipitation_amount
    const temp = item.data?.instant?.details?.air_temperature
    if (typeof one === 'number') points.push({ t: item.time, temp, rainMm: one, hours: 1 })
    else if (typeof six === 'number') points.push({ t: item.time, temp, rainMm: six, hours: 6 })
  }
  return points
}

export interface DayWeatherSummary {
  /** 白天（當地 08:00–21:00）總雨量 mm */
  rainMm: number
  minTemp?: number
  maxTemp?: number
}

const HOUR = 3600 * 1000
const DAY_START = 8
const DAY_END = 21

/** 某一天（當地日期 YYYY-MM-DD）白天的天氣；預報沒涵蓋到大部分白天就回 null */
export function summarizeDayWeather(points: ForecastPoint[], ymd: string, offsetHours: number): DayWeatherSummary | null {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const start = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), DAY_START) - offsetHours * HOUR
  const end = start + (DAY_END - DAY_START) * HOUR
  let rain = 0
  let covered = 0
  const temps: number[] = []
  for (const p of points) {
    const from = Date.parse(p.t)
    if (!Number.isFinite(from)) continue
    const to = from + p.hours * HOUR
    const overlap = Math.min(to, end) - Math.max(from, start)
    if (overlap <= 0) continue
    covered += overlap
    rain += p.rainMm * (overlap / (p.hours * HOUR))
    if (typeof p.temp === 'number' && from >= start && from < end) temps.push(p.temp)
  }
  if (covered < 0.7 * (end - start)) return null
  return {
    rainMm: Math.round(rain * 10) / 10,
    ...(temps.length ? { minTemp: Math.round(Math.min(...temps)), maxTemp: Math.round(Math.max(...temps)) } : {}),
  }
}

/** 白天雨量到這個量才提醒（小於 1 mm 多半是零星飄雨，不吵人） */
export const RAIN_ALERT_MM = 1

export const WEATHER_SOURCE = '天氣資料：挪威氣象局（MET Norway）'

/** 「雨量約 7 mm・3–5°C」：規劃器提醒與出門手冊共用 */
export function rainAmountText(summary: DayWeatherSummary): string {
  const temp =
    typeof summary.minTemp === 'number' && typeof summary.maxTemp === 'number'
      ? `・${summary.minTemp === summary.maxTemp ? summary.maxTemp : `${summary.minTemp}–${summary.maxTemp}`}°C`
      : ''
  return `雨量約 ${Math.max(1, Math.round(summary.rainMm))} mm${temp}`
}

/** 白天會下雨嗎（雨量到門檻） */
export function isRainyDay(summary: DayWeatherSummary | null): summary is DayWeatherSummary {
  return Boolean(summary && summary.rainMm >= RAIN_ALERT_MM)
}

/** 會下雨才回提醒；outdoorNames 是還沒標「雨天室內」、可以換成室內景點的站 */
export function rainAlert(summary: DayWeatherSummary | null, outdoorNames: string[]): SanityAlert | null {
  if (!isRainyDay(summary)) return null
  const items: NonNullable<SanityAlert['items']> = [
    { label: '白天', text: rainAmountText(summary) },
  ]
  if (outdoorNames.length) items.push({ label: '可換室內', text: outdoorNames.join('、') })
  return {
    id: 'weather-rain',
    level: 'warn',
    title: '這天預報會下雨',
    detail: '',
    items,
    tip: outdoorNames.length ? '可以一鍵換成室內景點' : '記得帶傘',
    ...(outdoorNames.length ? { action: { key: 'rain-swap' as const, label: '換室內' } } : {}),
    source: WEATHER_SOURCE,
  }
}

/** 出發日＋第幾天 → 當天日期 YYYY-MM-DD */
export function tripDayYmd(startDate: string | undefined, dayNumber: number): string | null {
  const m = startDate?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + Math.max(0, dayNumber - 1)))
  return d.toISOString().slice(0, 10)
}

/** 預報查得到的天數（挪威氣象局大約 9–10 天）：今天起算 0–9 天內才去查 */
export const FORECAST_DAYS = 9

export function isWithinForecast(ymd: string | null, now: Date = new Date()): boolean {
  if (!ymd) return false
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  const diff = (Date.parse(`${ymd}T00:00:00Z`) - today) / (24 * HOUR)
  return diff >= 0 && diff <= FORECAST_DAYS
}
