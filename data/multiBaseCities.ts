// 多據點城市（2026-12-23 靖雯定案：換住宿看進出機場）
// - A 進 A 出：預設住同一個地方（進出的那一區）
// - A 進 B 出：預設沿路換住宿，最後一晚住出境機場那一區
// - 使用者可以改預設（一個地方住到底／沿路換住宿）
// - 4 天以下一律不換、不問；5 天以上才顯示選項
// 自己填了飯店：尊重單據點，不擅自換住宿。
import type { CityId, FlightSchedule, Place } from '~/types/travel'

export interface BaseAirport {
  code: string
  /** 機場名（寫進航班的抵達／出發機場） */
  name: string
}

export interface BaseRegion {
  key: string
  /** 地區名（住宿選項文案：札幌 → 函館） */
  label: string
  airports: BaseAirport[]
  /** 第二區的佔位住宿（第一區用城市本身的佔位住宿） */
  hotel?: Pick<Place, 'id' | 'name' | 'nearestStation' | 'lat' | 'lng'>
}

export interface MultiBaseCity {
  /** [主據點, 第二據點] */
  regions: [BaseRegion, BaseRegion]
  /** 換住宿時第二區住幾晚（依總天數） */
  secondNights: (days: number) => number
  /** 同機場進出又選換住宿：第二區排在中間（札幌→函館→札幌）或排在最後一晚前（高松→松山→高松） */
  roundTripPlacement: 'middle' | 'beforeLast'
}

export const MULTI_BASE_MIN_DAYS = 5

export const MULTI_BASE_CITIES: Partial<Record<CityId, MultiBaseCity>> = {
  // 札幌⇄函館特急單程約 3.5–4 小時，當天來回不成立
  hokkaido: {
    regions: [
      { key: 'sapporo', label: '札幌', airports: [{ code: 'CTS', name: '新千歲' }] },
      {
        key: 'hakodate',
        label: '函館',
        airports: [{ code: 'HKD', name: '函館' }],
        hotel: { id: 'hotel-placeholder-hokkaido-hakodate', name: '住宿（暫以函館站出發）', nearestStation: '函館站', lat: 41.7737, lng: 140.7264 }
      }
    ],
    secondNights: (days) => (days >= 10 ? 4 : days >= 8 ? 3 : days >= 6 ? 2 : 1),
    roundTripPlacement: 'middle'
  },
  // 高松⇄松山特急約 2.5 小時
  shikoku: {
    regions: [
      { key: 'takamatsu', label: '高松', airports: [{ code: 'TAK', name: '高松' }] },
      {
        key: 'matsuyama',
        label: '松山',
        airports: [{ code: 'MYJ', name: '松山' }],
        hotel: { id: 'hotel-placeholder-shikoku-matsuyama', name: '住宿（暫以松山站出發）', nearestStation: '松山站', lat: 33.8404, lng: 132.7717 }
      }
    ],
    secondNights: (days) => (days >= 7 ? 3 : days >= 5 ? 2 : 1),
    roundTripPlacement: 'beforeLast'
  }
}

export type HotelSwitchChoice = 'auto' | 'switch' | 'single'

export function multiBaseCityFor(cityId: CityId | string | undefined): MultiBaseCity | null {
  return (cityId && MULTI_BASE_CITIES[cityId as CityId]) || null
}

/** 這趟要不要問「住宿安排」：多據點城市、5 天以上、不是當地路線 */
export function showsHotelSwitchOption(cityId: CityId | string | undefined, days: number): boolean {
  return Boolean(multiBaseCityFor(cityId)) && days >= MULTI_BASE_MIN_DAYS
}

/** 機場代碼屬於哪一區（0 主據點、1 第二據點）；不認得就當主據點 */
export function regionIndexOfAirport(city: MultiBaseCity, code: string | undefined): 0 | 1 {
  if (code && city.regions[1].airports.some((a) => a.code === code)) return 1
  return 0
}

export interface BasePlan {
  /** 每天早上從哪一區出發（0／1）；換住宿那天晚上住下一天的那區 */
  regionByDay: Array<0 | 1>
  /** 有沒有換住宿 */
  switches: boolean
}

/**
 * 依進出機場與使用者選擇排每天的據點。
 * auto：進出同一區住一個地方；不同區沿路換。
 */
export function planBases(
  city: MultiBaseCity,
  days: number,
  flight: Pick<FlightSchedule, 'outboundToCode' | 'returnFromCode'> | undefined,
  choice: HotelSwitchChoice = 'auto'
): BasePlan {
  const inRegion = regionIndexOfAirport(city, flight?.outboundToCode)
  const outRegion = regionIndexOfAirport(city, flight?.returnFromCode)
  const single = (): BasePlan => ({ regionByDay: Array.from({ length: days }, () => inRegion), switches: false })
  if (days < MULTI_BASE_MIN_DAYS) return single()
  const wantSwitch = choice === 'switch' || (choice === 'auto' && inRegion !== outRegion)
  if (!wantSwitch) return single()
  const nights = days - 1
  if (inRegion !== outRegion) {
    // 沿路換：先住進境那區，最後幾晚住出境那區（第二區晚數照表，從進境區算起時對調）
    const outNights = outRegion === 1 ? city.secondNights(days) : nights - city.secondNights(days)
    const inNights = nights - outNights
    // 第 idx 天早上的據點：前 inNights 晚住進境區，第 inNights 天早上還在進境區（當天移動）
    return { regionByDay: Array.from({ length: days }, (_, idx) => (idx <= inNights ? inRegion : outRegion)), switches: true }
  }
  // 同機場進出卻選換住宿：另一區插在中間或最後一晚前
  const other: 0 | 1 = inRegion === 0 ? 1 : 0
  const otherNights = inRegion === 0 ? city.secondNights(days) : nights - city.secondNights(days)
  const beforeNights =
    city.roundTripPlacement === 'middle' ? Math.ceil((nights - otherNights) / 2) : nights - otherNights - 1
  return {
    regionByDay: Array.from({ length: days }, (_, idx) =>
      idx > beforeNights && idx <= beforeNights + otherNights ? other : inRegion
    ),
    switches: true
  }
}

/** 進出機場選單：新千歲（札幌）、函館 */
export function baseAirportOptions(city: MultiBaseCity): Array<BaseAirport & { label: string }> {
  return city.regions.flatMap((r) =>
    r.airports.map((a) => ({ ...a, label: a.name === r.label ? a.name : `${a.name}（${r.label}）` }))
  )
}

/** 住宿選項的文案：一個地方住到底（札幌）／沿路換住宿（札幌 → 函館） */
export function hotelSwitchLabels(
  city: MultiBaseCity,
  days: number,
  flight: Pick<FlightSchedule, 'outboundToCode' | 'returnFromCode'> | undefined
): { single: string; singleDesc: string; switch: string; switchDesc: string; autoChoice: 'single' | 'switch' } {
  const inRegion = regionIndexOfAirport(city, flight?.outboundToCode)
  const outRegion = regionIndexOfAirport(city, flight?.returnFromCode)
  const route = planBases(city, days, flight, 'switch').regionByDay
  const legs = route.filter((r, i) => i === 0 || r !== route[i - 1])
  const otherRegion = city.regions[inRegion === 0 ? 1 : 0].label
  return {
    single: `都住${city.regions[inRegion].label}`,
    // 不同機場進出還選都住一區：回程那段長途移動行程裡不排，先講清楚
    singleDesc:
      inRegion === outRegion
        ? `不用換飯店，${otherRegion}太遠不排`
        : `不用換飯店，回程當天要自己從${city.regions[inRegion].label}到${city.regions[outRegion].label}機場`,
    switch: legs.map((r) => city.regions[r].label).join(' → '),
    switchDesc: legs.length > 2 ? '中途換兩次飯店' : '中途換一次飯店',
    autoChoice: inRegion === outRegion ? 'single' : 'switch'
  }
}
