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
  /** [主據點, 可選的第二據點…]：第 0 個是主據點，後面每一個都能選來過夜 */
  regions: BaseRegion[]
  /** 換住宿時第二區住幾晚（依總天數） */
  secondNights: (days: number) => number
  /** 同機場進出又選換住宿：第二區排在中間（札幌→函館→札幌）或排在最後一晚前（高松→松山→高松） */
  roundTripPlacement: 'middle' | 'beforeLast'
}

export const MULTI_BASE_MIN_DAYS = 5

export const MULTI_BASE_CITIES: Partial<Record<CityId, MultiBaseCity>> = {
  // 河口湖：東京往富士五湖單程約 2 小時 15 分，當天來回玩不完。
  // 這一帶 12 公里內有 21 個非餐廳景點（大石公園、忍野八海、新倉山淺間、
  // 富士急樂園、西湖療癒之里…），撐得起住一到兩晚，而且池裡本來就有河口湖站。
  // 同機場進出預設不換，要換才換——auto 的行程完全不受影響。
  tokyo: {
    regions: [
      { key: 'tokyo', label: '東京', airports: [{ code: 'NRT', name: '成田' }] },
      {
        key: 'kawaguchiko',
        label: '河口湖',
        airports: [],
        hotel: { id: 'hotel-placeholder-tokyo-kawaguchiko', name: '住宿（暫以河口湖站出發）', nearestStation: '河口湖站', lat: 35.5009, lng: 138.7556 }
      }
    ],
    // 至少 2 晚。實測只給 1 晚時那一晚會落在換宿日上——那天整天還在東京，
    // 隔天就搬回來，大石公園根本沒排進去，等於白換一次飯店。
    // 2 晚才會長出一個完整的河口湖日。
    secondNights: (days) => (days >= 10 ? 3 : 2),
    roundTripPlacement: 'middle'
  },
  // 札幌⇄函館特急單程約 3.5–4 小時，當天來回不成立
  hokkaido: {
    regions: [
      { key: 'sapporo', label: '札幌', airports: [{ code: 'CTS', name: '新千歲' }] },
      {
        key: 'hakodate',
        label: '函館',
        airports: [{ code: 'HKD', name: '函館' }],
        hotel: { id: 'hotel-placeholder-hokkaido-hakodate', name: '住宿（暫以函館站出發）', nearestStation: '函館站', lat: 41.7737, lng: 140.7264 }
      },
      // 以下三個是「想住可以選」，不會被自動提議：登別・洞爺湖池子很薄（附近景點少），
      // 表單上選了會先提醒那天排得鬆；小樽、旭川當天來回成立，住一晚是個人偏好。
      {
        key: 'noboribetsu',
        label: '登別・洞爺湖',
        airports: [],
        hotel: { id: 'hotel-placeholder-hokkaido-noboribetsu', name: '住宿（暫以登別溫泉出發）', nearestStation: '登別溫泉', lat: 42.497, lng: 141.145 }
      },
      {
        key: 'otaru',
        label: '小樽',
        airports: [],
        hotel: { id: 'hotel-placeholder-hokkaido-otaru', name: '住宿（暫以小樽站出發）', nearestStation: '小樽站', lat: 43.197, lng: 141.002 }
      },
      {
        key: 'asahikawa',
        label: '旭川',
        airports: [],
        hotel: { id: 'hotel-placeholder-hokkaido-asahikawa', name: '住宿（暫以旭川站出發）', nearestStation: '旭川站', lat: 43.763, lng: 142.358 }
      }
    ],
    secondNights: (days) => (days >= 10 ? 4 : days >= 8 ? 3 : days >= 6 ? 2 : 1),
    roundTripPlacement: 'middle'
  },
  // 大阪⇄京都：新快速約 30 分，當天來回成立——但「成立」不等於排得進去。
  // 分天聚落要求「從住宿來回」不超過當天移動上限（大眾運輸 210 分），而住難波時
  // 實測金閣寺 244 分、二條城 238 分、清水寺 238 分、嵐山 224 分，全部超標，
  // 四個都不能當一天的種子。清水寺偶爾出現是搭伏見稻荷（110 分）的便車被收進同團，
  // 嵐山在西邊 13 公里搭不上任何一團，所以 3～7 天各跑 10 次一次都沒排到。
  // 京都沒有自己的機場：airports 留空，程式會「那區不放機場站」，進出都走 KIX。
  kansai: {
    regions: [
      { key: 'osaka', label: '大阪', airports: [{ code: 'KIX', name: '關西' }] },
      {
        key: 'kyoto',
        label: '京都',
        airports: [],
        hotel: { id: 'hotel-placeholder-kansai-kyoto', name: '住宿（暫以京都站出發）', nearestStation: '京都站', lat: 34.9858, lng: 135.7588 }
      },
      // 神戶當天來回成立（從難波來回 100 分，上限 210），所以不會被自動提議。
      // 但「去得到」不等於「不想住」——想看神戶港夜景、想泡有馬溫泉的人，
      // 住一晚是合理的，所以讓它可以選。沒有自己的機場，進出都走 KIX。
      //
      // 有馬溫泉、奈良池子薄（附近非餐廳景點少），2026-12-27 靖雯定案：
      // 可以選，但表單預覽要先講那天會排得比較鬆，不再用「不給選」擋。
      {
        key: 'kobe',
        label: '神戶',
        airports: [],
        hotel: { id: 'hotel-placeholder-kansai-kobe', name: '住宿（暫以三宮站出發）', nearestStation: '三ノ宮站', lat: 34.695, lng: 135.195 }
      },
      {
        key: 'arima',
        label: '有馬溫泉',
        airports: [],
        hotel: { id: 'hotel-placeholder-kansai-arima', name: '住宿（暫以有馬溫泉站出發）', nearestStation: '有馬溫泉站', lat: 34.797, lng: 135.248 }
      },
      {
        key: 'nara',
        label: '奈良',
        airports: [],
        hotel: { id: 'hotel-placeholder-kansai-nara', name: '住宿（暫以奈良站出發）', nearestStation: '奈良站', lat: 34.68, lng: 135.819 }
      }
    ],
    // 大阪⇄京都只有 30 分鐘，住一晚就划得來，不必像北海道（特急 4 小時）那樣
    // 住滿兩晚才值得搬行李。5 天給 1 晚＝大阪進出、京都兩天一夜，這是最常見的走法。
    secondNights: (days) => (days >= 8 ? 4 : days >= 7 ? 3 : days >= 6 ? 2 : 1),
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
      },
      {
        key: 'kochi',
        label: '高知',
        airports: [{ code: 'KCZ', name: '高知龍馬' }],
        hotel: { id: 'hotel-placeholder-shikoku-kochi', name: '住宿（暫以高知站出發）', nearestStation: '高知站', lat: 33.5670, lng: 133.5436 }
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

/**
 * 第二據點可以住幾晚：使用者在表單上自己選，沒選就用城市的預設。
 *
 * 上限是 days - 3，為了讓最後一晚回到主據點——回程機場在主據點那邊，
 * 最後一天還在第二據點的話等於帶著行李趕飛機。
 */
export function secondNightsRange(
  city: MultiBaseCity,
  days: number,
): { min: number; max: number; fallback: number } {
  const max = Math.max(1, days - 3)
  return { min: 1, max, fallback: Math.min(Math.max(1, city.secondNights(days)), max) }
}

/** 機場代碼屬於哪一區（0 是主據點）；不認得就當主據點 */
export function regionIndexOfAirport(city: MultiBaseCity, code: string | undefined): number {
  if (!code) return 0
  const idx = city.regions.findIndex((r) => r.airports.some((a) => a.code === code))
  if (idx >= 0) return idx
  return 0
}

/** 中途過夜的一段：住哪一區、幾晚。順序就是行程順序。 */
export interface BaseStay {
  region: number
  nights: number
}

export interface BasePlan {
  /** 每天早上從哪一區出發（0／1）；換住宿那天晚上住下一天的那區 */
  regionByDay: number[]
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
  choice: HotelSwitchChoice = 'auto',
  /** 使用者在表單上選的第二據點晚數；沒給就用城市預設 */
  secondNightsChoice?: number,
  /** 要住哪一個第二據點（regions 的索引）；沒給就用第 1 個 */
  secondRegionChoice?: number,
  /** 中途過夜的完整安排（可多段）；給了就以它為準，secondNights/Region 只當舊路徑 */
  stays?: BaseStay[]
): BasePlan {
  const inRegion = regionIndexOfAirport(city, flight?.outboundToCode)
  const outRegion = regionIndexOfAirport(city, flight?.returnFromCode)
  const single = (): BasePlan => ({ regionByDay: Array.from({ length: days }, () => inRegion), switches: false })
  // 想住的那一區；超出範圍或指到主據點就退回第 1 個
  const wantRegion =
    secondRegionChoice != null && secondRegionChoice > 0 && secondRegionChoice < city.regions.length
      ? secondRegionChoice
      : 1
  if (days < MULTI_BASE_MIN_DAYS) return single()
  const wantSwitch = choice === 'switch' || (choice === 'auto' && inRegion !== outRegion)
  if (!wantSwitch) return single()
  if (stays?.length) return planFromStays(city, days, inRegion, outRegion, stays)
  const nights = days - 1
  const range = secondNightsRange(city, days)
  const secondNights =
    secondNightsChoice == null
      ? range.fallback
      : Math.min(Math.max(Math.round(secondNightsChoice), range.min), range.max)
  if (inRegion !== outRegion) {
    // 沿路換：先住進境那區，最後幾晚住出境那區（第二區晚數照表，從進境區算起時對調）
    const outNights = outRegion !== inRegion ? secondNights : nights - secondNights
    const inNights = nights - outNights
    // 第 idx 天早上的據點：前 inNights 晚住進境區，第 inNights 天早上還在進境區（當天移動）
    return { regionByDay: Array.from({ length: days }, (_, idx) => (idx <= inNights ? inRegion : outRegion)), switches: true }
  }
  // 同機場進出卻選換住宿：另一區插在中間或最後一晚前
  const other = inRegion === 0 ? wantRegion : 0
  const otherNights = inRegion === 0 ? secondNights : nights - secondNights
  const beforeNights =
    city.roundTripPlacement === 'middle' ? Math.ceil((nights - otherNights) / 2) : nights - otherNights - 1
  return {
    regionByDay: Array.from({ length: days }, (_, idx) =>
      idx > beforeNights && idx <= beforeNights + otherNights ? other : inRegion
    ),
    switches: true
  }
}

/**
 * 依使用者選的過夜段排每晚住哪：頭尾留給進出機場那區。
 * 同機場進出：中段夾在中間，頭尾盡量平分（頭尾各至少 1 晚）。
 * 不同機場：先住進境區，中段依序，最後住出境區（出境區段在 stays 裡、排最後）。
 * 晚數超過可用額度就從最後一段往前裁，裁到 0 的段消失——表單已先擋，這裡是保險。
 */
export function baseStaySegments(
  city: MultiBaseCity,
  days: number,
  flight: Pick<FlightSchedule, 'outboundToCode' | 'returnFromCode'> | undefined,
  stays: BaseStay[]
): Array<{ region: number; nights: number }> {
  return segmentsOf(
    city,
    days,
    regionIndexOfAirport(city, flight?.outboundToCode),
    regionIndexOfAirport(city, flight?.returnFromCode),
    stays
  )
}

function planFromStays(
  city: MultiBaseCity,
  days: number,
  inRegion: number,
  outRegion: number,
  stays: BaseStay[]
): BasePlan {
  const segs = segmentsOf(city, days, inRegion, outRegion, stays)
  const nightsSeq = segs.flatMap((s) => Array.from({ length: s.nights }, () => s.region))
  return { regionByDay: [inRegion, ...nightsSeq].slice(0, days), switches: segs.length > 1 }
}

function segmentsOf(
  city: MultiBaseCity,
  days: number,
  inRegion: number,
  outRegion: number,
  stays: BaseStay[]
): Array<{ region: number; nights: number }> {
  const totalNights = days - 1
  const clean = stays
    .filter((s) => s.region > 0 && s.region < city.regions.length && s.region !== inRegion && s.nights >= 1)
    .map((s) => ({ region: s.region, nights: Math.round(s.nights) }))
  if (inRegion === outRegion) {
    const budget = Math.max(0, totalNights - 2)
    let used = 0
    const mid: Array<{ region: number; nights: number }> = []
    for (const s of clean) {
      const n = Math.min(s.nights, budget - used)
      if (n <= 0) break
      mid.push({ region: s.region, nights: n })
      used += n
    }
    const rest = totalNights - used
    const before = Math.floor(rest / 2)
    return [
      { region: inRegion, nights: before },
      ...mid,
      { region: inRegion, nights: rest - before }
    ].filter((s) => s.nights > 0)
  }
  const budget = Math.max(0, totalNights - 1)
  let used = 0
  const mid: Array<{ region: number; nights: number }> = []
  for (const s of clean) {
    const n = Math.min(s.nights, budget - used)
    if (n <= 0) break
    mid.push({ region: s.region, nights: n })
    used += n
  }
  return [{ region: inRegion, nights: totalNights - used }, ...mid].filter((s) => s.nights > 0)
}

/** 進出機場選單：新千歲（札幌）、函館 */
export function baseAirportOptions(city: MultiBaseCity): Array<BaseAirport & { label: string }> {
  return city.regions.flatMap((r) =>
    r.airports.map((a) => ({ ...a, label: a.name === r.label ? a.name : `${a.name}（${r.label}）` }))
  )
}

/** 住宿選項的文案：都住大阪（不用換飯店）／中途換飯店（住到京都、神戶…） */
export function hotelSwitchLabels(
  city: MultiBaseCity,
  days: number,
  flight: Pick<FlightSchedule, 'outboundToCode' | 'returnFromCode'> | undefined,
  secondRegionChoice?: number
): { single: string; singleDesc: string; switch: string; switchDesc: string; autoChoice: 'single' | 'switch' } {
  const inRegion = regionIndexOfAirport(city, flight?.outboundToCode)
  const outRegion = regionIndexOfAirport(city, flight?.returnFromCode)
  const others = city.regions.filter((_, i) => i !== inRegion && i !== outRegion).map((r) => r.label)
  return {
    single: `都住${city.regions[inRegion].label}`,
    // 不同機場進出還選都住一區：回程那段長途移動行程裡不排，先講清楚
    singleDesc:
      inRegion === outRegion
        ? '不用換飯店'
        : `不換飯店，回程自己到${city.regions[outRegion].label}機場`,
    switch: inRegion === outRegion ? '中途換飯店' : '沿路換飯店',
    switchDesc:
      inRegion === outRegion
        ? `住到${others.join('、')}`
        : `最後幾晚住${city.regions[outRegion].label}`,
    autoChoice: inRegion === outRegion ? 'single' : 'switch'
  }
}
