import type { DayMeetup, PlannerState } from '~/types/travel'

// 每日集合時間＋地點：手冊、分享連結、LINE／列印會帶；公開攻略不帶（發布是白名單）。
export const MEETUP_PLACE_MAX_CHARS = 60

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/

/** 清理一筆集合資訊：時間必須是合法 HH:MM、地點去頭尾空白並截到上限；兩者都空回傳 undefined */
export function sanitizeMeetup(raw: unknown): DayMeetup | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const time = typeof r.time === 'string' && HHMM.test(r.time.trim()) ? r.time.trim() : ''
  const place =
    typeof r.place === 'string' ? r.place.replace(/\s+/g, ' ').trim().slice(0, MEETUP_PLACE_MAX_CHARS).trim() : ''
  if (!time && !place) return undefined
  const out: DayMeetup = {}
  if (time) out.time = time
  if (place) out.place = place
  return out
}

/** 整份行程的每日集合資訊清理；沒有任何一天帶 meetup 欄位時原物件直接回傳 */
export function sanitizeDayMeetups(plan: PlannerState): PlannerState {
  if (!Array.isArray(plan?.days) || !plan.days.some((d) => d && 'meetup' in d)) return plan
  return {
    ...plan,
    days: plan.days.map((day) => {
      if (!day || !('meetup' in day)) return day
      const meetup = sanitizeMeetup(day.meetup)
      const { meetup: _drop, ...rest } = day
      return meetup ? { ...rest, meetup } : rest
    }),
  }
}

/** 顯示用文字：「08:30 集合・飯店大廳」「08:30 集合」「集合：飯店大廳」 */
export function meetupLabel(m: DayMeetup | undefined): string {
  if (!m) return ''
  if (m.time && m.place) return `${m.time} 集合・${m.place}`
  if (m.time) return `${m.time} 集合`
  if (m.place) return `集合：${m.place}`
  return ''
}

function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** 集合時間比第一站開始時間晚時提醒（可能本來就約在第一站，所以只提醒不擋） */
export function meetupTimeWarning(m: DayMeetup | undefined, firstStopStart: string | undefined): string {
  if (!m?.time || !firstStopStart || !HHMM.test(firstStopStart)) return ''
  const diff = toMin(m.time) - toMin(firstStopStart)
  if (diff <= 0) return ''
  return `比第一站開始時間（${firstStopStart}）晚 ${diff} 分鐘，確認一下是不是約在第一站碰面`
}

/** 地點快選：當天早上住的飯店大廳、第一站、車站剪票口（去重，最多 3 個） */
export function meetupPlaceSuggestions(opts: { hotelName?: string; firstStopName?: string }): string[] {
  const hotel = opts.hotelName?.trim()
  const list = [hotel ? `${hotel} 大廳` : '飯店大廳', opts.firstStopName?.trim() || '', '車站剪票口']
  return [...new Set(list.filter(Boolean))].slice(0, 3)
}
