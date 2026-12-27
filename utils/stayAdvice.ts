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
import { estimateTravelMinutes } from '~/utils/routeMath'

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
