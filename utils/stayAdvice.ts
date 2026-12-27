// 勾了遠方的必去站時，提示換一個現有據點會順很多。
//
// 文件上的原則是「單程 2 小時以上建議住一晚」，但照字面做不起來：
// 該提議過夜的幾個區裡，天橋立和河口湖根本沒有住宿據點可住
// （東京整個城市還不支援換宿）。所以有用的建議不是「住到那裡去」，
// 而是「換成離它最近的現有據點」——住京都去天橋立比住大阪省 32 分鐘。
//
// 這支只回答「該不該提」與「提哪個」，不動生成器的排法。
import type { CityId, Place } from '~/types/travel'
import { dayTripAreaAt, type DayTripArea } from '~/data/dayTripAreas'
import { multiBaseCityFor } from '~/data/multiBaseCities'
import { calculateDistanceKm, estimateTravelMinutes } from '~/utils/routeMath'
import { getPlacesByCity } from '~/data/places'
import { buildPlaceholderHotel } from '~/data/sampleHotels'

/** 主據點單程超過這個分鐘數才值得提（文件的 2 小時原則） */
export const STAY_ADVICE_MIN_TRIP_MIN = 120
/** 換據點至少要省這麼多分鐘才提，不然是雜訊 */
export const STAY_ADVICE_MIN_SAVING_MIN = 30

export interface StayAdvice {
  area: DayTripArea
  fromCurrentMin: number
  baseKey: string
  baseLabel: string
  fromBaseMin: number
  savedMin: number
  message: string
}

const at = (lat: number, lng: number): Place =>
  ({ id: '', name: '', lat, lng, category: '景點', stayMinutes: 0 } as Place)

const oneWay = (from: { lat: number; lng: number }, to: { lat: number; lng: number }) =>
  Math.round(estimateTravelMinutes(at(from.lat, from.lng), at(to.lat, to.lng)).minutes)

export function stayAdviceFor(
  cityId: CityId | string | undefined,
  place: Pick<Place, 'lat' | 'lng' | 'name'>,
  currentBase: { lat: number; lng: number } | null | undefined,
  stayingKeys: Iterable<string> = []
): StayAdvice | null {
  const city = multiBaseCityFor(cityId)
  if (!city || !currentBase) return null
  const area = dayTripAreaAt(place.lat, place.lng)
  if (!area) return null

  const fromCurrentMin = oneWay(currentBase, area)
  if (fromCurrentMin <= STAY_ADVICE_MIN_TRIP_MIN) return null

  const already = new Set(stayingKeys)
  let best: { key: string; label: string; min: number } | null = null
  city.regions.forEach((region) => {
    if (!region.hotel || already.has(region.key)) return
    const min = oneWay(region.hotel, area)
    if (!best || min < best.min) best = { key: region.key, label: region.label, min }
  })
  if (!best) return null
  const pick = best as { key: string; label: string; min: number }

  const savedMin = fromCurrentMin - pick.min
  if (savedMin < STAY_ADVICE_MIN_SAVING_MIN) return null

  return {
    area,
    fromCurrentMin,
    baseKey: pick.key,
    baseLabel: pick.label,
    fromBaseMin: pick.min,
    savedMin,
    message:
      `你指定的「${place.name}」在${area.label}一帶，從現在住的地方過去單程約 ${fromCurrentMin} 分鐘。`
      + `有幾晚住${pick.label}的話只要 ${pick.min} 分鐘，來回省下約 ${savedMin * 2} 分鐘，`
      + `那天可以多排幾站。`
  }
}

// ── 中途據點：順路住一晚 ────────────────────────────────────────
//
// 不同機場進出時（札幌進、函館出），路上會經過的據點值得住一晚，
// 比「從札幌當天來回」少跑一趟。實測札幌→函館直走 240 分、
// 經登別・洞爺湖 238 分——登別根本就在路上，繞路成本是零。
//
// 其他順路的：函館→小樽經登別 +10%、札幌→函館經小樽 +17%、
// 大阪→有馬經神戶 +3%。不順路的差很遠：札幌→函館經旭川 +94%。
// 25% 這條線把兩群分得很開。

/** 繞路超過直走的這個比例就不算順路 */
export const MID_BASE_MAX_DETOUR_RATIO = 0.25
/** 撐得起住一晚的最少非餐廳景點數（跟 baseRegionContent 守門一致） */
export const MID_BASE_MIN_SIGHTS = 5

export interface MidBaseAdvice {
  baseKey: string
  baseLabel: string
  directMin: number
  viaMin: number
  extraMin: number
  sightCount: number
  message: string
}

const SIGHT_EXCLUDED = new Set(['住宿區域', '交通樞紐', '知名餐廳', '美食商圈'])

export function midBaseAdviceFor(
  cityId: CityId | string | undefined,
  inRegionIdx: number,
  outRegionIdx: number,
  stayingKeys: Iterable<string> = []
): MidBaseAdvice[] {
  const city = multiBaseCityFor(cityId)
  if (!city || inRegionIdx === outRegionIdx) return []
  // 主據點（第 0 區）沒有自己的佔位住宿，用城市的那一個——座標在樞紐站旁，
  // 不能拿池子重心代替：北海道的重心落在札幌與函館中間，整組距離都會算歪。
  const main = buildPlaceholderHotel(String(cityId))
  const pointOf = (idx: number) => city.regions[idx]?.hotel ?? (idx === 0 ? main : null)
  const a = pointOf(inRegionIdx)
  const b = pointOf(outRegionIdx)
  if (!a || !b) return []

  const directMin = oneWay(a, b)
  if (directMin < 60) return []
  const already = new Set(stayingKeys)

  const out: MidBaseAdvice[] = []
  city.regions.forEach((region, idx) => {
    if (idx === inRegionIdx || idx === outRegionIdx || !region.hotel) return
    if (already.has(region.key)) return
    const viaMin = oneWay(a, region.hotel) + oneWay(region.hotel, b)
    const extraMin = viaMin - directMin
    if (extraMin > directMin * MID_BASE_MAX_DETOUR_RATIO) return
    const sightCount = sightsNear(cityId, region.hotel)
    if (sightCount < MID_BASE_MIN_SIGHTS) return
    out.push({
      baseKey: region.key,
      baseLabel: region.label,
      directMin,
      viaMin,
      extraMin,
      sightCount,
      message:
        `${region.label}就在路上：直接過去要 ${directMin} 分鐘，`
        + (extraMin <= 5
          ? `中間住一晚幾乎不繞路`
          : `中間住一晚只多 ${extraMin} 分鐘`)
        + `，那一帶有 ${sightCount} 個景點，比當天來回少跑一趟。`
    })
  })
  return out.sort((x, y) => x.extraMin - y.extraMin)
}

function sightsNear(cityId: CityId | string | undefined, pt: { lat: number; lng: number }): number {
  if (!cityId) return 0
  return getPlacesByCity(cityId as CityId).filter(
    (p) => !SIGHT_EXCLUDED.has(p.category) && calculateDistanceKm(pt.lat, pt.lng, p.lat, p.lng) < 12
  ).length
}
