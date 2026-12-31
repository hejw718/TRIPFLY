// 航班事件併入當日時間序：公開頁／規劃器／出門手冊共用。
// 只顯示作者真的填的時間，不推算、不拿示範航班充當；
// 航班不是景點站，不計入站數，視覺上與站點區隔（飛機圖示＋航班標籤）。
import type { FlightSchedule } from '~/types/travel'
import { AIRPORT_ARRIVAL_BUFFER_MINUTES } from '~/utils/routeMath'

export interface FlightTimelineEvent {
  id: 'flight-outbound' | 'flight-return'
  kind: 'outbound' | 'return'
  /** 排序用分鐘數（出發優先，其次抵達；都沒填時去程排最前、回程排最後） */
  sortMin: number
  departTime?: string
  arriveTime?: string
  airline?: string
  flightNo?: string
  fromLabel: string
  toLabel: string
  title: string
  detail: string
  /** 回程才有：最晚到機場時間（起飛前 2.5 小時） */
  deadlineText?: string
}

export function isHhmm(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim())
}

export function toMin(hhmm?: string): number {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return NaN
  const [h, m] = hhmm.trim().split(':').map(Number)
  return h * 60 + m
}

function formatMin(total: number): string {
  const normalized = ((Math.round(total) % 1440) + 1440) % 1440
  return `${String(Math.floor(normalized / 60)).padStart(2, '0')}:${String(normalized % 60).padStart(2, '0')}`
}

function label(name?: string, code?: string, fallback = ''): string {
  const n = (name || '').trim()
  const c = (code || '').trim()
  if (n && c && !n.includes(c)) return `${n} ${c}`
  return n || c || fallback
}

/**
 * 某一天要插入時間序的航班事件：
 * - 第 1 天：去程（台灣出發 → 當地抵達）
 * - 最後一天：回程（當地出發 → 台灣抵達），單日快閃同一天兩段都在
 * 沒填班號也沒填時間就不產生事件。
 */
export function flightEventsForDay(
  flight: FlightSchedule | undefined,
  dayNumber: number,
  totalDays: number,
  cityName?: string
): FlightTimelineEvent[] {
  if (!flight) return []
  const events: FlightTimelineEvent[] = []
  // 多城市（東京＋京阪神）：去程抵達第一城、回程從第二城出發
  const [arriveCity, leaveCity = arriveCity] = (cityName || '').trim().split('＋')

  if (dayNumber === 1) {
    const departTime = isHhmm(flight.outboundDepartTime) ? flight.outboundDepartTime : undefined
    const arriveTime = isHhmm(flight.arrivalTime) ? flight.arrivalTime : undefined
    // 時間與班號都沒有就不產生事件（見上面的註解）。有班號沒時間的人要看到
    // 「時間待填」那一行，所以班號也算數。
    if (departTime || arriveTime || flight.outboundFlightNo?.trim() || flight.outboundAirline?.trim()) {
      const fromLabel = label(flight.outboundFromName, flight.outboundFromCode, '桃園')
      const toLabel = label(flight.outboundToName, flight.outboundToCode, arriveCity || '目的地')
      const parts: string[] = []
      if (departTime) parts.push(`${departTime} ${fromLabel} 出發`)
      if (arriveTime) parts.push(`${arriveTime} 抵達 ${toLabel}`)
      events.push({
        id: 'flight-outbound',
        kind: 'outbound',
        sortMin: departTime ? toMin(departTime) : arriveTime ? toMin(arriveTime) : -1,
        departTime,
        arriveTime,
        airline: flight.outboundAirline?.trim() || undefined,
        flightNo: flight.outboundFlightNo?.trim() || undefined,
        fromLabel,
        toLabel,
        title: '去程航班',
        detail: parts.length ? parts.join(' → ') : '時間待填（訂好班機後補上）'
      })
    }
  }

  if (dayNumber === totalDays) {
    const departTime = isHhmm(flight.departureTime) ? flight.departureTime : undefined
    const arriveTime = isHhmm(flight.returnArrivalTime) ? flight.returnArrivalTime : undefined
    if (departTime || arriveTime || flight.returnFlightNo?.trim() || flight.returnAirline?.trim()) {
      const fromLabel = label(flight.returnFromName, flight.returnFromCode, leaveCity || '目的地')
      const toLabel = label(flight.returnToName, flight.returnToCode, '桃園')
      const parts: string[] = []
      if (departTime) parts.push(`${departTime} ${fromLabel} 出發`)
      if (arriveTime) parts.push(`${arriveTime} 抵達 ${toLabel}`)
      events.push({
        id: 'flight-return',
        kind: 'return',
        sortMin: departTime ? toMin(departTime) : arriveTime ? toMin(arriveTime) : 24 * 60,
        departTime,
        arriveTime,
        airline: flight.returnAirline?.trim() || flight.outboundAirline?.trim() || undefined,
        flightNo: flight.returnFlightNo?.trim() || undefined,
        fromLabel,
        toLabel,
        title: '回程航班',
        detail: parts.length ? parts.join(' → ') : '時間待填（訂好班機後補上）',
        deadlineText: departTime
          ? `${formatMin(toMin(departTime) - AIRPORT_ARRIVAL_BUFFER_MINUTES)} 前要到機場`
          : undefined
      })
    }
  }

  return events.sort((a, b) => a.sortMin - b.sortMin)
}
