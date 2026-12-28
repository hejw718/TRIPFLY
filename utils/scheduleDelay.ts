import type { CityId, Place, SegmentOverride } from '~/types/travel'
import { estimateTravelMinutes, formatDurationZh, isAirportPlace, sanitizeSegmentMinutes } from '~/utils/routeMath'
import {
  BUILTIN_DESTINATION_PROFILES,
  getDestinationTimezoneInfo
} from '~/utils/destination'

export interface BaseScheduleStop {
  index: number
  place: Place
  baseStartMin: number // 原訂開始（當天 00:00 起的分鐘數）
  stayMinutes: number // 原訂停留分鐘數（絕不自動縮短）
  travelToNextMinutes: number // 到下一站的移動分鐘數
}

export interface ComputedDelayStop extends BaseScheduleStop {
  actualStartMin: number
  actualEndMin: number
  baseEndMin: number
  delayAddedMin: number // 實際增加的分鐘數（> 0 代表有順延）
  isLocked: boolean
  manualDelayMin: number // 使用者在此站按下的累積延誤分鐘
  conflictWithNextMin: number // 若影響到下一個固定行程，重疊的分鐘數（> 0 代表衝突）
  conflictFromPrevMin: number // 若被前一站推擠撞到此固定行程，重疊分鐘數
}

export interface DelayPersistenceState {
  lockedIndices: number[]
  manualDelays: Record<number, number>
}

export function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => Number(n) || 0)
  return h * 60 + m
}

export function minutesToHhmm(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440
  const h = Math.floor(normalized / 60)
  const m = normalized % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

// 站點停留標籤：首站機場那段時間是入境＋前往市區，不是「待在機場玩」,
// 所以不寫「停留」，改寫「入境」；末站機場是等回程飛機，寫「在機場等飛機」，
// 而且不寫分鐘——那段任意切出來的停留分鐘（例如 90 分）對旅客沒有意義，
// 真正的等待總時長由 airportWaitSummary 在該站下方講一次。
// 其他站維持「停留」。
export function stopStayLabel(
  place: Place,
  index: number,
  stayMinutes: number,
  totalStops?: number,
  hasReturnFlightSummary?: boolean,
  dayNumber?: number
): string {
  // 入境只在抵達日（第 1 天）首站機場；其他天的首站車站／機場只是停留
  if (index === 0 && (dayNumber === undefined || dayNumber === 1) && isAirportPlace(place)) return `入境約 ${formatDurationZh(stayMinutes)}`
  if (
    typeof totalStops === 'number' &&
    totalStops > 1 &&
    index === totalStops - 1 &&
    isAirportPlace(place)
  ) {
    return hasReturnFlightSummary
      ? '在機場等飛機'
      : `在機場等飛機 ${formatDurationZh(stayMinutes)}`
  }
  return `待 ${formatDurationZh(stayMinutes)}`
}

// 取得目的地時區資訊（日本與韓國皆為 UTC+9）
// 注意：自訂目的地請用 getDestinationTimezoneFor，勿直接用此函式，
// 否則紐西蘭等非日韓目的地會被誤算成 UTC+9。
export function getDestinationTimezone(cityId: CityId): {
  offsetHours: number
  iana: string
  label: string
} {
  const builtin = BUILTIN_DESTINATION_PROFILES[cityId]
  return {
    offsetHours: 9,
    iana: builtin.iana,
    label: builtin.country === '韓國' ? '韓國當地時間 (UTC+9)' : '日本當地時間 (UTC+9)'
  }
}

/**
 * 目的地時區（含自訂目的地解析）：自訂已解析 → 該地 IANA 時區
 * （依日期算日光節約，例如紐西蘭 3 月為 UTC+13）；自訂解析不到 →
 * 回傳 null，呼叫端顯示「待確認」，絕不退回釜山 UTC+9。
 */
export function getDestinationTimezoneFor(
  cityId: CityId,
  customDestination?: string | null,
  date: Date = new Date()
): { offsetHours: number | null; iana: string | null; label: string } {
  const info = getDestinationTimezoneInfo(cityId, customDestination, date)
  return { offsetHours: info.offsetHours, iana: info.iana, label: info.label }
}

// 依照旅遊當地時區取得「現在時間（當天分鐘數與 HH:MM）」，不受手機所在地時區影響
export function getDestinationNow(
  cityId: CityId,
  now: Date = new Date(),
  customDestination?: string | null
): {
  minutes: number
  hhmm: string
  dateStr: string
  tzLabel: string
} {
  const tz = getDestinationTimezoneFor(cityId, customDestination, now)
  // 時區解析不到（自訂目的地名稱查無）：無法換算當地時間，回傳 UTC 並標示待確認
  const offsetHours = tz.offsetHours ?? 0
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000
  const destDate = new Date(utcMs + offsetHours * 3600000)
  const hours = destDate.getHours()
  const mins = destDate.getMinutes()
  const yyyy = destDate.getFullYear()
  const mm = String(destDate.getMonth() + 1).padStart(2, '0')
  const dd = String(destDate.getDate()).padStart(2, '0')
  return {
    minutes: hours * 60 + mins,
    hhmm: `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`,
    dateStr: `${yyyy}-${mm}-${dd}`,
    tzLabel: tz.label
  }
}

/**
 * 行程延誤順延與固定鎖定核心演算法：
 * 1. 已鎖定（固定）的行程一律維持原訂時間（baseStartMin ~ baseEndMin），絕不修改或縮短停留時間。
 * 2. 可調整的行程：actualStart = max(baseStart + manualDelay, 前一站 actualEnd + 前一站移動時間)。
 * 3. 若前一站實際結束 + 移動時間 > 下一固定行程的 baseStart：標記時間衝突（conflictWithNextMin / conflictFromPrevMin），
 *    但固定行程維持原訂時間，且固定行程「之後」的行程重新以固定行程的結束時間計算，有需要才順延，不一律累加。
 */
export function computeDelayedSchedule(
  baseStops: BaseScheduleStop[],
  lockedSet: Set<number>,
  manualDelays: Record<number, number>
): ComputedDelayStop[] {
  const result: ComputedDelayStop[] = []

  for (let i = 0; i < baseStops.length; i++) {
    const stop = baseStops[i]
    const isLocked = lockedSet.has(i)
    const manualDelayMin = isLocked ? 0 : Math.max(0, manualDelays[i] || 0)
    const baseEndMin = stop.baseStartMin + stop.stayMinutes

    let actualStartMin = stop.baseStartMin
    let conflictFromPrevMin = 0

    if (i === 0) {
      actualStartMin = isLocked ? stop.baseStartMin : stop.baseStartMin + manualDelayMin
    } else {
      const prev = result[i - 1]
      const earliestFromPrev = prev.actualEndMin + prev.travelToNextMinutes

      if (isLocked) {
        // 固定行程維持原訂時間；若前一站推擠過來則記錄衝突分鐘數
        actualStartMin = stop.baseStartMin
        if (earliestFromPrev > stop.baseStartMin) {
          conflictFromPrevMin = earliestFromPrev - stop.baseStartMin
          prev.conflictWithNextMin = conflictFromPrevMin
        }
      } else {
        // 可調整行程：取「原訂＋本站手動延誤」與「前站結束＋移動時間」較晚者
        actualStartMin = Math.max(stop.baseStartMin + manualDelayMin, earliestFromPrev)
      }
    }

    const actualEndMin = actualStartMin + stop.stayMinutes
    const delayAddedMin = Math.max(0, actualStartMin - stop.baseStartMin)

    result.push({
      ...stop,
      actualStartMin,
      actualEndMin,
      baseEndMin,
      delayAddedMin,
      isLocked,
      manualDelayMin,
      conflictWithNextMin: 0,
      conflictFromPrevMin
    })
  }

  return result
}

// 輔助：從景點陣列與 timeline 建立 BaseScheduleStop[]
export function buildBaseStopsFromTimeline(
  places: Place[],
  timeline: Array<{
    arrivalTime: string
    departTime: string
    stayMinutes: number
    /** computeDayTimeline 的未繞回分鐘；跨午夜時才有正確的日偏移 */
    arrivalMin?: number
  }>,
  transportMode: 'transit' | 'car' | 'taxi',
  segmentOverrides?: Record<number, SegmentOverride>
): BaseScheduleStop[] {
  return places.map((place, idx) => {
    const slot = timeline[idx]
    const next = places[idx + 1]
    // 段覆寫（手動分鐘／指定方式）優先，跟 computeDayTimeline 同一規則；
    // 只用公式估會把使用者填的火車時刻推晚、假裝晚到
    const segOv = segmentOverrides?.[idx]
    const travelToNextMinutes = !next
      ? 0
      : typeof segOv?.minutes === 'number' && segOv.minutes >= 0
        ? sanitizeSegmentMinutes(
            segOv.minutes,
            estimateTravelMinutes(place, next, segOv.mode && segOv.mode !== 'walk' ? segOv.mode : 'transit').distanceKm,
            segOv.mode || transportMode
          ).minutes
        : estimateTravelMinutes(place, next, segOv?.mode && segOv.mode !== 'walk' ? segOv.mode : transportMode).minutes
    return {
      index: idx,
      place,
      // 讀未繞回的分鐘，否則跨午夜的站會被讀成凌晨的小數值：
      // 鎖定站會算出 1440 分鐘的假衝突，「排到隔天凌晨」的提醒也會消失
      baseStartMin: slot
        ? typeof slot.arrivalMin === 'number'
          ? slot.arrivalMin
          : hhmmToMinutes(slot.arrivalTime)
        : 9 * 60 + idx * 120,
      stayMinutes: slot ? slot.stayMinutes : place.stayMinutes || 60,
      travelToNextMinutes
    }
  })
}

export interface LiveProgressSnapshot {
  status: 'before_trip' | 'at_stop' | 'in_transit' | 'after_trip'
  currentStop: ComputedDelayStop | null
  nextStop: ComputedDelayStop | null
  latestDepartMin: number | null
  minutesUntilLatestDepart: number | null // 剩餘幾分鐘（< 10 提醒，<= 0 表示已到或已超過出發時間）
  progressRatio: number // 0..1 供手繪地圖小頭像定位（整數代表在某站，小數代表在兩站移動中）
  avatarStopIndex: number // 浮點索引，例如 1.0 代表在第 2 站，1.5 代表在第 2 → 第 3 站途中
}

/**
 * 計算「目前預計所在站點」、「下一站」、「最晚幾點要出發・還剩幾分鐘」與手繪地圖小頭像位置
 */
export function evaluateLiveJourneyProgress(
  stops: ComputedDelayStop[],
  currentMinutes: number
): LiveProgressSnapshot {
  if (stops.length === 0) {
    return {
      status: 'before_trip',
      currentStop: null,
      nextStop: null,
      latestDepartMin: null,
      minutesUntilLatestDepart: null,
      progressRatio: 0,
      avatarStopIndex: 0
    }
  }

  const first = stops[0]
  const last = stops[stops.length - 1]

  // 尚未到達第一站
  if (currentMinutes < first.actualStartMin) {
    const remain = first.actualStartMin - currentMinutes
    return {
      status: 'before_trip',
      currentStop: null,
      nextStop: first,
      latestDepartMin: first.actualStartMin,
      minutesUntilLatestDepart: remain,
      progressRatio: 0,
      avatarStopIndex: 0
    }
  }

  // 旅程已結束
  if (currentMinutes > last.actualEndMin) {
    return {
      status: 'after_trip',
      currentStop: last,
      nextStop: null,
      latestDepartMin: null,
      minutesUntilLatestDepart: null,
      progressRatio: 1,
      avatarStopIndex: stops.length - 1
    }
  }

  // 逐站判斷目前在站內停留，或在兩站移動途中
  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i]
    const next = stops[i + 1] || null

    if (currentMinutes >= stop.actualStartMin && currentMinutes <= stop.actualEndMin) {
      const latestDepartMin = next
        ? next.actualStartMin - stop.travelToNextMinutes
        : null
      const minutesUntilLatestDepart =
        latestDepartMin !== null ? latestDepartMin - currentMinutes : null

      return {
        status: 'at_stop',
        currentStop: stop,
        nextStop: next,
        latestDepartMin,
        minutesUntilLatestDepart,
        progressRatio: stops.length > 1 ? i / (stops.length - 1) : 0,
        avatarStopIndex: i
      }
    }

    if (next && currentMinutes > stop.actualEndMin && currentMinutes < next.actualStartMin) {
      const span = Math.max(1, next.actualStartMin - stop.actualEndMin)
      const frac = Math.min(0.95, Math.max(0.05, (currentMinutes - stop.actualEndMin) / span))
      const latestDepartMin = next.actualStartMin - stop.travelToNextMinutes
      return {
        status: 'in_transit',
        currentStop: stop,
        nextStop: next,
        latestDepartMin,
        minutesUntilLatestDepart: latestDepartMin - currentMinutes,
        progressRatio: (i + frac) / Math.max(1, stops.length - 1),
        avatarStopIndex: i + frac
      }
    }
  }

  return {
    status: 'after_trip',
    currentStop: last,
    nextStop: null,
    latestDepartMin: null,
    minutesUntilLatestDepart: null,
    progressRatio: 1,
    avatarStopIndex: stops.length - 1
  }
}

// 瀏覽器 localStorage 讀寫（延誤與鎖定狀態持久化，重新整理不消失）
export function loadDelayStateFromStorage(storageKey: string): DelayPersistenceState {
  if (!import.meta.client) return { lockedIndices: [], manualDelays: {} }
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return { lockedIndices: [], manualDelays: {} }
    const parsed = JSON.parse(raw)
    return {
      lockedIndices: Array.isArray(parsed?.lockedIndices) ? parsed.lockedIndices : [],
      manualDelays:
        parsed?.manualDelays && typeof parsed.manualDelays === 'object'
          ? parsed.manualDelays
          : {}
    }
  } catch {
    return { lockedIndices: [], manualDelays: {} }
  }
}

export function saveDelayStateToStorage(
  storageKey: string,
  state: DelayPersistenceState
): void {
  if (!import.meta.client) return
  try {
    localStorage.setItem(storageKey, JSON.stringify(state))
  } catch {
    // 略過儲存配額例外
  }
}

export type JourneyPhase = 'before_trip' | 'during_trip' | 'after_trip' | 'unknown'

export interface JourneyDateContext {
  phase: JourneyPhase
  /** 正在看的這一天日期 YYYY-MM-DD（沒填出發日為 null） */
  dayDateStr: string | null
  /** 距出發還有幾天（出發前 >0，今天出發 0，之後為負） */
  daysUntilStart: number | null
  /** 正在看的這一天是否就是目的地今天 */
  isDayToday: boolean
  /** 正在看的這一天是否已過去（整趟可能還在進行） */
  isDayPast: boolean
  /** 正在看的這一天是否還沒到 */
  isDayFuture: boolean
}

export function dateStrToUtcDay(dateStr: string): number | null {
  const parts = dateStr.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
  return Math.round(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000)
}

export function addDaysToDateStr(dateStr: string, days: number): string | null {
  const parts = dateStr.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days))
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(d.getUTCDate()).padStart(2, '0')
  return `${d.getUTCFullYear()}-${mm}-${dd}`
}

/**
 * 先比日期、再比時刻：未來出發的行程不能因為「現在幾點已過最後一站」
 * 就被顯示成旅程完成。startDate 未填時 phase=unknown，呼叫端維持舊的時刻判斷。
 */
export function resolveJourneyDateContext(input: {
  startDate?: string | null
  dayNumber: number
  totalDays: number
  todayDateStr: string
}): JourneyDateContext {
  const { startDate, dayNumber, totalDays, todayDateStr } = input
  if (!startDate) {
    return {
      phase: 'unknown',
      dayDateStr: null,
      daysUntilStart: null,
      isDayToday: false,
      isDayPast: false,
      isDayFuture: false
    }
  }
  const dayDateStr = addDaysToDateStr(startDate, Math.max(0, dayNumber - 1))
  const endDateStr = addDaysToDateStr(startDate, Math.max(0, totalDays - 1))
  const startDay = dateStrToUtcDay(startDate)
  const todayDay = dateStrToUtcDay(todayDateStr)
  const viewedDay = dayDateStr ? dateStrToUtcDay(dayDateStr) : null
  const endDay = endDateStr ? dateStrToUtcDay(endDateStr) : null
  if (startDay === null || todayDay === null || viewedDay === null || endDay === null) {
    return {
      phase: 'unknown',
      dayDateStr,
      daysUntilStart: null,
      isDayToday: false,
      isDayPast: false,
      isDayFuture: false
    }
  }
  const phase: JourneyPhase =
    todayDay < startDay ? 'before_trip' : todayDay > endDay ? 'after_trip' : 'during_trip'
  return {
    phase,
    dayDateStr,
    daysUntilStart: startDay - todayDay,
    isDayToday: viewedDay === todayDay,
    isDayPast: viewedDay < todayDay,
    isDayFuture: viewedDay > todayDay
  }
}

/**
 * 依日期階段修正時刻進度：
 * - 還沒出發／看的是未來某天 → before_trip（第一站、進度 0）
 * - 整趟已結束／看的是過去某天 → after_trip（最後一站、進度 1）
 * - 今天 → 照時刻判斷
 * 預覽模式（使用者拉時間滑桿）不受日期限制，照滑桿時刻顯示。
 */
export function evaluateJourneyProgressForDate(
  stops: ComputedDelayStop[],
  currentMinutes: number,
  context: JourneyDateContext,
  isPreviewMode = false
): LiveProgressSnapshot {
  if (isPreviewMode || context.phase === 'unknown' || stops.length === 0) {
    return evaluateLiveJourneyProgress(stops, currentMinutes)
  }
  if (context.phase === 'before_trip' || context.isDayFuture) {
    const first = stops[0]
    return {
      status: 'before_trip',
      currentStop: null,
      nextStop: first,
      latestDepartMin: first.actualStartMin,
      minutesUntilLatestDepart: null,
      progressRatio: 0,
      avatarStopIndex: 0
    }
  }
  if (context.phase === 'after_trip' || context.isDayPast) {
    const last = stops[stops.length - 1]
    return {
      status: 'after_trip',
      currentStop: last,
      nextStop: null,
      latestDepartMin: null,
      minutesUntilLatestDepart: null,
      progressRatio: 1,
      avatarStopIndex: stops.length - 1
    }
  }
  return evaluateLiveJourneyProgress(stops, currentMinutes)
}
