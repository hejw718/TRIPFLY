// 把攻略（一日路線／Pass 路線／完整行程的其中一天）加進自己的行程：
// 取代某天、接在某天後面、或新增一天放到最後。
// 規劃器每天的覆寫（停留、指定時間、備註、交通段…）都以「第幾站」為索引，
// 這裡先拆成一站一筆的紀錄再重組，避免接在後面時索引錯位。
import { getPlaceById } from '~/data/places'
import { isPlaceholderHotelId, isPlaceholderHotelPlace } from '~/data/sampleHotels'
import type { Place, PlannerState, PublicItinerary, SegmentOverride, StopMealTag, PlaceTicketInfo } from '~/types/travel'
import { buildPlannerStateFromItinerary } from '~/utils/copyItinerary'
import { isAirportPlace, isHotelPlace } from '~/utils/routeMath'
import { clonePlaceIntoPlan } from '~/utils/stopBuilders'

type PlannerDay = PlannerState['days'][number]

export type RouteInsertMode = 'replace' | 'append' | 'new-end'

/** 一站一筆：站本身的覆寫＋「到下一站」那段的覆寫 */
export interface StopRecord {
  placeId: string
  stay?: number
  startOverride?: string
  name?: string
  note?: string
  meal?: StopMealTag
  ticket?: PlaceTicketInfo
  segment?: SegmentOverride
  segmentPass?: string
}

export interface RouteDay {
  slug: string
  sourceTitle: string
  dayNumber: number
  title: string
  cityId: PublicItinerary['cityId']
  customDestination?: string
  stops: StopRecord[]
  /** 路線用到的地點（攻略的自訂站快照或內建地點），加入時會複製成自己行程的獨立站 */
  places: Place[]
  passIds: string[]
}

export function dayToStops(day: PlannerDay): StopRecord[] {
  return day.placeIds.map((placeId, i) => ({
    placeId,
    stay: day.stayOverrides?.[i],
    startOverride: day.stopStartOverrides?.[i],
    name: day.stopNameOverrides?.[i],
    note: day.stopNotes?.[i],
    meal: day.stopMealOverrides?.[i],
    ticket: day.tickets?.[i],
    segment: day.segmentOverrides?.[i],
    segmentPass: day.segmentPasses?.[i],
  }))
}

export function stopsToDay(base: PlannerDay, stops: StopRecord[]): PlannerDay {
  const pick = <K extends keyof StopRecord>(key: K) => {
    const out: Record<number, NonNullable<StopRecord[K]>> = {}
    stops.forEach((s, i) => {
      const v = s[key]
      if (v !== undefined && v !== null && v !== '') out[i] = v as NonNullable<StopRecord[K]>
    })
    return Object.keys(out).length ? out : undefined
  }
  const {
    stayOverrides: _a, stopStartOverrides: _b, stopNameOverrides: _c, stopNotes: _d,
    stopMealOverrides: _e, tickets: _f, segmentOverrides: _g, segmentPasses: _h, ...rest
  } = base
  const day: PlannerDay = { ...rest, placeIds: stops.map((s) => s.placeId) }
  const assign = (field: keyof PlannerDay, value: unknown) => {
    if (value) (day as unknown as Record<string, unknown>)[field] = value
  }
  assign('stayOverrides', pick('stay'))
  assign('stopStartOverrides', pick('startOverride'))
  assign('stopNameOverrides', pick('name'))
  assign('stopNotes', pick('note'))
  assign('stopMealOverrides', pick('meal'))
  assign('tickets', pick('ticket'))
  assign('segmentOverrides', pick('segment'))
  assign('segmentPasses', pick('segmentPass'))
  return day
}

/** 刪掉符合條件的站，逐站設定（停留、備註、票券…）跟著站走；下一站被刪的交通段一併清掉 */
export function removeDayStopsWhere(day: PlannerDay, shouldRemove: (placeId: string) => boolean): PlannerDay {
  const all = dayToStops(day)
  if (!all.some((s) => shouldRemove(s.placeId))) return day
  const kept: StopRecord[] = []
  all.forEach((s, i) => {
    if (shouldRemove(s.placeId)) return
    const nextKept = i + 1 < all.length && !shouldRemove(all[i + 1].placeId)
    kept.push(nextKept ? s : { ...s, segment: undefined, segmentPass: undefined })
  })
  return stopsToDay(day, kept)
}

/** 從攻略取出某一天；住宿與機場站不帶（那是作者自己的飯店與航班），回傳 null 代表這天沒有可加的站 */
export function extractRouteDay(itinerary: PublicItinerary, dayNumber: number): RouteDay | null {
  const copied = buildPlannerStateFromItinerary(itinerary)
  const day = copied.days.find((d) => d.dayNumber === dayNumber)
  if (!day) return null
  const resolve = (id: string) => copied.customPlaces?.find((p) => p.id === id) || getPlaceById(id)
  const keep = (id: string) => {
    if (isPlaceholderHotelId(id)) return false
    const place = resolve(id)
    return !!place && !isHotelPlace(place) && !isPlaceholderHotelPlace(place) && !isAirportPlace(place)
  }
  const all = dayToStops(day)
  const stops: StopRecord[] = []
  all.forEach((s, i) => {
    if (!keep(s.placeId)) return
    // 下一站被拿掉（住宿／機場）或沒有下一站：「到下一站」的交通段已不成立
    const nextKept = i + 1 < all.length && keep(all[i + 1].placeId)
    stops.push(nextKept ? s : { ...s, segment: undefined, segmentPass: undefined })
  })
  if (!stops.length) return null
  const places = stops.map((s) => resolve(s.placeId)!).filter(Boolean)
  return {
    slug: itinerary.slug,
    sourceTitle: itinerary.title,
    dayNumber,
    title: day.title,
    cityId: itinerary.cityId,
    customDestination: itinerary.customDestination,
    stops,
    places,
    passIds: day.passIds || [],
  }
}

/** 路線跟行程是不是同一個目的地（不同時畫面要提醒，但不擋） */
export function routeMatchesTrip(route: Pick<RouteDay, 'cityId' | 'customDestination'>, plan: Pick<PlannerState, 'cityId' | 'customDestination'>): boolean {
  const a = route.customDestination?.trim()
  const b = plan.customDestination?.trim()
  if (a || b) return !!a && !!b && a === b
  return route.cityId === plan.cityId
}

function isHotelNode(plan: PlannerState, id: string): boolean {
  if (isPlaceholderHotelId(id)) return true
  const place = plan.customPlaces?.find((p) => p.id === id) || getPlaceById(id)
  return !!place && (isHotelPlace(place) || isPlaceholderHotelPlace(place))
}

/**
 * 把路線加進行程（直接改 plan）。回傳加到第幾天（0-based）與加了幾站。
 * - replace：保留那天頭尾的住宿站，中間換成路線
 * - append：接在那天最後一個景點後面（結尾的住宿站維持在最後），路線的指定開始時間不帶，順著前面排
 * - new-end：新增一天放到最後
 * 每一站都複製成自己行程的獨立站（之後改這站不會影響別天）。
 */
export function insertRouteDay(
  plan: PlannerState,
  route: RouteDay,
  target: { mode: RouteInsertMode; dayIndex?: number },
  now = Date.now(),
): { dayIndex: number; added: number } {
  const placeById = new Map(route.places.map((p) => [p.id, p]))
  const routeStops: StopRecord[] = route.stops.map((s) => {
    const base = placeById.get(s.placeId)!
    const cloned = clonePlaceIntoPlan(base, plan, now)
    return { ...s, placeId: cloned.id }
  })
  const lastRoute = routeStops[routeStops.length - 1]
  if (lastRoute) { lastRoute.segment = undefined; lastRoute.segmentPass = undefined }

  if (target.mode === 'new-end' || target.dayIndex === undefined || !plan.days[target.dayIndex]) {
    const dayNumber = plan.days.length + 1
    plan.days.push(
      stopsToDay(
        { dayNumber, title: route.title || `第 ${dayNumber} 天`, placeIds: [], ...(route.passIds.length ? { passIds: [...route.passIds] } : {}) },
        routeStops,
      ),
    )
    return { dayIndex: plan.days.length - 1, added: routeStops.length }
  }

  const dayIndex = target.dayIndex
  const day = plan.days[dayIndex]
  const current = dayToStops(day)
  let lead = 0
  while (lead < current.length && isHotelNode(plan, current[lead].placeId)) lead++
  let trailStart = current.length
  while (trailStart > lead && isHotelNode(plan, current[trailStart - 1].placeId)) trailStart--
  const head = current.slice(0, lead)
  const middle = current.slice(lead, trailStart)
  const tail = current.slice(trailStart)

  let next: StopRecord[]
  if (target.mode === 'replace') {
    // 頭尾住宿站到路線的交通段要重算
    if (head.length) { head[head.length - 1] = { ...head[head.length - 1], segment: undefined, segmentPass: undefined } }
    next = [...head, ...routeStops, ...tail]
  } else {
    const appended = routeStops.map((s) => ({ ...s, startOverride: undefined }))
    const before = middle.length ? middle : head
    if (before.length) before[before.length - 1] = { ...before[before.length - 1], segment: undefined, segmentPass: undefined }
    next = [...head, ...middle, ...appended, ...tail]
  }
  // 取代：那天的景點都換了，票券跟著路線；接在後面：原本的票券留著再加路線的
  const passIds = target.mode === 'replace'
    ? [...route.passIds]
    : Array.from(new Set([...(day.passIds || []), ...route.passIds]))
  const rebuilt = stopsToDay(day, next)
  if (target.mode === 'replace' && route.title) rebuilt.title = route.title
  if (passIds.length) rebuilt.passIds = passIds
  else delete rebuilt.passIds
  plan.days[dayIndex] = rebuilt
  return { dayIndex, added: routeStops.length }
}

/** 每天排了幾個景點（不算住宿站） */
export function dayContentStopCounts(plan: PlannerState): number[] {
  return plan.days.map((d) => d.placeIds.filter((id) => !isHotelNode(plan, id)).length)
}

/** 預設放哪：第一個還沒排景點的天（取代），都排了就新增一天 */
export function suggestRouteTarget(plan: PlannerState): { mode: RouteInsertMode; dayIndex?: number } {
  const emptyIdx = plan.days.findIndex((d) => !d.placeIds.some((id) => !isHotelNode(plan, id)))
  return emptyIdx >= 0 ? { mode: 'replace', dayIndex: emptyIdx } : { mode: 'new-end' }
}
