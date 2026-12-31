import { getPlaceById } from '~/data/places'
import type { Place, PlannerState } from '~/types/travel'
import { computeDayTimeline, evaluateDayEfficiency, formatDurationZh } from '~/utils/routeMath'

export interface ShareCopyDayDiff {
  dayNumber: number
  beforeKm: number
  afterKm: number
  savedKm: number
  beforeTravelMin: number
  afterTravelMin: number
  savedMinutes: number
  beforeNames: string[]
  afterNames: string[]
  summary: string
}

export interface ShareCopyDiffSummary {
  totalBeforeKm: number
  totalAfterKm: number
  savedKm: number
  savedMinutes: number
  changedDaysCount: number
  days: ShareCopyDayDiff[]
}

const BASELINE_STORAGE_PREFIX = 'sw_share_baseline_'

function buildPlaceMap(plan: PlannerState): Map<string, Place> {
  const map = new Map<string, Place>()
  for (const p of plan.customPlaces || []) {
    if (p?.id) map.set(p.id, p)
  }
  if (plan.hotel?.id) map.set(plan.hotel.id, plan.hotel)
  for (const h of plan.hotels || []) {
    if (h?.place?.id) map.set(h.place.id, h.place)
  }
  return map
}

function resolvePlacesForDay(plan: PlannerState, dayIdx: number, map: Map<string, Place>): Place[] {
  const day = plan.days?.[dayIdx]
  if (!day) return []
  return (day.placeIds || [])
    .map((id) => map.get(id) || getPlaceById(id) || null)
    .filter((p): p is Place => Boolean(p))
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

/**
 * 比較原本行程與調整後行程的路線差異（共用 evaluateDayEfficiency 與 computeDayTimeline）。
 * 兩邊完全無差異時回傳 null。
 */
export function computeShareCopyDiff(
  beforePlan: PlannerState | null | undefined,
  afterPlan: PlannerState | null | undefined
): ShareCopyDiffSummary | null {
  if (!beforePlan || !afterPlan) return null
  const beforeMap = buildPlaceMap(beforePlan)
  const afterMap = buildPlaceMap(afterPlan)
  const dayCount = Math.max(beforePlan.days?.length || 0, afterPlan.days?.length || 0)
  if (dayCount === 0) return null

  let totalBeforeKm = 0
  let totalAfterKm = 0
  let totalBeforeMin = 0
  let totalAfterMin = 0
  const changedDays: ShareCopyDayDiff[] = []

  for (let i = 0; i < dayCount; i++) {
    const bDay = beforePlan.days?.[i]
    const aDay = afterPlan.days?.[i]
    const bPlaces = resolvePlacesForDay(beforePlan, i, beforeMap)
    const aPlaces = resolvePlacesForDay(afterPlan, i, afterMap)

    const bEff = evaluateDayEfficiency(bPlaces)
    const aEff = evaluateDayEfficiency(aPlaces)
    const bTl = computeDayTimeline(
      bPlaces,
      i + 1,
      bDay?.transportMode || beforePlan.transportMode || 'transit',
      beforePlan.flight,
      bDay?.stayOverrides,
      bDay?.startTime,
      bDay?.stopStartOverrides,
      bDay?.segmentOverrides
    )
    const aTl = computeDayTimeline(
      aPlaces,
      i + 1,
      aDay?.transportMode || afterPlan.transportMode || 'transit',
      afterPlan.flight,
      aDay?.stayOverrides,
      aDay?.startTime,
      aDay?.stopStartOverrides,
      aDay?.segmentOverrides
    )

    const sumTravel = (tl: ReturnType<typeof computeDayTimeline>) => {
      let total = 0
      for (let k = 0; k < tl.length - 1; k++) {
        const seg = tl[k + 1].arrivalMin - tl[k].departMin - (tl[k + 1].gapMinutesBefore || 0)
        if (seg > 0) total += seg
      }
      return total
    }
    const bTravel = sumTravel(bTl)
    const aTravel = sumTravel(aTl)

    totalBeforeKm += bEff.totalKm
    totalAfterKm += aEff.totalKm
    totalBeforeMin += bTravel
    totalAfterMin += aTravel

    const bIds = bPlaces.map((p) => p.id).join('|')
    const aIds = aPlaces.map((p) => p.id).join('|')
    if (bIds === aIds) continue

    const savedKm = round1(Math.max(0, bEff.totalKm - aEff.totalKm))
    const savedMin = Math.max(0, Math.round(bTravel - aTravel))
    const parts: string[] = []
    if (savedMin >= 5) parts.push(`省約 ${formatDurationZh(savedMin)}`)
    if (savedKm >= 0.5) parts.push(`少走 ${savedKm} km`)
    const summary = parts.length
      ? `調整站點順序後，${parts.join('、')}。`
      : '重新整理了當日站點順序與安排。'

    changedDays.push({
      dayNumber: i + 1,
      beforeKm: round1(bEff.totalKm),
      afterKm: round1(aEff.totalKm),
      savedKm,
      beforeTravelMin: Math.round(bTravel),
      afterTravelMin: Math.round(aTravel),
      savedMinutes: savedMin,
      beforeNames: bPlaces.map((p) => p.name).slice(0, 12),
      afterNames: aPlaces.map((p) => p.name).slice(0, 12),
      summary
    })
  }

  if (changedDays.length === 0) return null

  return {
    totalBeforeKm: round1(totalBeforeKm),
    totalAfterKm: round1(totalAfterKm),
    savedKm: round1(Math.max(0, totalBeforeKm - totalAfterKm)),
    savedMinutes: Math.max(0, Math.round(totalBeforeMin - totalAfterMin)),
    changedDaysCount: changedDays.length,
    days: changedDays
  }
}

function countPlanStops(plan: PlannerState | null | undefined): number {
  return (plan?.days || []).reduce((sum, d) => sum + (d?.placeIds?.length || 0), 0)
}

/** 強制寫入「原本行程」基線（例如貼文匯入完成、還沒開始排順前） */
export function setShareBaseline(plan: PlannerState): void {
  if (typeof sessionStorage === 'undefined' || !plan?.id) return
  if (countPlanStops(plan) === 0) return
  const key = `${BASELINE_STORAGE_PREFIX}${plan.id}`
  try {
    sessionStorage.setItem(key, JSON.stringify(plan))
  } catch {}
}

/** 記下這份行程剛開啟時的初始基線（若既有基線為空行程則以有站點的版本取代） */
export function ensureShareBaseline(plan: PlannerState): void {
  if (typeof sessionStorage === 'undefined' || !plan?.id) return
  if (countPlanStops(plan) === 0) return
  const key = `${BASELINE_STORAGE_PREFIX}${plan.id}`
  try {
    const existingRaw = sessionStorage.getItem(key)
    if (existingRaw) {
      const existing = JSON.parse(existingRaw) as PlannerState
      if (countPlanStops(existing) > 0) return
    }
    sessionStorage.setItem(key, JSON.stringify(plan))
  } catch {}
}

export function readShareBaseline(tripId: string): PlannerState | null {
  if (typeof sessionStorage === 'undefined' || !tripId) return null
  try {
    const raw = sessionStorage.getItem(`${BASELINE_STORAGE_PREFIX}${tripId}`)
    return raw ? (JSON.parse(raw) as PlannerState) : null
  } catch {
    return null
  }
}

/** 伺服器端消毒 diff 物件，避免惡意塞入超大或異常欄位 */
export function sanitizeShareCopyDiff(raw: unknown): ShareCopyDiffSummary | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const obj = raw as Partial<ShareCopyDiffSummary>
  if (!Array.isArray(obj.days) || obj.days.length === 0) return undefined
  const num = (v: unknown) => {
    const n = Number(v)
    return Number.isFinite(n) && n >= 0 ? Math.min(9999, Math.round(n * 10) / 10) : 0
  }
  const days: ShareCopyDayDiff[] = obj.days.slice(0, 21).map((d) => ({
    dayNumber: Math.max(1, Math.min(30, Math.round(Number(d?.dayNumber) || 1))),
    beforeKm: num(d?.beforeKm),
    afterKm: num(d?.afterKm),
    savedKm: num(d?.savedKm),
    beforeTravelMin: Math.round(num(d?.beforeTravelMin)),
    afterTravelMin: Math.round(num(d?.afterTravelMin)),
    savedMinutes: Math.round(num(d?.savedMinutes)),
    beforeNames: Array.isArray(d?.beforeNames)
      ? d.beforeNames.slice(0, 14).map((s) => String(s || '').trim().slice(0, 60)).filter(Boolean)
      : [],
    afterNames: Array.isArray(d?.afterNames)
      ? d.afterNames.slice(0, 14).map((s) => String(s || '').trim().slice(0, 60)).filter(Boolean)
      : [],
    summary: String(d?.summary || '').trim().slice(0, 120)
  }))
  return {
    totalBeforeKm: num(obj.totalBeforeKm),
    totalAfterKm: num(obj.totalAfterKm),
    savedKm: num(obj.savedKm),
    savedMinutes: Math.round(num(obj.savedMinutes)),
    changedDaysCount: Math.min(30, Math.max(days.length, Math.round(num(obj.changedDaysCount)))),
    days
  }
}
