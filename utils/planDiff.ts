import type { PlannerDayData, PlannerState } from '~/types/travel'

// 共編衝突時告訴使用者「兩邊哪裡不一樣」：選版本前先知道會被換掉什麼。
// 只比行程本身的內容；個人票券資訊（憑證連結、購買來源，雲端不存）、id、編輯時間這類不算。

const IGNORED_TOP_KEYS = new Set(['id', 'updatedAt', 'draftTouched', 'formerIds', 'ownedPassLinks', 'ownedPassSources', 'days', 'privateNotes', 'startDateIsDefault', 'generationNotes'])

const TOP_LABELS: Array<[keyof PlannerState | Array<keyof PlannerState>, string]> = [
  ['title', '行程名稱'],
  [['cityId', 'customDestination', 'customDestinationLookup'], '目的地'],
  ['startDate', '出發日期'],
  ['transportMode', '移動方式'],
  ['tripKind', '行程類型'],
  ['travelStyles', '旅遊風格'],
  ['interestIds', '想玩的類型'],
  ['members', '同行成員'],
  ['flight', '航班'],
  [['hotel', 'hotelNote', 'hotels'], '住宿'],
  ['carRental', '租車'],
  ['ownedPassIds', '已買的票券'],
  ['customPlaces', '自訂景點'],
  ['handbookTheme', '手冊風格'],
  ['handbookSeasonStyle', '季節裝飾'],
]

/** 去掉空值（undefined／null／''／[]／{}），兩邊一個沒填、一個填空的不算不一樣 */
function normalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    const list = value.map(normalize)
    return list.length ? list : undefined
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = normalize((value as Record<string, unknown>)[key])
      if (v !== undefined) out[key] = v
    }
    return Object.keys(out).length ? out : undefined
  }
  if (value === null || value === '' || value === undefined) return undefined
  return value
}

const same = (a: unknown, b: unknown) => JSON.stringify(normalize(a) ?? null) === JSON.stringify(normalize(b) ?? null)

function dayContent(day: PlannerDayData | undefined) {
  if (!day) return undefined
  const tickets: Record<string, unknown> = {}
  for (const [k, t] of Object.entries(day.tickets || {})) {
    if (!t) continue
    const { ticketUrl: _url, note: _note, ...kept } = t
    tickets[k] = kept
  }
  return { ...day, tickets }
}

function dayDifference(a: PlannerDayData | undefined, b: PlannerDayData | undefined): string {
  if (!a || !b) return ''
  if (!same(a.placeIds, b.placeIds)) return '景點'
  if (!same(a.meals, b.meals)) return '餐食'
  if (!same(a.stopNotes, b.stopNotes) || !same(a.stopNameOverrides, b.stopNameOverrides)) return '備註'
  if (!same(a.meetup, b.meetup)) return '集合地點'
  return '時間與交通'
}

/** 兩個版本不一樣的地方（使用者看得懂的名稱，依畫面順序）；一樣就回空陣列 */
export function describePlanDifferences(mine: PlannerState, theirs: PlannerState): string[] {
  const out: string[] = []
  for (const [keys, label] of TOP_LABELS) {
    const list = Array.isArray(keys) ? keys : [keys]
    if (list.some((k) => !same(mine[k], theirs[k]))) out.push(label)
  }
  // 私人備註只比文字，修改時間不算
  if (!same(mine.privateNotes?.note, theirs.privateNotes?.note)) out.push('私人備註')
  const todoSig = (p: PlannerState) => (p.privateNotes?.todos || []).map((t) => `${t.done ? 1 : 0}${t.text}`)
  if (!same(todoSig(mine), todoSig(theirs))) out.push('代辦清單')
  if (!same(mine.privateNotes?.stopNotes, theirs.privateNotes?.stopNotes)) out.push('每站私人備註')
  if (!same(mine.privateNotes?.hotelBookings, theirs.privateNotes?.hotelBookings)) out.push('訂房資料')
  const mineDays = mine.days || []
  const theirDays = theirs.days || []
  if (mineDays.length !== theirDays.length) out.push(`天數（${mineDays.length} 天／${theirDays.length} 天）`)
  const count = Math.min(mineDays.length, theirDays.length)
  for (let i = 0; i < count; i++) {
    if (!same(dayContent(mineDays[i]), dayContent(theirDays[i]))) {
      out.push(`D${i + 1} ${dayDifference(mineDays[i], theirDays[i])}`)
    }
  }
  // 沒列名的欄位也不一樣時至少說一聲，避免顯示「沒有差異」卻還是衝突
  if (!out.length) {
    const rest = (p: PlannerState) =>
      Object.fromEntries(Object.entries(p).filter(([k]) => !IGNORED_TOP_KEYS.has(k) && !TOP_LABELS.some(([keys]) => (Array.isArray(keys) ? keys : [keys]).includes(k as keyof PlannerState))))
    if (!same(rest(mine), rest(theirs))) out.push('其他設定')
  }
  return out
}

/** 只差在個人欄位／時間戳這類，內容其實一樣 */
export function plansHaveSameContent(a: PlannerState, b: PlannerState): boolean {
  return describePlanDifferences(a, b).length === 0
}
