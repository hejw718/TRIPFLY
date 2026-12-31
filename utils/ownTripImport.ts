// 貼上自己排好的行程（routeTextImport 的 own 模式）→ 整份行程：每天的站、住宿、航班、固定時間的交通段。
// 跟「貼別人的攻略」不同：這裡是把使用者自己的安排原樣建出來拿去檢查，所以
// - 住宿進住宿欄位，每天頭尾接上當晚／前一晚的住宿
// - 航班時間進航班欄位，第一天從落地機場開始、最後一天排到回程機場
// - 巴士／火車段變成「上車」「下車」兩站，發車、抵達時間用指定開始時間固定住，
//   中間那段用原文的車程（不被系統估算蓋掉），前面的站拖太久會跳「趕不上」
// 匯入是整份取代（不是加在後面），同一段文字重複匯入結果一樣，不會變兩份。
import type { CityId, FlightSchedule, HotelStayItem, Place, PlannerState, SegmentOverride } from '~/types/travel'
import { toMin } from '~/utils/flightTimeline'
import { calculateDistanceKm } from '~/utils/routeMath'
import {
  CATEGORY_TO_PLACE,
  importedStopSummary,
  TIME_OF_DAY_RULES,
  type RouteTextFlight,
  type RouteTextTransportMode,
  type RouteTextSpot,
  type RouteTextStop,
  type StopLocation,
} from '~/utils/routeTextImport'

type PlannerDay = PlannerState['days'][number]

export interface OwnTripSelection {
  title?: string
  /** 原文寫租車／自駕＝car，套用時整趟移動方式跟著改，不要用大眾運輸算 */
  transportMode?: RouteTextTransportMode
  days: Array<{
    title: string
    transportMode?: RouteTextTransportMode
    stops: Array<{ stop: RouteTextStop; location: StopLocation | null; toLocation?: StopLocation | null }>
    hotel?: { spot: RouteTextSpot; location: StopLocation | null }
  }>
  flight?: {
    flight: RouteTextFlight
    arrivalAirport?: StopLocation | null
    departureAirport?: StopLocation | null
  }
}

export interface OwnTripBuildContext {
  cityId: CityId
  cityLabel: string
  country: string
  /** 整批都沒定位時的暫放座標（城市中心） */
  fallback: Pick<Place, 'lat' | 'lng'>
  /**
   * 目的地資料裡查證過的機場（帶「到市區常見交通時間」，例如中部機場名鐵 μ-SKY）。
   * 有就用它，不用地圖搜尋的機場：距離公式會把機場到市區估太久，誤報趕不上巴士。
   */
  knownAirport?: Place | null
  now?: number
}

export interface OwnTripResult {
  days: PlannerDay[]
  transportMode?: RouteTextTransportMode
  /** 新建的站點（含住宿、機場），放進 customPlaces */
  places: Place[]
  hotels: HotelStayItem[]
  flight?: Pick<FlightSchedule, 'arrivalTime' | 'departureTime' | 'outboundFlightNo' | 'returnFlightNo'>
}

/** 原文時段詞存在站的 tag（跟著站移動，不用另外維護索引）：「原文時段:早上」 */
export const TIME_HINT_TAG = '原文時段:'

const TRANSIT_LABEL: Record<NonNullable<RouteTextStop['transitMode']>, string> = {
  bus: '巴士',
  train: '火車',
  ferry: '渡輪',
  other: '交通',
}

/** 這幾個字會被規劃器當成「把交通誤建成景點」提醒刪掉（isTransitPlaceholderPlace），站名不能有 */
const PLACEHOLDER_WORDS = /(前往|移動至|搭車至|坐車去|搭地鐵去)/g

function toHhmm(min: number): string {
  const v = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`
}

/** 車程分鐘：抵達比發車早就當跨午夜 */
export function rideMinutes(start: string, end: string): number {
  const d = toMin(end) - toMin(start)
  return d > 0 ? d : d + 1440
}


/** 同一間住宿：名稱去掉空白、大小寫一致就算同一間 */
function sameHotel(a?: RouteTextSpot, b?: RouteTextSpot): boolean {
  if (!a || !b) return false
  const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase()
  return norm(a.name) === norm(b.name)
}

export function buildOwnTripFromText(sel: OwnTripSelection, ctx: OwnTripBuildContext): OwnTripResult {
  const now = ctx.now ?? Date.now()
  const stamp = now.toString(36)
  let seq = 0
  const nextId = (prefix: string) => `${prefix}-${ctx.cityId}-${stamp}-${(seq++).toString(36)}`
  const allLocations = [
    ...sel.days.flatMap((d) => d.stops.flatMap((s) => [s.location, s.toLocation || null])),
    ...sel.days.map((d) => d.hotel?.location || null),
    sel.flight?.arrivalAirport || null,
    sel.flight?.departureAirport || null,
  ]
  const firstLocated = allLocations.find((l): l is StopLocation => !!l)
  const places: Place[] = []

  const makePlace = (
    id: string,
    name: string,
    location: StopLocation | null,
    near: Pick<Place, 'lat' | 'lng'> | null,
    extra: Partial<Place>,
  ): Place => {
    const pos = location || near || firstLocated || ctx.fallback
    const place: Place = {
      id,
      name,
      cityId: ctx.cityId,
      cityName: ctx.cityLabel,
      country: ctx.country,
      category: '景點',
      lat: pos.lat,
      lng: pos.lng,
      stayMinutes: 90,
      openHours: '',
      summary: importedStopSummary(location, extra.localAddress),
      estimatedCostTwd: 0,
      tags: ['文字匯入'],
      aiUnverified: true,
      ...extra,
    }
    places.push(place)
    return place
  }

  const knownAirportStop = (): Place => {
    const place: Place = { ...ctx.knownAirport!, id: nextId('airport'), tags: [...(ctx.knownAirport!.tags || [])] }
    places.push(place)
    return place
  }

  // 住宿：連續幾晚同一間合併成一筆（入住那天～退房那天）。
  // 不連續住同一間（A→B→A）另開一筆住宿，但共用同一個飯店站點，改名、補定位整趟同步；
  // 兩段都定位到、卻相距超過 300 公尺就當成同名的不同分店。
  const hotels: HotelStayItem[] = []
  const stayInfo = new Map<string, { spot: RouteTextSpot; location: StopLocation | null }>()
  const nightHotelId: Array<string | undefined> = []
  sel.days.forEach((day, di) => {
    const spot = day.hotel?.spot
    if (!spot) return
    const prev = hotels[hotels.length - 1]
    if (prev && prev.checkOutDay === di + 1 && sameHotel(sel.days[di - 1]?.hotel?.spot, spot)) {
      prev.checkOutDay = di + 2
      nightHotelId[di] = prev.id
      return
    }
    const location = day.hotel!.location
    const earlier = hotels.find((h) => {
      const info = stayInfo.get(h.id)
      if (!info || !sameHotel(info.spot, spot)) return false
      if (!info.location || !location) return true
      return calculateDistanceKm(info.location.lat, info.location.lng, location.lat, location.lng) <= 0.3
    })
    if (earlier) {
      const stay: HotelStayItem = { id: nextId('stay'), place: earlier.place, checkInDay: di + 1, checkOutDay: di + 2 }
      hotels.push(stay)
      stayInfo.set(stay.id, { spot, location })
      nightHotelId[di] = stay.id
      return
    }
    const place = makePlace(nextId('hotel'), spot.name, day.hotel!.location, null, {
      category: '住宿區域',
      stayMinutes: 45,
      openHours: '入住 15:00／退房 11:00',
      ...(spot.localName ? { localName: spot.localName } : {}),
      ...(spot.address ? { localAddress: spot.address } : {}),
    })
    hotels.push({ id: place.id, place, checkInDay: di + 1, checkOutDay: di + 2 })
    stayInfo.set(place.id, { spot, location })
    nightHotelId[di] = place.id
  })

  const flight = sel.flight?.flight
  const lastDayIdx = sel.days.length - 1

  const days: PlannerDay[] = sel.days.map((day, di) => {
    const placeIds: string[] = []
    const stayOverrides: Record<number, number> = {}
    const stopStartOverrides: Record<number, string> = {}
    const segmentOverrides: Record<number, SegmentOverride> = {}
    const stopNotes: Record<number, string> = {}
    let lastLoc: Pick<Place, 'lat' | 'lng'> | null = null
    const push = (place: Place, opts: { start?: string; stay?: number; note?: string } = {}) => {
      const idx = placeIds.length
      placeIds.push(place.id)
      if (opts.start) stopStartOverrides[idx] = opts.start
      if (typeof opts.stay === 'number') stayOverrides[idx] = opts.stay
      if (opts.note) stopNotes[idx] = opts.note
      lastLoc = { lat: place.lat, lng: place.lng }
      return idx
    }

    // 前一晚的住宿當起點
    const startHotel = di > 0 ? nightHotelId[di - 1] : undefined
    if (startHotel) {
      const h = hotels.find((x) => x.id === startHotel)!
      push(h.place)
    }

    // 第一天從落地機場開始
    if (di === 0 && flight?.arrivalTime) {
      const spot = flight.arrivalAirport
      const airport = ctx.knownAirport
        ? knownAirportStop()
        : makePlace(nextId('airport'), spot?.name || '抵達機場', sel.flight?.arrivalAirport || null, null, {
            category: '交通樞紐',
            stayMinutes: 60,
            tags: ['機場', '文字匯入'],
            ...(spot?.localName ? { localName: spot.localName } : {}),
          })
      push(airport, { start: flight.arrivalTime, note: `${flight.arrivalTime} 落地${flight.outboundFlightNo ? `（${flight.outboundFlightNo}）` : ''}` })
    }

    for (const [si, { stop, location, toLocation }] of day.stops.entries()) {
      if (stop.kind === 'transit' && stop.startTime) {
        const label = (stop.lineName || TRANSIT_LABEL[stop.transitMode || 'other']).replace(PLACEHOLDER_WORDS, '往')
        const ride = stop.endTime ? rideMinutes(stop.startTime, stop.endTime) : undefined
        const times = `${stop.startTime} 發車${stop.endTime ? `・${stop.endTime} 抵達` : ''}`
        const board = makePlace(nextId('txt'), `${stop.name}（搭${label}）`, location, lastLoc, {
          category: '交通樞紐',
          stayMinutes: 0,
          ...(stop.localName ? { localName: stop.localName } : {}),
          ...(stop.address ? { localAddress: stop.address } : {}),
        })
        const note = [times, stop.note].filter(Boolean).join('；')
        if (stop.to) {
          const boardIdx = push(board, { start: stop.startTime, stay: 0, note })
          // 車程照原文，系統不重算
          if (ride !== undefined) segmentOverrides[boardIdx] = { minutes: ride, mode: 'transit' }
          // 下車地點沒定位到：暫放在當天下一個有定位的站旁邊（下車後通常就去那裡），
          // 不能放回上車站或別的城市，不然車程被距離下限蓋掉、誤報趕不上
          const nextLocated = day.stops.slice(si + 1).find((x) => x.location)?.location || null
          const alight = makePlace(nextId('txt'), `${stop.to.name}（下車）`, toLocation || null, nextLocated, {
            category: '交通樞紐',
            stayMinutes: 0,
            ...(stop.to.localName ? { localName: stop.to.localName } : {}),
          })
          push(alight, { ...(stop.endTime ? { start: stop.endTime } : {}), stay: 0 })
        } else {
          // 沒寫在哪下車：上車站停留＝車程，下一站從這裡接著算
          push(board, { start: stop.startTime, stay: ride ?? 0, note })
        }
        continue
      }
      // 站本身的停留＝這類地點的建議停留（樂園 6 小時）；原文有寫停留才另外覆寫，
      // 原文寫得比建議短很多時健檢會點名（daySanityAlerts short-stay）
      const place = makePlace(nextId('txt'), stop.name, location, lastLoc, {
        category: CATEGORY_TO_PLACE[stop.category],
        stayMinutes: stop.suggestedStayMinutes || stop.stayMinutes || (stop.category === 'food' ? 60 : 90),
        tags: ['文字匯入', ...(stop.timeOfDay ? [`${TIME_HINT_TAG}${TIME_OF_DAY_RULES[stop.timeOfDay].label}`] : [])],
        estimatedCostTwd: stop.category === 'food' ? 400 : 300,
        ...(stop.localName ? { localName: stop.localName } : {}),
        ...(stop.address ? { localAddress: stop.address } : {}),
      })
      push(place, {
        ...(stop.startTime ? { start: stop.startTime } : {}),
        ...(stop.stayMinutes ? { stay: stop.stayMinutes } : {}),
        ...(stop.note ? { note: stop.note } : {}),
      })
    }

    // 最後一天排到回程機場（時間軸會依起飛時間檢查趕不趕得上）
    if (di === lastDayIdx && flight?.departureTime) {
      const spot = flight.departureAirport || flight.arrivalAirport
      const located = sel.flight?.departureAirport || (flight.departureAirport ? null : sel.flight?.arrivalAirport) || null
      const airport = ctx.knownAirport
        ? knownAirportStop()
        : makePlace(nextId('airport'), spot?.name || '回程機場', located, null, {
            category: '交通樞紐',
            stayMinutes: 150,
            tags: ['機場', '文字匯入'],
            ...(spot?.localName ? { localName: spot.localName } : {}),
          })
      push(airport, { note: `${flight.departureTime} 起飛${flight.returnFlightNo ? `（${flight.returnFlightNo}）` : ''}` })
    }

    // 今晚住宿當終點
    const endHotel = nightHotelId[di]
    if (endHotel) {
      const h = hotels.find((x) => x.id === endHotel)!
      push(h.place)
    }

    const out: PlannerDay = { dayNumber: di + 1, title: day.title || `第 ${di + 1} 天`, placeIds }
    // 這天跟整趟不同才寫（例如第一天計程車、之後租車）；一樣就跟整趟預設
    if (day.transportMode && day.transportMode !== sel.transportMode) out.transportMode = day.transportMode
    // 一早就有固定時間（例如 07:20 的巴士）：從住宿出發的時間往前推，不要用預設 09:30 出發再說趕不上
    const firstFixedIdx = Object.keys(stopStartOverrides).map(Number).sort((a, b) => a - b)[0]
    if (startHotel && firstFixedIdx === 1) {
      const leave = toMin(stopStartOverrides[1]) - 45 - 30
      if (leave < 9 * 60 + 30) out.startTime = toHhmm(Math.max(0, leave))
    }
    if (Object.keys(stayOverrides).length) out.stayOverrides = stayOverrides
    if (Object.keys(stopStartOverrides).length) out.stopStartOverrides = stopStartOverrides
    if (Object.keys(segmentOverrides).length) out.segmentOverrides = segmentOverrides
    if (Object.keys(stopNotes).length) out.stopNotes = stopNotes
    return out
  })

  const result: OwnTripResult = { days, places, hotels, ...(sel.transportMode ? { transportMode: sel.transportMode } : {}) }
  if (flight && (flight.arrivalTime || flight.departureTime)) {
    result.flight = {
      arrivalTime: flight.arrivalTime || '',
      departureTime: flight.departureTime || '',
      ...(flight.outboundFlightNo ? { outboundFlightNo: flight.outboundFlightNo } : {}),
      ...(flight.returnFlightNo ? { returnFlightNo: flight.returnFlightNo } : {}),
    }
  }
  return result
}

/**
 * 匯入的出發日期來源：原文有寫就用原文的（不是預設）；
 * 原文沒寫就沿用行程現在的日期，但標成預設，畫面要提醒使用者改。
 */
export function resolveImportedStartDate(
  importedStartDate: string | undefined,
  currentStartDate: string | undefined,
): { startDate?: string; startDateIsDefault: boolean } {
  if (importedStartDate) return { startDate: importedStartDate, startDateIsDefault: false }
  return { startDate: currentStartDate, startDateIsDefault: true }
}

/**
 * 檢查結果裡「出發日期是系統補的」那則提醒：依目前狀態即時算，不在匯入當下寫死。
 * 使用者在 STEP 01 改掉日期（startDateIsDefault 清掉）後提醒就消失，
 * 不會留著舊的預設日期繼續叫人改。
 */
export function defaultStartDateNote(plan: Pick<PlannerState, 'startDate' | 'startDateIsDefault'>): string | null {
  if (!plan.startDateIsDefault) return null
  return `出發日期：原文沒寫，先用預設的 ${plan.startDate}，記得改成你的出發日（STEP 01）`
}

/** 套進行程：整份取代天數、站點、住宿、航班（重複匯入同一段不會變兩份） */
export function applyOwnTripToPlan(plan: PlannerState, result: OwnTripResult, opts: { title?: string } = {}): void {
  plan.days = result.days
  // 舊的站都被取代了，留下的自訂地點只保留還有天在用的（例如共用的住宿不會有，這裡全換新）
  const used = new Set(result.days.flatMap((d) => d.placeIds))
  plan.customPlaces = [
    ...(plan.customPlaces || []).filter((p) => used.has(p.id)),
    ...result.places.filter((p) => !(plan.customPlaces || []).some((c) => c.id === p.id)),
  ]
  // 原文寫租車／自駕就把整趟移動方式改成自駕：移動時間與票券試算才不會用大眾運輸算
  if (result.transportMode) plan.transportMode = result.transportMode
  plan.hotels = result.hotels
  plan.hotel = undefined
  plan.hotelNote = undefined
  // 原文沒寫航班就不動原本填的航班
  if (result.flight) {
    plan.flight = { ...(plan.flight || { arrivalTime: '', departureTime: '' }), ...result.flight }
  }
  if (opts.title) plan.title = opts.title
}
