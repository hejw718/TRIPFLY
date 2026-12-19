// ── 遠距離站點防呆 ──
// 跨城市行程本身合理（整天換城市、長途火車／航班段），不該誤報。
// 只抓「當天孤立遠站」：離今天其他站都超過 100 公里、今天其他站自己
// 形成一個群聚（至少兩站彼此在 100 公里內），且不是交通樞紐、相鄰段
// 也不是已標記的長途交通段——例如北九州 Day1 混入神戶港塔（626 公里）。
import type { Place, PlannerState } from '~/types/travel'
import { calculateDistanceKm, isAirportPlace, isHotelPlace } from '~/utils/routeMath'

export const FAR_STOP_THRESHOLD_KM = 100

type DaySegments = Pick<PlannerState['days'][number], 'segmentPasses' | 'segmentOverrides'>

export function isLocatedPlace(place: Pick<Place, 'lat' | 'lng'> | null | undefined): boolean {
  return Boolean(
    place &&
      Number.isFinite(place.lat) &&
      Number.isFinite(place.lng) &&
      !(place.lat === 0 && place.lng === 0),
  )
}

// 機場／車站／港口這類交通樞紐本身就是跨城市移動的端點，不算孤立遠站
export function isTransportHubPlace(place: Place): boolean {
  return (
    isAirportPlace(place) ||
    (place.category || '').includes('交通') ||
    /車站|駅|station|港口|碼頭|ferry/i.test(place.name || '') ||
    (place.tags || []).some((t) => /車站|機場|港口|交通/.test(t))
  )
}

function dayLocatedPlaces(places: Place[], excludeIdx?: number): { place: Place; idx: number }[] {
  return places
    .map((place, idx) => ({ place, idx }))
    .filter(({ place, idx }) => idx !== excludeIdx && isLocatedPlace(place))
}

// 今天其他站是否形成群聚（至少兩站彼此在門檻內）：沒有群聚就無從判斷孤立，
// 例如整天只有一兩站、或當天本來就跨城市移動，不警告。
function dayHasCluster(others: { place: Place }[]): boolean {
  for (let i = 0; i < others.length; i++) {
    for (let j = i + 1; j < others.length; j++) {
      const a = others[i].place
      const b = others[j].place
      if (calculateDistanceKm(a.lat, a.lng, b.lat, b.lng) <= FAR_STOP_THRESHOLD_KM) {
        return true
      }
    }
  }
  return false
}

// 相鄰段是不是已知的長途交通段：相鄰站是交通樞紐（搭火車／飛機進新城市）、
// 該段標了交通套票、或使用者手動把該段移動時間設成 45 分鐘以上。
export function hasLongDistanceTransportContext(
  places: Place[],
  day: DaySegments | undefined,
  insertIdx: number,
): boolean {
  const prev = places[insertIdx - 1]
  const next = places[insertIdx]
  if ((prev && isTransportHubPlace(prev)) || (next && isTransportHubPlace(next))) {
    return true
  }
  const segIdx = insertIdx - 1
  if (segIdx < 0) return false
  if (day?.segmentPasses?.[segIdx]) return true
  const overrideMinutes = day?.segmentOverrides?.[segIdx]?.minutes
  return typeof overrideMinutes === 'number' && overrideMinutes >= 45
}

/** 候選站是不是「今天的孤立遠站」；insertIdx 是要插入的位置（預設加在天末） */
export function farStopInfo(
  place: Place,
  places: Place[],
  day: DaySegments | undefined,
  insertIdx: number = places.length,
): { km: number; nearestName: string } | null {
  // 住宿是移動端點（多據點換住宿日住宿本來就離當天景點遠），不算孤立遠站
  if (!isLocatedPlace(place) || isTransportHubPlace(place) || isHotelPlace(place)) return null
  const others = dayLocatedPlaces(places)
  if (others.length < 2 || !dayHasCluster(others)) return null
  let nearest: { km: number; nearestName: string } | null = null
  for (const { place: other } of others) {
    const km = calculateDistanceKm(place.lat, place.lng, other.lat, other.lng)
    if (!nearest || km < nearest.km) nearest = { km, nearestName: other.name }
  }
  if (!nearest || nearest.km <= FAR_STOP_THRESHOLD_KM) return null
  if (hasLongDistanceTransportContext(places, day, insertIdx)) return null
  return nearest
}

/**
 * 當天已排的孤立遠站（離其他站都超過門檻、其他站自成群聚，且相鄰段不是長途交通段）。
 * 整天換城市（站彼此靠近）或跨城市移動日（兩端各有群聚）不會誤報。
 */
export function findFarStops(
  places: Place[],
  day: DaySegments | undefined,
): { idx: number; km: number }[] {
  const farStops: { idx: number; km: number }[] = []
  places.forEach((p, idx) => {
    if (!isLocatedPlace(p) || isTransportHubPlace(p) || isHotelPlace(p)) return
    const others = dayLocatedPlaces(places, idx)
    if (others.length < 2 || !dayHasCluster(others)) return
    let nearestKm = Infinity
    for (const { place: other } of others) {
      nearestKm = Math.min(nearestKm, calculateDistanceKm(p.lat, p.lng, other.lat, other.lng))
    }
    if (nearestKm <= FAR_STOP_THRESHOLD_KM) return
    // 相鄰段是長途交通段（前／後站是樞紐、標了套票或手動長移動時間）就不報：
    // 用站前段（idx）與站後段（idx + 1）兩個插入位置都檢查一次。
    if (
      hasLongDistanceTransportContext(places, day, idx) ||
      hasLongDistanceTransportContext(places, day, idx + 1)
    ) {
      return
    }
    farStops.push({ idx, km: nearestKm })
  })
  return farStops
}
