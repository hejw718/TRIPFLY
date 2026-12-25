// 發布前自動檢查（2026-12-23 定案）：品質把關不靠人眼。
// 生成器、發布流程、測試共用同一套規則；訊息寫人話，error 擋下需確認、warn 提醒。
import type { Place, PlannerState } from '~/types/travel'
import {
  computeDayTimeline,
  estimateTravelMinutes,
  formatTripDayDate,
  inferStopMealLabel,
  isAirportPlace,
  isHotelPlace,
  isThemeParkPlace,
  PARK_QUEUE_EARLY_MIN,
} from '~/utils/routeMath'
import { resolveSegmentDisplay } from '~/utils/segmentDisplay'
import { isClosedOnWeekday, isKoreanMonthlyClosedStore, openHoursClash } from '~/utils/openHours'
import { timeSlotWarning } from '~/utils/timeSlot'
import { minutesToHhmm } from '~/utils/scheduleDelay'

export interface PublishCheckIssue {
  level: 'error' | 'warn'
  dayNumber?: number
  message: string
}

export interface PublishCheckInput {
  state: Pick<PlannerState, 'title' | 'days' | 'startDate' | 'transportMode' | 'flight' | 'tripKind' | 'generationNotes'>
  /** 解析站點（規劃器傳 resolvePlaceById＋名稱覆寫；測試傳假資料） */
  resolvePlace: (placeId: string, dayNumber: number, stopIdx: number) => Place | null
  /** 發布表單文字（標題外）：一句話心得、風格標籤 */
  publishTexts?: string[]
}

const BANNED_WORDS = ['推薦住宿', '分潤', '我做的', '我排行程', '我有回饋']
const GENERIC_MEAL_RE = /自己找|就近找吃的|當地找吃的|附近找吃的|自理$|餐廳資料不足/
const ENGLISH_HOURS_RE = /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun|Mo|Tu|We|Th|Fr|Sa|Su)\b\s*[-–—,]|\b\d{1,2}:\d{2}\s*(AM|PM)\b/i
const PRIVATE_RE = /待分攤|訂房者|到店付|線上刷卡|刷卡|確認碼|訂單編號/

function hhmmToMin(t: string): number {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || '')
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN
}

export function checkTripBeforePublish(input: PublishCheckInput): PublishCheckIssue[] {
  const { state } = input
  const issues: PublishCheckIssue[] = []
  const totalDays = state.days.length

  // 必去沒排入：生成時已明說的提醒還沒處理，發布前再點一次
  for (const note of state.generationNotes || []) {
    issues.push({ level: 'warn', message: `必去站點提醒還沒處理：${note}` })
  }

  // 第二層：發布文字禁用詞與私人資訊
  for (const text of [state.title, ...(input.publishTexts || [])]) {
    if (!text) continue
    for (const word of BANNED_WORDS) {
      if (text.includes(word)) issues.push({ level: 'error', message: `公開文字出現禁用詞「${word}」，改掉再發布` })
    }
    if (PRIVATE_RE.test(text)) issues.push({ level: 'error', message: '公開文字疑似含私人資訊（訂房／付款／確認碼），拿掉再發布' })
  }

  state.days.forEach((day) => {
    const dayNumber = day.dayNumber || 1
    const places = day.placeIds.map((id, idx) => {
      const base = input.resolvePlace(id, dayNumber, idx)
      const customName = day.stopNameOverrides?.[idx]?.trim()
      return base && customName ? { ...base, name: customName } : base
    })
    const resolved = places.filter((p): p is Place => !!p)
    const sights = resolved.filter((p) => !isHotelPlace(p) && !isAirportPlace(p))
    const isFullDay = state.tripKind === 'local' || (dayNumber > 1 && dayNumber < totalDays)

    // 空白天
    if (isFullDay && sights.length === 0) {
      issues.push({ level: 'error', dayNumber, message: `Day ${dayNumber} 是空白天，沒有排任何站點` })
      return
    }

    // 重複站（住宿進出不算）
    const seen = new Map<string, number>()
    for (const p of sights) seen.set(p.id, (seen.get(p.id) || 0) + 1)
    for (const [id, count] of seen) {
      if (count > 1) {
        const name = sights.find((p) => p.id === id)?.name || id
        issues.push({ level: 'error', dayNumber, message: `Day ${dayNumber}「${name}」重複排了 ${count} 次` })
      }
    }

    const timeline = computeDayTimeline(
      resolved,
      dayNumber,
      day.transportMode || state.transportMode,
      state.flight,
      day.stayOverrides,
      day.startTime,
      day.stopStartOverrides,
      day.segmentOverrides,
    )
    const dateInfo = formatTripDayDate(state.startDate, dayNumber)
    let dayOffset = 0
    let lastMin = -1
    const monotonic = (min: number) => {
      if (min + dayOffset < lastMin) dayOffset += 24 * 60
      lastMin = min + dayOffset
      return lastMin
    }
    const starts: number[] = []
    const ends: number[] = []
    timeline.forEach((t) => {
      starts.push(monotonic(hhmmToMin(t.arrivalTime)))
      ends.push(monotonic(hhmmToMin(t.departTime)))
    })

    resolved.forEach((place, idx) => {
      const start = starts[idx]
      const end = ends[idx]
      if (!Number.isFinite(start) || !Number.isFinite(end)) return

      // 時間矛盾：結束比開始早
      if (end < start) {
        issues.push({ level: 'error', dayNumber, message: `Day ${dayNumber}「${place.name}」時間矛盾：${minutesToHhmm(start)} 開始卻 ${minutesToHhmm(end)} 結束` })
      }
      // 指定開始時間趕不上（空檔為負）
      const gap = timeline[idx]?.gapMinutesBefore
      if (idx > 0 && typeof gap === 'number' && gap < -5 && day.stopStartOverrides?.[idx]) {
        issues.push({ level: 'error', dayNumber, message: `Day ${dayNumber} 趕不上「${place.name}」的 ${day.stopStartOverrides[idx]}，照前面的排法會晚到` })
      }

      if (isHotelPlace(place) || isAirportPlace(place)) return

      // 營業時間（含季節）與公休
      const clash = openHoursClash(place.openHours, start, end, dateInfo?.month)
      if (clash?.kind === 'late') {
        issues.push({ level: 'error', dayNumber, message: `Day ${dayNumber}「${place.name}」${minutesToHhmm(start)} 才到，但 ${minutesToHhmm(clash.closeMin)} 就關了` })
      } else if (clash?.kind === 'early') {
        // 主題樂園開園前到場排隊是正常排法（迪士尼 08:30 到排 09:00 開園），不警告
        const parkQueue = isThemeParkPlace(place) && clash.openMin - start <= PARK_QUEUE_EARLY_MIN
        if (!parkQueue) {
          issues.push({ level: 'warn', dayNumber, message: `Day ${dayNumber}「${place.name}」${minutesToHhmm(start)} 就到，但 ${minutesToHhmm(clash.openMin)} 才開` })
        }
      } else {
        const slot = timeSlotWarning(place, start)
        if (slot) issues.push({ level: 'warn', dayNumber, message: `Day ${dayNumber}「${place.name}」${slot}` })
      }
      if ((place.openHours || '').includes('已歇業')) {
        issues.push({ level: 'error', dayNumber, message: `Day ${dayNumber}「${place.name}」已歇業，換一站再發布` })
      } else if (dateInfo?.weekdayChar && !isKoreanMonthlyClosedStore(place.name) && isClosedOnWeekday(place.openHours, dateInfo.weekdayChar)) {
        issues.push({ level: 'error', dayNumber, message: `Day ${dayNumber} 是週${dateInfo.weekdayChar}，「${place.name}」當日公休` })
      }
      // 季節限定站排在閉院月份
      if (place.openMonths?.length && dateInfo?.month && !place.openMonths.includes(dateInfo.month)) {
        issues.push({ level: 'error', dayNumber, message: `Day ${dayNumber}「${place.name}」${dateInfo.month} 月不開放（只在 ${place.openMonths.join('、')} 月）` })
      }

      // 第二層：英文營業時間、禁用詞、私人資訊
      if (ENGLISH_HOURS_RE.test(place.openHours || '')) {
        issues.push({ level: 'warn', dayNumber, message: `Day ${dayNumber}「${place.name}」營業時間還是英文寫法，公開頁會看不懂` })
      }
      const noteText = `${place.summary || ''} ${day.stopNotes?.[idx] || ''}`
      for (const word of BANNED_WORDS) {
        if (noteText.includes(word)) issues.push({ level: 'warn', dayNumber, message: `Day ${dayNumber}「${place.name}」備註出現禁用詞「${word}」` })
      }
    })

    // 餐食有店名：任何一天都算（回程日泛稱早餐以前漏檢）
    const genericMeal = resolved.find((p) => GENERIC_MEAL_RE.test(p.name || ''))
    if (genericMeal) {
      issues.push({ level: 'error', dayNumber, message: `Day ${dayNumber} 餐食沒有店名（「${genericMeal.name}」），補一家店再發布` })
    }
    // 完整天午晚餐齊；樂園待整天時午晚餐在園內，不算缺餐
    if (isFullDay && sights.length > 0) {
      const labels = resolved.map((p, idx) => inferStopMealLabel(p, starts[idx], day.stopMealOverrides?.[idx]))
      const parkIdx = resolved.findIndex((p) => isThemeParkPlace(p))
      const parkLunch =
        parkIdx >= 0 && starts[parkIdx] <= 12 * 60 && ends[parkIdx] >= 13 * 60
      const parkDinner = parkIdx >= 0 && ends[parkIdx] >= 19 * 60
      if (!labels.includes('午餐') && !parkLunch) issues.push({ level: 'warn', dayNumber, message: `Day ${dayNumber} 完整天沒有午餐` })
      if (!labels.includes('晚餐') && !parkDinner) issues.push({ level: 'warn', dayNumber, message: `Day ${dayNumber} 完整天沒有晚餐` })
    }

    // 移動段具體交通：大眾運輸泛稱且距離不短
    const mode = day.transportMode || state.transportMode
    if (mode === 'transit') {
      for (let i = 0; i < resolved.length - 1; i++) {
        const from = resolved[i]
        const to = resolved[i + 1]
        if (day.segmentOverrides?.[i]?.mode && day.segmentOverrides[i].mode !== 'transit') continue
        const est = estimateTravelMinutes(from, to, 'transit')
        if (!/^大眾運輸/.test(est.modeLabel) || est.distanceKm < 3) continue
        // 用讀者實際看到的顯示判斷：主標籤泛稱、但上下車站寫明同一條線，
        // 照著搭得出來就不警告；站名缺一端或兩端不同線又沒寫怎麼換，才警告。
        const display = resolveSegmentDisplay({
          from,
          to,
          dayTransportMode: 'transit',
          override: day.segmentOverrides?.[i],
        })
        if (!/^大眾運輸/.test(display.modeLabel)) continue
        const stationText = display.stationText || ''
        const lineOf = (s: string) => s.match(/[（(]([^）)]+)[）)]/)?.[1]?.trim() || ''
        const [fromStation, toStation] = stationText.split('→').map((s) => s.trim())
        const sameLine =
          Boolean(fromStation && toStation) &&
          lineOf(fromStation) !== '' &&
          lineOf(fromStation) === lineOf(toStation)
        const bothBus = /巴士|公車/.test(stationText) && Boolean(fromStation && toStation)
        if (sameLine || bothBus) continue
        issues.push({ level: 'warn', dayNumber, message: `Day ${dayNumber}「${from.name}」到「${to.name}」移動段只寫大眾運輸，沒寫搭什麼` })
      }
    }

    // 22:00 前結束
    const lastEnd = ends[ends.length - 1]
    if (Number.isFinite(lastEnd) && lastEnd > 22 * 60) {
      issues.push({
        level: lastEnd >= 23 * 60 + 30 ? 'error' : 'warn',
        dayNumber,
        message: `Day ${dayNumber} 排到 ${minutesToHhmm(lastEnd)} 才結束，超過 22:00`,
      })
    }
  })

  return issues
}
