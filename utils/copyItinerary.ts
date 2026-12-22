import { getPlaceById } from '~/data/places'
import { isLocalItinerary } from '~/utils/tripKind'
import type {
  FlightSchedule,
  ItineraryPassItem,
  PlannerState,
  PublicItinerary
} from '~/types/travel'

// 依套票的 useDays 文字（例如 "Day 1 · Day 5"、"Day 2 – Day 4"、"全日"）
// 判斷該套票是否適用於指定天數，複製範本時把套票掛回對應天。
export function passesForDay(
  itinerary: PublicItinerary,
  dayNumber: number
): ItineraryPassItem[] {
  return itinerary.recommendedPasses.filter((pass) => {
    const text = pass.useDays
    if (text.includes('全程') || text.includes('全日')) return true
    const rangeMatch = text.match(/Day\s*(\d+)\s*[–-]\s*Day\s*(\d+)/i)
    if (rangeMatch) {
      const start = Number(rangeMatch[1])
      const end = Number(rangeMatch[2])
      return dayNumber >= start && dayNumber <= end
    }
    const dayMatches = Array.from(text.matchAll(/Day\s*(\d+)/gi)).map((m) =>
      Number(m[1])
    )
    if (dayMatches.includes(dayNumber)) return true
    if (
      text.includes('機場') &&
      (dayNumber === 1 || dayNumber === itinerary.days.length)
    ) {
      return true
    }
    return false
  })
}

// 把公開行程複製成一份可編輯的規劃器草稿：
// 站點、順序、停留時間、交通段照抄，作者、旅遊日期、航班、住宿不帶過來
// （航班與出發日可由呼叫端補填自己的）。
export function buildPlannerStateFromItinerary(
  itinerary: PublicItinerary,
  options: { startDate?: string; flight?: FlightSchedule } = {}
): PlannerState {
  const resolveStopPlace = (placeId: string) =>
    itinerary.customPlaces?.find((place) => place.id === placeId) ||
    getPlaceById(placeId)

  return {
    id: `copy-${itinerary.slug}`,
    title: `${itinerary.cityName} 自訂版：${itinerary.title}`,
    cityId: itinerary.cityId,
    customDestination: itinerary.customDestination,
    startDate: options.startDate,
    transportMode: itinerary.transportMode === '自駕為主' ? 'car' : 'transit',
    // 當地路線（一日遊、Pass 路線）複製後也是當地路線，不帶航班
    ...(isLocalItinerary(itinerary) ? { tripKind: 'local' as const } : {}),
    flight: isLocalItinerary(itinerary) ? undefined : options.flight,
    customPlaces: itinerary.customPlaces,
    // 旅人投稿的票券是作者自己買過的；站方上稿的是推薦讀者買的，不能預設成已購
    ownedPassIds: itinerary.isCommunity && !itinerary.editorial
      ? itinerary.recommendedPasses.map((p) => p.id)
      : undefined,
    days: itinerary.days.map((day) => {
      const stayOverrides: Record<number, number> = {}
      const stopStartOverrides: Record<number, string> = {}
      const stopNotes: Record<number, string> = {}
      const segmentOverrides: PlannerState['days'][number]['segmentOverrides'] = {}
      const segmentPasses: Record<number, string> = {}
      day.stops.forEach((s, idx) => {
        const stay = s.stayMinutes ?? resolveStopPlace(s.placeId)?.stayMinutes
        if (stay) stayOverrides[idx] = stay
        if (s.startTime) stopStartOverrides[idx] = s.startTime
        if (s.note) stopNotes[idx] = s.note
        if (s.transportToNext) {
          segmentOverrides[idx] = {
            mode: s.transportToNext.mode,
            minutes: s.transportToNext.minutes,
            bufferMinutes: s.transportToNext.gapMinutes || undefined
          }
          if (s.transportToNext.passId) segmentPasses[idx] = s.transportToNext.passId
        }
      })
      return {
        dayNumber: day.dayNumber,
        title: day.title,
        placeIds: day.stops.map((s) => s.placeId),
        stayOverrides,
        stopStartOverrides,
        stopNotes,
        segmentOverrides,
        ...(Object.keys(segmentPasses).length ? { segmentPasses } : {}),
        passIds: passesForDay(itinerary, day.dayNumber).map((p) => p.id)
      }
    })
  }
}
