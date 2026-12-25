import type { CityId, FlightSchedule } from '~/types/travel'
import { withCombos, type BaseCityId } from '~/data/cityCombos'

export interface ResolvedFlightLeg {
  direction: 'outbound' | 'return'
  directionLabel: string
  airline: string
  flightNo: string
  fromCode: string
  fromName: string
  fromTerminal: string
  fromTzOffset: number // UTC 偏移小時數（台灣 +8、日韓 +9）
  departTime: string // 出發地當地時間 HH:MM
  toCode: string
  toName: string
  toTerminal: string
  toTzOffset: number
  arriveTime: string // 抵達地當地時間 HH:MM
  durationMinutes: number
  durationLabel: string
  tzDiffLabel: string // 例如 "時差 +1h" 或 "時差 -1h"
  baggageNote?: string // 例如 "各 15kg"
  timeNote?: string // 示範／推算時間標示，避免誤認已填真實航班
  timeNoteKind?: FlightTimeNoteKind // 同一件事給看攻略的人換說法（見 flightTimeNoteForReader）
}

export interface CitySampleFlightPair {
  outbound: Omit<ResolvedFlightLeg, 'durationMinutes' | 'durationLabel' | 'tzDiffLabel'>
  returnLeg: Omit<ResolvedFlightLeg, 'durationMinutes' | 'durationLabel' | 'tzDiffLabel'>
}

function parseHhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => Number(n) || 0)
  return h * 60 + m
}

function formatMinutesToHhmm(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440
  const h = Math.floor(normalized / 60)
  const m = normalized % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

// 精準計算跨時區實際飛行時數（扣除／加回兩地 UTC 時差）
export function calcFlightDurationMinutes(
  departLocal: string,
  fromTzOffset: number,
  arriveLocal: string,
  toTzOffset: number
): number {
  const depUtc = parseHhmmToMinutes(departLocal) - fromTzOffset * 60
  let arrUtc = parseHhmmToMinutes(arriveLocal) - toTzOffset * 60
  if (arrUtc <= depUtc) {
    arrUtc += 1440 // 跨午夜航班
  }
  return arrUtc - depUtc
}

export function formatFlightDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return '—'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h 00m`
}

// 依「已知當地抵達時間」與「合理飛行分鐘數」反推出發地當地時間（已考慮時差）
export function inferDepartTimeFromArrival(
  arriveLocal: string,
  fromTzOffset: number,
  toTzOffset: number,
  typicalFlightMinutes: number
): string {
  const arrUtc = parseHhmmToMinutes(arriveLocal) - toTzOffset * 60
  const depUtc = arrUtc - typicalFlightMinutes
  return formatMinutesToHhmm(depUtc + fromTzOffset * 60)
}

// 依「已知當地起飛時間」與「合理飛行分鐘數」推算抵達地當地時間（已考慮時差）
export function inferArrivalTimeFromDepart(
  departLocal: string,
  fromTzOffset: number,
  toTzOffset: number,
  typicalFlightMinutes: number
): string {
  const depUtc = parseHhmmToMinutes(departLocal) - fromTzOffset * 60
  const arrUtc = depUtc + typicalFlightMinutes
  return formatMinutesToHhmm(arrUtc + toTzOffset * 60)
}

// 六大城市真實合理航班示範（台灣 UTC+8 ⇄ 日韓 UTC+9，去程順風／回程逆風皆符合實際航程）
const BASE_SAMPLE_FLIGHTS: Record<BaseCityId, CitySampleFlightPair> = {
  tokyo: {
    outbound: {
      direction: 'outbound',
      directionLabel: '去程 OUTBOUND',
      airline: '星宇航空 STARLUX',
      flightNo: 'JX800',
      fromCode: 'TPE',
      fromName: '台北桃園',
      fromTerminal: 'T1',
      fromTzOffset: 8,
      departTime: '08:30',
      toCode: 'NRT',
      toName: '東京成田',
      toTerminal: 'T2',
      toTzOffset: 9,
      arriveTime: '12:30' // 實際飛行 3h 00m（+1h 時差）
    },
    returnLeg: {
      direction: 'return',
      directionLabel: '回程 RETURN',
      airline: '星宇航空 STARLUX',
      flightNo: 'JX803',
      fromCode: 'NRT',
      fromName: '東京成田',
      fromTerminal: 'T2',
      fromTzOffset: 9,
      departTime: '15:40',
      toCode: 'TPE',
      toName: '台北桃園',
      toTerminal: 'T1',
      toTzOffset: 8,
      arriveTime: '18:45' // 實際飛行 4h 05m（-1h 時差）
    }
  },
  kansai: {
    outbound: {
      direction: 'outbound',
      directionLabel: '去程 OUTBOUND',
      airline: '長榮航空 EVA Air',
      flightNo: 'BR132',
      fromCode: 'TPE',
      fromName: '台北桃園',
      fromTerminal: 'T2',
      fromTzOffset: 8,
      departTime: '08:30',
      toCode: 'KIX',
      toName: '大阪關西',
      toTerminal: 'T1',
      toTzOffset: 9,
      arriveTime: '12:10' // 實際飛行 2h 40m（+1h 時差）
    },
    returnLeg: {
      direction: 'return',
      directionLabel: '回程 RETURN',
      airline: '長榮航空 EVA Air',
      flightNo: 'BR131',
      fromCode: 'KIX',
      fromName: '大阪關西',
      fromTerminal: 'T1',
      fromTzOffset: 9,
      departTime: '13:20',
      toCode: 'TPE',
      toName: '台北桃園',
      toTerminal: 'T2',
      toTzOffset: 8,
      arriveTime: '15:25' // 實際飛行 3h 05m（-1h 時差）
    }
  },
  busan: {
    outbound: {
      direction: 'outbound',
      directionLabel: '去程 OUTBOUND',
      airline: '中華航空 China Airlines',
      flightNo: 'CI188',
      fromCode: 'TPE',
      fromName: '台北桃園',
      fromTerminal: 'T1',
      fromTzOffset: 8,
      departTime: '07:35',
      toCode: 'PUS',
      toName: '釜山金海',
      toTerminal: '國際航廈',
      toTzOffset: 9,
      arriveTime: '11:00' // 實際飛行 2h 25m（+1h 時差）
    },
    returnLeg: {
      direction: 'return',
      directionLabel: '回程 RETURN',
      airline: '中華航空 China Airlines',
      flightNo: 'CI189',
      fromCode: 'PUS',
      fromName: '釜山金海',
      fromTerminal: '國際航廈',
      fromTzOffset: 9,
      departTime: '12:00',
      toCode: 'TPE',
      toName: '台北桃園',
      toTerminal: 'T1',
      toTzOffset: 8,
      arriveTime: '13:40' // 實際飛行 2h 40m（-1h 時差）
    }
  },
  seoul: {
    outbound: {
      direction: 'outbound',
      directionLabel: '去程 OUTBOUND',
      airline: '長榮航空 EVA Air',
      flightNo: 'BR160',
      fromCode: 'TPE',
      fromName: '台北桃園',
      fromTerminal: 'T2',
      fromTzOffset: 8,
      departTime: '15:15',
      toCode: 'ICN',
      toName: '首爾仁川',
      toTerminal: 'T1',
      toTzOffset: 9,
      arriveTime: '18:45' // 實際飛行 2h 30m（+1h 時差）
    },
    returnLeg: {
      direction: 'return',
      directionLabel: '回程 RETURN',
      airline: '長榮航空 EVA Air',
      flightNo: 'BR159',
      fromCode: 'ICN',
      fromName: '首爾仁川',
      fromTerminal: 'T1',
      fromTzOffset: 9,
      departTime: '19:45',
      toCode: 'TPE',
      toName: '台北桃園',
      toTerminal: 'T2',
      toTzOffset: 8,
      arriveTime: '21:25' // 實際飛行 2h 40m（-1h 時差）
    }
  },
  okinawa: {
    outbound: {
      direction: 'outbound',
      directionLabel: '去程 OUTBOUND',
      airline: '星宇航空 STARLUX',
      flightNo: 'JX870',
      fromCode: 'TPE',
      fromName: '台北桃園',
      fromTerminal: 'T1',
      fromTzOffset: 8,
      departTime: '09:20',
      toCode: 'OKA',
      toName: '沖繩那霸',
      toTerminal: '國際航廈',
      toTzOffset: 9,
      arriveTime: '11:50' // 實際飛行 1h 30m（+1h 時差）
    },
    returnLeg: {
      direction: 'return',
      directionLabel: '回程 RETURN',
      airline: '星宇航空 STARLUX',
      flightNo: 'JX871',
      fromCode: 'OKA',
      fromName: '沖繩那霸',
      fromTerminal: '國際航廈',
      fromTzOffset: 9,
      departTime: '13:10',
      toCode: 'TPE',
      toName: '台北桃園',
      toTerminal: 'T1',
      toTzOffset: 8,
      arriveTime: '13:50' // 實際飛行 1h 40m（-1h 時差）
    }
  },
  shikoku: {
    outbound: {
      direction: 'outbound',
      directionLabel: '去程 OUTBOUND',
      airline: '中華航空 China Airlines',
      flightNo: 'CI178',
      fromCode: 'TPE',
      fromName: '台北桃園',
      fromTerminal: 'T2',
      fromTzOffset: 8,
      departTime: '14:30',
      toCode: 'TAK',
      toName: '四國高松',
      toTerminal: '國際航廈',
      toTzOffset: 9,
      arriveTime: '18:05' // 實際飛行 2h 35m（+1h 時差）
    },
    returnLeg: {
      direction: 'return',
      directionLabel: '回程 RETURN',
      airline: '中華航空 China Airlines',
      flightNo: 'CI179',
      fromCode: 'TAK',
      fromName: '四國高松',
      fromTerminal: '國際航廈',
      fromTzOffset: 9,
      departTime: '19:05',
      toCode: 'TPE',
      toName: '台北桃園',
      toTerminal: 'T2',
      toTzOffset: 8,
      arriveTime: '21:05' // 實際飛行 3h 00m（-1h 時差）
    }
  },
  hokkaido: {
    outbound: {
      direction: 'outbound',
      directionLabel: '去程 OUTBOUND',
      airline: '中華航空 China Airlines',
      flightNo: 'CI130',
      fromCode: 'TPE',
      fromName: '台北桃園',
      fromTerminal: 'T2',
      fromTzOffset: 8,
      departTime: '08:35',
      toCode: 'CTS',
      toName: '新千歲機場',
      toTerminal: '國際航廈',
      toTzOffset: 9,
      arriveTime: '13:20' // 2026-12 班表查證，實際飛行約 3h45m（+1h 時差）
    },
    returnLeg: {
      direction: 'return',
      directionLabel: '回程 RETURN',
      airline: '中華航空 China Airlines',
      flightNo: 'CI131',
      fromCode: 'CTS',
      fromName: '新千歲機場',
      fromTerminal: '國際航廈',
      fromTzOffset: 9,
      departTime: '14:40',
      toCode: 'TPE',
      toName: '台北桃園',
      toTerminal: 'T2',
      toTzOffset: 8,
      arriveTime: '18:15' // 2026-12 班表查證，實際飛行約 4h35m（-1h 時差）
    }
  },
  jeju: {
    outbound: {
      direction: 'outbound',
      directionLabel: '去程 OUTBOUND',
      airline: '台灣虎航 Tigerair Taiwan',
      flightNo: 'IT654',
      fromCode: 'TPE',
      fromName: '台北桃園',
      fromTerminal: 'T1',
      fromTzOffset: 8,
      departTime: '14:00',
      toCode: 'CJU',
      toName: '濟州國際機場',
      toTerminal: '國際航廈',
      toTzOffset: 9,
      arriveTime: '17:00' // 範例時間，實際以訂票為準
    },
    returnLeg: {
      direction: 'return',
      directionLabel: '回程 RETURN',
      airline: '台灣虎航 Tigerair Taiwan',
      flightNo: 'IT655',
      fromCode: 'CJU',
      fromName: '濟州國際機場',
      fromTerminal: '國際航廈',
      fromTzOffset: 9,
      departTime: '14:00',
      toCode: 'TPE',
      toName: '台北桃園',
      toTerminal: 'T1',
      toTzOffset: 8,
      arriveTime: '15:00' // 範例時間（飛行約 2 小時），實際以訂票為準
    }
  }
}
// 多城市組合不同點進出：去程第一城、回程第二城
export const CITY_SAMPLE_FLIGHTS: Record<CityId, CitySampleFlightPair> = withCombos(BASE_SAMPLE_FLIGHTS, (a, b) => ({
  outbound: a.outbound,
  returnLeg: b.returnLeg
}))


// 依據航班編號前兩碼自動辨識航空公司名稱
export function inferAirlineFromFlightNo(flightNo?: string): string | null {
  const code = (flightNo || '').trim().toUpperCase().slice(0, 2)
  const map: Record<string, string> = {
    '7C': '濟州航空 Jeju Air',
    BR: '長榮航空 EVA Air',
    CI: '中華航空 China Airlines',
    JX: '星宇航空 STARLUX',
    IT: '台灣虎航 Tigerair',
    JL: '日本航空 JAL',
    NH: '全日空 ANA',
    MM: '樂桃航空 Peach',
    GK: '捷星日本 Jetstar',
    KE: '大韓航空 Korean Air',
    OZ: '韓亞航空 Asiana',
    BX: '釜山航空 Air Busan',
    LJ: '真航空 Jin Air',
    TW: '德威航空 T\'way',
    ZE: '易斯達航空 Eastar',
    RS: '首爾航空 Air Seoul',
    YP: '普萊米亞航空 Air Premia',
    TR: '酷航 Scoot',
    CX: '國泰航空 Cathay Pacific',
    SL: '泰獅航 Thai Lion Air',
    OD: '峇迪航空 Batik Air',
    VZ: '越捷航空 Vietjet',
    D7: '全亞洲航空 AirAsia X',
    FD: '亞洲航空 AirAsia',
    AK: '亞洲航空 AirAsia'
  }
  return map[code] || null
}

export type FlightTimeNoteKind = 'sample' | 'estimated-depart' | 'estimated-arrive' | 'missing'

/**
 * 公開攻略的讀者不是訂票的人：「訂好票再填」對他沒意義，改成說明這個時間怎麼來的。
 * 講時間的來源，不講作者做了什麼——新建行程本來就只問「去程抵達」與「回程起飛」
 * 這兩個排首尾日要用的時間，寫成「作者只填了起飛時間」等於怪他沒填一個
 * 我們沒給他填的欄位，而且讀者要知道的是這個數字能不能信，不是誰的責任。
 */
export function flightTimeNoteForReader(kind?: FlightTimeNoteKind): string | undefined {
  if (kind === 'sample') return '這是示範時間，不是作者的航班'
  if (kind === 'estimated-depart') return '起飛時間依飛行時間往回推算'
  if (kind === 'estimated-arrive') return '抵達時間依飛行時間推算'
  if (kind === 'missing') return '這段航班沒有時間'
  return undefined
}

function isHhmm(value?: string): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim())
}

/**
 * 作者真的有填航班資訊（班號或起降時間任一）。
 * 公開頁登機證區塊的顯示門檻：社群行程沒填就不顯示，
 * 不可用示範航班冒充作者航班。
 */
export function hasAuthorFlightInfo(flight?: FlightSchedule): boolean {
  if (!flight) return false
  return Boolean(
    flight.outboundFlightNo?.trim() ||
      flight.returnFlightNo?.trim() ||
      isHhmm(flight.outboundDepartTime) ||
      isHhmm(flight.arrivalTime) ||
      isHhmm(flight.departureTime) ||
      isHhmm(flight.returnArrivalTime)
  )
}

/**
 * 公開頁是否顯示「登機證與時差」：站方攻略維持原行為（示範航班有標示），
 * 社群行程只要作者有填航班就顯示，沒填不顯示。
 */
export function shouldShowBoardingPass(isCommunity: boolean | undefined, flight?: FlightSchedule): boolean {
  return !isCommunity || hasAuthorFlightInfo(flight)
}

// 將使用者的 FlightSchedule 與該城市示範航班融合，輸出完整且時差精準的去回程登機證資料
// destinationOverride：自訂目的地已解析出的機場（例如紐西蘭 AKL）。
// 未填航班時，絕不拿內建城市的示範航班（例如釜山 CI188 / PUS）充當自訂
// 目的地的航班，改顯示「待補航班」與正確的抵達機場；使用者只填了落地／
// 起飛時間而沒填機場代碼時，抵達機場也改用該目的地機場而非示範機場。
export function resolveFlightLegs(
  cityId: CityId,
  flight?: FlightSchedule,
  destinationOverride?: { code: string; name: string; tzOffset: number; outboundCode?: string; outboundName?: string; returnCode?: string; returnName?: string },
  // authorOnly：公開頁社群行程。作者只填部分欄位時，未填的航廈／整段時間
  // 不可拿示範航班充當（顯示「—」並標作者沒填），航空公司也不跨段借用。
  options?: { authorOnly?: boolean }
): { outbound: ResolvedFlightLeg; returnLeg: ResolvedFlightLeg; isSample: boolean } {
  const sample = CITY_SAMPLE_FLIGHTS[cityId] || CITY_SAMPLE_FLIGHTS.tokyo
  const sampleOutMins = calcFlightDurationMinutes(
    sample.outbound.departTime,
    sample.outbound.fromTzOffset,
    sample.outbound.arriveTime,
    sample.outbound.toTzOffset
  )
  const sampleRetMins = calcFlightDurationMinutes(
    sample.returnLeg.departTime,
    sample.returnLeg.fromTzOffset,
    sample.returnLeg.arriveTime,
    sample.returnLeg.toTzOffset
  )

  const isSample = !flight

  // 自訂目的地且尚未填航班：不顯示任何示範航班，只顯示正確的抵達機場
  // 與「待補航班」，時間與航程一律為「—」。
  if (destinationOverride && isSample) {
    const placeholder = (
      direction: 'outbound' | 'return',
      fromCode: string,
      fromName: string,
      toCode: string,
      toName: string,
      toTzOffset: number,
      tzDiffLabel: string
    ): ResolvedFlightLeg => ({
      direction,
      directionLabel: direction === 'outbound' ? '去程 OUTBOUND' : '回程 RETURN',
      airline: '待補航班',
      flightNo: '待補班號',
      fromCode,
      fromName,
      fromTerminal: '—',
      fromTzOffset: direction === 'outbound' ? 8 : toTzOffset,
      departTime: '—',
      toCode,
      toName,
      toTerminal: '—',
      toTzOffset: direction === 'outbound' ? toTzOffset : 8,
      arriveTime: '—',
      durationMinutes: 0,
      durationLabel: '—',
      tzDiffLabel
    })
    return {
      outbound: placeholder(
        'outbound',
        'TPE',
        '台北桃園',
        destinationOverride.code,
        destinationOverride.name,
        destinationOverride.tzOffset,
        `當地 UTC${destinationOverride.tzOffset >= 0 ? '+' : ''}${destinationOverride.tzOffset}`
      ),
      returnLeg: placeholder(
        'return',
        destinationOverride.code,
        destinationOverride.name,
        'TPE',
        '台北桃園',
        destinationOverride.tzOffset,
        '台灣 UTC+8'
      ),
      isSample: false
    }
  }

  // 使用者填了航班時間但沒填機場代碼時，抵達／出發機場改用自訂目的地機場
  const destToCode = destinationOverride?.outboundCode || destinationOverride?.code
  const destToName = destinationOverride?.outboundName || destinationOverride?.name
  const destFromCode = destinationOverride?.returnCode || destinationOverride?.code
  const destFromName = destinationOverride?.returnName || destinationOverride?.name
  const destToTzOffset = destinationOverride?.tzOffset
  // 時差推算一律用目的地的實際 UTC 偏移，而非示範航班的 +9
  const effectiveToTzOffset = destToTzOffset ?? sample.outbound.toTzOffset

  const authorOnly = Boolean(options?.authorOnly) && !isSample
  // 作者整段都沒填時間（例如只填了去程）：該段時間顯示「—」，
  // 不可整段套示範航班時間冒充作者航班。只填一邊時另一邊推算並標示（下方 timeNote）。
  const outHasTime = isHhmm(flight?.outboundDepartTime) || isHhmm(flight?.arrivalTime)
  const retHasTime = isHhmm(flight?.departureTime) || isHhmm(flight?.returnArrivalTime)
  // 有自己的航班、但某一段完全沒填時間：不管是誰在看都顯示「—」，不拿示範航班時間
  // 冒充（以前規劃器裡會顯示示範的回程 12:00，跟時間軸的「回程航班・待填」對不起來）
  const outMissing = !isSample && !outHasTime
  const retMissing = !isSample && !retHasTime

  const outArrive = outMissing ? '—' : flight?.arrivalTime || sample.outbound.arriveTime
  const outDepart = outMissing
    ? '—'
    : flight?.outboundDepartTime ||
      (flight?.arrivalTime
        ? inferDepartTimeFromArrival(
            flight.arrivalTime,
            sample.outbound.fromTzOffset,
            effectiveToTzOffset,
            sampleOutMins
          )
        : sample.outbound.departTime)

  const outDuration = outMissing
    ? 0
    : calcFlightDurationMinutes(
        outDepart,
        sample.outbound.fromTzOffset,
        outArrive,
        effectiveToTzOffset
      )

  const retDepart = retMissing ? '—' : flight?.departureTime || sample.returnLeg.departTime
  const retArrive = retMissing
    ? '—'
    : flight?.returnArrivalTime ||
      (flight?.departureTime
        ? inferArrivalTimeFromDepart(
            flight.departureTime,
            effectiveToTzOffset,
            sample.returnLeg.toTzOffset,
            sampleRetMins
          )
        : sample.returnLeg.arriveTime)

  const retDuration = retMissing
    ? 0
    : calcFlightDurationMinutes(
        retDepart,
        effectiveToTzOffset,
        retArrive,
        sample.returnLeg.toTzOffset
      )

  // 若為使用者自填航班，絕不把未填的航空公司或班號偷偷塞成示範的中華航空 CI188
  const outFlightNo = isSample
    ? sample.outbound.flightNo
    : flight?.outboundFlightNo?.trim() || '待補班號'
  const retFlightNo = isSample
    ? sample.returnLeg.flightNo
    : flight?.returnFlightNo?.trim() || '待補班號'

  // authorOnly 時不跨段借用航空公司：去回程可能不同家，沒填就顯示「自訂航班」
  const resolvedOutAirline = isSample
    ? sample.outbound.airline
    : flight?.outboundAirline?.trim() ||
      (flight?.outboundFlightNo ? inferAirlineFromFlightNo(flight.outboundFlightNo) : null) ||
      (!authorOnly &&
        (flight?.returnAirline?.trim() ||
          (flight?.returnFlightNo ? inferAirlineFromFlightNo(flight.returnFlightNo) : null))) ||
      '自訂航班'

  const resolvedRetAirline = isSample
    ? sample.returnLeg.airline
    : flight?.returnAirline?.trim() ||
      (flight?.returnFlightNo ? inferAirlineFromFlightNo(flight.returnFlightNo) : null) ||
      (!authorOnly &&
        (flight?.outboundAirline?.trim() ||
          (flight?.outboundFlightNo ? inferAirlineFromFlightNo(flight.outboundFlightNo) : null))) ||
      '自訂航班'

  const outbound: ResolvedFlightLeg = {
    ...sample.outbound,
    airline: resolvedOutAirline,
    flightNo: outFlightNo,
    fromCode: flight?.outboundFromCode || sample.outbound.fromCode,
    fromName: flight?.outboundFromName || sample.outbound.fromName,
    // 航廈是示範航班專屬資料，作者沒填不可冒充
    fromTerminal: flight?.outboundFromTerminal || (authorOnly ? '—' : sample.outbound.fromTerminal),
    toCode: flight?.outboundToCode || destToCode || sample.outbound.toCode,
    toName: flight?.outboundToName || destToName || sample.outbound.toName,
    toTerminal: flight?.outboundToTerminal || (authorOnly ? '—' : sample.outbound.toTerminal),
    toTzOffset: destToTzOffset ?? sample.outbound.toTzOffset,
    departTime: outDepart,
    arriveTime: outArrive,
    durationMinutes: outDuration,
    durationLabel: outMissing ? '—' : formatFlightDuration(outDuration),
    tzDiffLabel: `當地 +${effectiveToTzOffset - 8}h 時差`,
    baggageNote: flight?.baggageNote?.trim() || undefined,
    timeNote: isSample
      ? '示範航班，訂好票再填真實時間'
      : outMissing
        ? '這段還沒填航班時間'
        : !flight?.outboundDepartTime && flight?.arrivalTime
          ? '起飛時間為推算估計，訂好票再填'
          : undefined,
    timeNoteKind: isSample ? 'sample' : outMissing ? 'missing' : !flight?.outboundDepartTime && flight?.arrivalTime ? 'estimated-depart' : undefined
  }

  const returnLeg: ResolvedFlightLeg = {
    ...sample.returnLeg,
    airline: resolvedRetAirline,
    flightNo: retFlightNo,
    fromCode: flight?.returnFromCode || destFromCode || sample.returnLeg.fromCode,
    fromName: flight?.returnFromName || destFromName || sample.returnLeg.fromName,
    fromTerminal: flight?.returnFromTerminal || (authorOnly ? '—' : sample.returnLeg.fromTerminal),
    fromTzOffset: destToTzOffset ?? sample.returnLeg.fromTzOffset,
    toCode: flight?.returnToCode || sample.returnLeg.toCode,
    toName: flight?.returnToName || sample.returnLeg.toName,
    toTerminal: flight?.returnToTerminal || (authorOnly ? '—' : sample.returnLeg.toTerminal),
    departTime: retDepart,
    arriveTime: retArrive,
    durationMinutes: retDuration,
    durationLabel: retMissing ? '—' : formatFlightDuration(retDuration),
    tzDiffLabel: `台灣 ${8 - effectiveToTzOffset}h 時差`,
    baggageNote: flight?.baggageNote?.trim() || undefined,
    timeNote: isSample
      ? '示範航班，訂好票再填真實時間'
      : retMissing
        ? '這段還沒填航班時間'
        : !flight?.returnArrivalTime && flight?.departureTime
          ? '抵達時間為推算估計，訂好票再填'
          : undefined,
    timeNoteKind: isSample ? 'sample' : retMissing ? 'missing' : !flight?.returnArrivalTime && flight?.departureTime ? 'estimated-arrive' : undefined
  }

  return { outbound, returnLeg, isSample }
}
