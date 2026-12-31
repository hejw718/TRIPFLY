// STEP 4「行程準備好了沒」：整趟檢查，列出出發前還該處理的事，
// 沒有要處理的才說「行程準備完成」。各項附上要去的地方（哪一天、第二步）。
import type { FlightSchedule, HotelStayItem, Place } from '~/types/travel'
import { isAirportPlace } from '~/utils/routeMath'
import { hhmmToMinutes, minutesToHhmm } from '~/utils/scheduleDelay'
import { isSamePlace, isTrackableStop } from '~/utils/stopPlacement'

export interface ReadinessIssue {
  id: string
  /** fix：建議出發前處理；info：提醒，不影響「準備完成」 */
  level: 'fix' | 'info'
  title: string
  detail: string
  /** 點了要去哪：某一天的時間軸，或第二步（班機・住宿） */
  goTo: { step: 3; dayIndex: number } | { step: 2 }
}

export interface ReadinessDay {
  places: Place[]
  /** 與 places 同順序的抵達／離開時間（HH:MM，跨午夜會繞回 00:xx） */
  timeline: Array<{
    arrivalTime: string
    departTime: string
    /** computeDayTimeline 的未繞回分鐘；有的話優先採用 */
    departMin?: number
  }>
}

/** 最後一站在這之後才結束就算排太晚 */
export const LATE_END_MIN = 23 * 60

/** 第幾晚沒有住宿（第 n 晚＝Dn 晚上；最後一天回程不算）。第 2 步與第 4 步待確認清單共用 */
export function uncoveredHotelNights(dayCount: number, hotels: Pick<HotelStayItem, 'checkInDay' | 'checkOutDay'>[]): number[] {
  const out: number[] = []
  for (let night = 1; night <= Math.max(0, dayCount - 1); night++) {
    if (!hotels.some((h) => h.checkInDay <= night && night < h.checkOutDay)) out.push(night)
  }
  return out
}

/** 「D2 晚上還沒住宿」「D2–D4、D6 晚上還沒住宿」：連續的晚上合成一段 */
export function uncoveredNightsText(nights: number[]): string {
  if (nights.length === 0) return ''
  const ranges: string[] = []
  let from = nights[0]
  for (let i = 1; i <= nights.length; i++) {
    if (nights[i] === nights[i - 1] + 1) continue
    const to = nights[i - 1]
    ranges.push(from === to ? `D${from}` : `D${from}–D${to}`)
    from = nights[i]
  }
  return `${ranges.join('、')} 晚上還沒住宿`
}

/** 逐站把繞回午夜的時間接續起來，回傳每站離開時間（分鐘，可超過 1440） */
function unwrapDepartMinutes(timeline: ReadinessDay['timeline']): number[] {
  // computeDayTimeline 本來就握有未繞回的分鐘，有就直接用。
  // 下面的回推只看「時間有沒有變小」，會把使用者指定的較早開始時間
  // （例如第 2 站訂位 09:00、排在 11:30 的站之前）誤判成跨到隔天，
  // 讓早上就結束的一天跳出「排到隔天 11:00」。
  if (timeline.length > 0 && timeline.every((slot) => typeof slot.departMin === 'number')) {
    return timeline.map((slot) => slot.departMin as number)
  }
  const out: number[] = []
  let offset = 0
  let last = -1
  for (const slot of timeline) {
    let arrive = hhmmToMinutes(slot.arrivalTime) + offset
    if (arrive < last) {
      offset += 1440
      arrive += 1440
    }
    let depart = hhmmToMinutes(slot.departTime) + offset
    if (depart < arrive) {
      offset += 1440
      depart += 1440
    }
    out.push(depart)
    last = depart
  }
  return out
}

export function tripReadinessIssues(input: {
  days: ReadinessDay[]
  hotels: HotelStayItem[]
  flight?: FlightSchedule
  /** 當地路線（一日遊、Pass 路線）：不提醒住宿 */
  localRoute?: boolean
}): ReadinessIssue[] {
  const issues: ReadinessIssue[] = []
  const { days, hotels, flight } = input

  // 1. 同一個景點排了不只一次
  const seen: Array<{ place: Place; where: number[] }> = []
  days.forEach((day, dayIndex) => {
    for (const p of day.places) {
      if (!isTrackableStop(p)) continue
      const hit = seen.find((s) => isSamePlace(s.place, p))
      if (hit) hit.where.push(dayIndex)
      else seen.push({ place: p, where: [dayIndex] })
    }
  })
  for (const s of seen) {
    if (s.where.length < 2) continue
    const dayLabels = [...new Set(s.where.map((i) => `D${i + 1}`))]
    issues.push({
      id: `dup-${s.place.name}`,
      level: 'fix',
      title: `「${s.place.name}」排了 ${s.where.length} 次`,
      detail: dayLabels.length === 1 ? `都在 ${dayLabels[0]}，確認一下是不是重複加了。` : `在 ${dayLabels.join('、')}，確認一下是不是重複加了。`,
      goTo: { step: 3, dayIndex: s.where[s.where.length - 1] },
    })
  }

  // 2. 排到太晚（回程機場、紅眼班機等飛機不算）
  days.forEach((day, dayIndex) => {
    const departs = unwrapDepartMinutes(day.timeline)
    let lastIdx = day.places.length - 1
    while (lastIdx >= 0 && isAirportPlace(day.places[lastIdx])) lastIdx--
    if (lastIdx < 0 || departs[lastIdx] === undefined) return
    if (departs[lastIdx] < LATE_END_MIN) return
    issues.push({
      id: `late-${dayIndex}`,
      level: 'fix',
      title: `D${dayIndex + 1} 排到 ${departs[lastIdx] >= 1440 ? '隔天 ' : ''}${minutesToHhmm(departs[lastIdx])}`,
      detail: `最後一站「${day.places[lastIdx].name}」太晚了，可以挪到別天或刪掉。`,
      goTo: { step: 3, dayIndex },
    })
  })

  // 3. 有幾晚還沒住宿（第 n 晚＝D{n} 晚上，退房日當晚不算）
  const nights = input.localRoute ? 0 : days.length - 1
  if (nights > 0) {
    const uncovered = uncoveredHotelNights(nights + 1, hotels)
    if (uncovered.length === nights) {
      issues.push({
        id: 'no-hotel',
        level: 'fix',
        title: '還沒填住宿',
        detail: '現在先用市中心車站當每天的起點估路線，填了飯店交通時間才準。',
        goTo: { step: 2 },
      })
    } else if (uncovered.length) {
      issues.push({
        id: 'hotel-gap',
        level: 'fix',
        title: uncoveredNightsText(uncovered),
        detail: '回第二步調整飯店的入住、退房天數，或再加一間。',
        goTo: { step: 2 },
      })
    }
  }

  // 4. 班機只是預估時間
  if (flight && !flight.outboundFlightNo?.trim() && !flight.returnFlightNo?.trim()) {
    issues.push({
      id: 'flight-estimate',
      level: 'info',
      title: '班機時間是預估的',
      detail: '訂好機票後回第二步填班號和時間，也可以用訂位截圖自動填。',
      goTo: { step: 2 },
    })
  }

  return issues
}
