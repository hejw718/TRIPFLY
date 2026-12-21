// 訂位截圖匯入：AI 從機票／訂房確認截圖讀出來的資料，在這裡驗證、整理成行程能直接套用的欄位。
// 原則：格式不對的欄位一律丟掉（寧可空著讓使用者自己填，也不要填錯）；
// 不收姓名、訂位代號、護照號碼等個人資料——行程會同步到雲端、給共編的人看。
import type { FlightSchedule, HotelBookingPrivate } from '~/types/travel'
import { cleanPhone, sanitizeHotelBooking } from '~/utils/hotelBooking'

export interface FlightSegment {
  flightNo?: string
  airline?: string
  departDate?: string // YYYY-MM-DD，起飛地當地日期
  departTime?: string // HH:MM，起飛地當地時間
  fromCode?: string
  fromName?: string
  fromTerminal?: string
  arriveDate?: string
  arriveTime?: string // HH:MM，抵達地當地時間
  toCode?: string
  toName?: string
  toTerminal?: string
}

export interface HotelExtract {
  name: string
  address?: string
  checkInDate?: string
  checkOutDate?: string
  // 以下進「🔒 訂房資料」（privateNotes），不進行程本體
  roomType?: string
  amount?: string
  cancelDate?: string // 免費取消期限 YYYY-MM-DD
  cancelTime?: string // HH:MM
  phone?: string // 飯店電話（不是旅客電話）
}

export interface BookingExtract {
  flights: FlightSegment[]
  hotels: HotelExtract[]
  baggageNote?: string
}

/** 台灣的機場：從這裡起飛＝去程，降落這裡＝回程 */
export const TAIWAN_AIRPORTS = new Set(['TPE', 'TSA', 'KHH', 'RMQ', 'TNN', 'CYI', 'HUN', 'TTT', 'MZG', 'KNH', 'LZN'])

const clean = (v: unknown, max: number): string | undefined => {
  if (typeof v !== 'string') return undefined
  const s = v.replace(/\s+/g, ' ').trim().slice(0, max)
  return s || undefined
}

/** 時間：H:MM／HH:MM（可帶秒）→ HH:MM；超出範圍丟掉 */
export function cleanTime(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined
  const m = v.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/)
  if (!m) return undefined
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return undefined
  return `${String(h).padStart(2, '0')}:${m[2]}`
}

/** 日期：YYYY-MM-DD 且是真實存在的日期 */
export function cleanDate(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined
  const m = v.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return undefined
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) return undefined
  return `${m[1]}-${m[2]}-${m[3]}`
}

const cleanAirport = (v: unknown) => {
  const s = typeof v === 'string' ? v.trim().toUpperCase() : ''
  return /^[A-Z]{3}$/.test(s) ? s : undefined
}

/** 班號：航空公司 2 碼（英數）＋ 1–4 位數字，例如 BR198、7C2652、IT 200 → IT200 */
export function cleanFlightNo(v: unknown): string | undefined {
  const s = typeof v === 'string' ? v.replace(/\s+/g, '').toUpperCase() : ''
  return /^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(s) && /[A-Z]/.test(s.slice(0, 2)) ? s : undefined
}

const cleanTerminal = (v: unknown) => {
  const s = typeof v === 'string' ? v.trim().toUpperCase().replace(/^TERMINAL\s*/, 'T').replace(/^第?(\d)航廈$/, 'T$1') : ''
  return /^T?\d[A-Z]?$/.test(s) ? (s.startsWith('T') ? s : `T${s}`) : undefined
}

function cleanSegment(raw: any): FlightSegment | null {
  if (!raw || typeof raw !== 'object') return null
  const seg: FlightSegment = {
    flightNo: cleanFlightNo(raw.flightNo),
    airline: clean(raw.airline, 30),
    departDate: cleanDate(raw.departDate),
    departTime: cleanTime(raw.departTime),
    fromCode: cleanAirport(raw.fromCode),
    fromName: clean(raw.fromName, 30),
    fromTerminal: cleanTerminal(raw.fromTerminal),
    arriveDate: cleanDate(raw.arriveDate),
    arriveTime: cleanTime(raw.arriveTime),
    toCode: cleanAirport(raw.toCode),
    toName: clean(raw.toName, 30),
    toTerminal: cleanTerminal(raw.toTerminal),
  }
  // 連班號、時間、機場都沒有的不算一段航班
  if (!seg.flightNo && !seg.departTime && !seg.arriveTime && !seg.fromCode && !seg.toCode) return null
  for (const k of Object.keys(seg) as Array<keyof FlightSegment>) if (seg[k] === undefined) delete seg[k]
  return seg
}

function cleanHotel(raw: any): HotelExtract | null {
  if (!raw || typeof raw !== 'object') return null
  const name = clean(raw.name, 60)
  if (!name) return null
  const hotel: HotelExtract = {
    name,
    address: clean(raw.address, 120),
    checkInDate: cleanDate(raw.checkInDate),
    checkOutDate: cleanDate(raw.checkOutDate),
    roomType: clean(raw.roomType, 60),
    amount: clean(raw.amount, 60),
    cancelDate: cleanDate(raw.cancelDate),
    cancelTime: cleanTime(raw.cancelTime),
    phone: cleanPhone(raw.phone) || undefined,
  }
  if (!hotel.cancelDate) delete hotel.cancelTime
  if (hotel.checkInDate && hotel.checkOutDate && hotel.checkOutDate <= hotel.checkInDate) delete hotel.checkOutDate
  for (const k of Object.keys(hotel) as Array<keyof HotelExtract>) if (hotel[k] === undefined) delete hotel[k]
  return hotel
}

/** 從截圖讀到的飯店資料取出要存進「🔒 訂房資料」的部分；都沒有回 undefined */
export function hotelBookingFromExtract(h: HotelExtract): HotelBookingPrivate | undefined {
  return sanitizeHotelBooking({
    roomType: h.roomType,
    amount: h.amount,
    cancelDate: h.cancelDate,
    cancelTime: h.cancelTime,
    phone: h.phone,
  })
}

/** 驗證 AI 回傳；只留格式正確的欄位，最多 6 段航班、6 間飯店 */
export function sanitizeBookingExtract(raw: unknown): BookingExtract {
  const r = (raw && typeof raw === 'object' ? raw : {}) as any
  const flights = (Array.isArray(r.flights) ? r.flights : []).slice(0, 6).map(cleanSegment).filter(Boolean) as FlightSegment[]
  const hotels = (Array.isArray(r.hotels) ? r.hotels : []).slice(0, 6).map(cleanHotel).filter(Boolean) as HotelExtract[]
  const baggageNote = clean(r.baggageNote, 60)
  return baggageNote ? { flights, hotels, baggageNote } : { flights, hotels }
}

/** 合併多張截圖的結果：同班號同日期只留一段（後面的補前面沒有的欄位），同名飯店只留一間 */
export function mergeBookingExtracts(list: BookingExtract[]): BookingExtract {
  const flights: FlightSegment[] = []
  for (const seg of list.flatMap((x) => x.flights)) {
    const same = flights.find((f) => f.flightNo && f.flightNo === seg.flightNo && (!f.departDate || !seg.departDate || f.departDate === seg.departDate))
    if (same) Object.assign(same, { ...seg, ...same })
    else flights.push({ ...seg })
  }
  const hotels: HotelExtract[] = []
  for (const h of list.flatMap((x) => x.hotels)) {
    const same = hotels.find((x) => x.name === h.name)
    if (same) Object.assign(same, { ...h, ...same })
    else hotels.push({ ...h })
  }
  const baggageNote = list.map((x) => x.baggageNote).find(Boolean)
  return baggageNote ? { flights, hotels, baggageNote } : { flights, hotels }
}

/**
 * 分出去程、回程：從台灣起飛的是去程、降落台灣的是回程；
 * 看不出來（沒有機場代碼）時依日期先後：較早的是去程、較晚的是回程。轉機時取第一段去程、最後一段回程的抵達／起飛。
 */
export function pickOutboundReturn(flights: FlightSegment[]): { outbound?: FlightSegment; inbound?: FlightSegment } {
  const byDate = [...flights].sort((a, b) => `${a.departDate || ''}${a.departTime || ''}`.localeCompare(`${b.departDate || ''}${b.departTime || ''}`))
  const fromTw = byDate.filter((f) => f.fromCode && TAIWAN_AIRPORTS.has(f.fromCode))
  const toTw = byDate.filter((f) => f.toCode && TAIWAN_AIRPORTS.has(f.toCode))
  let outbound: FlightSegment | undefined = fromTw[0]
  let inbound: FlightSegment | undefined = toTw[toTw.length - 1]
  if (!outbound && !inbound && byDate.length) {
    outbound = byDate[0]
    inbound = byDate.length > 1 ? byDate[byDate.length - 1] : undefined
  } else {
    if (!outbound && byDate[0] !== inbound) outbound = byDate.find((f) => f !== inbound && (!inbound || `${f.departDate}` <= `${inbound.departDate}`))
    if (!inbound && byDate.length > 1 && byDate[byDate.length - 1] !== outbound) inbound = byDate[byDate.length - 1]
  }
  return { outbound, inbound }
}

/** 套進行程的航班欄位：去程「當地抵達時間」、回程「當地起飛時間」是排程用的兩個關鍵 */
export function flightPatchFromExtract(extract: BookingExtract): Partial<FlightSchedule> {
  const { outbound: o, inbound: r } = pickOutboundReturn(extract.flights)
  const patch: Partial<FlightSchedule> = {}
  if (o) {
    if (o.flightNo) patch.outboundFlightNo = o.flightNo
    if (o.airline) patch.outboundAirline = o.airline
    if (o.departTime) patch.outboundDepartTime = o.departTime
    if (o.arriveTime) patch.arrivalTime = o.arriveTime
    if (o.fromCode) patch.outboundFromCode = o.fromCode
    if (o.fromName) patch.outboundFromName = o.fromName
    if (o.fromTerminal) patch.outboundFromTerminal = o.fromTerminal
    if (o.toCode) patch.outboundToCode = o.toCode
    if (o.toName) patch.outboundToName = o.toName
    if (o.toTerminal) patch.outboundToTerminal = o.toTerminal
  }
  if (r) {
    if (r.flightNo) patch.returnFlightNo = r.flightNo
    if (r.airline) patch.returnAirline = r.airline
    if (r.departTime) patch.departureTime = r.departTime
    if (r.arriveTime) patch.returnArrivalTime = r.arriveTime
    if (r.fromCode) patch.returnFromCode = r.fromCode
    if (r.fromName) patch.returnFromName = r.fromName
    if (r.fromTerminal) patch.returnFromTerminal = r.fromTerminal
    if (r.toCode) patch.returnToCode = r.toCode
    if (r.toName) patch.returnToName = r.toName
    if (r.toTerminal) patch.returnToTerminal = r.toTerminal
  }
  if (extract.baggageNote) patch.baggageNote = extract.baggageNote
  return patch
}

const dayDiff = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000)

/**
 * 截圖裡的旅行期間：去程抵達日（沒有就起飛日）到回程起飛日。
 * 用來建議「出發日期」與天數；跟行程不一樣時由使用者決定要不要改。
 */
export function tripDatesFromExtract(extract: BookingExtract): { startDate?: string; days?: number } {
  const { outbound: o, inbound: r } = pickOutboundReturn(extract.flights)
  const start = o?.arriveDate || o?.departDate || extract.hotels.map((h) => h.checkInDate).filter(Boolean).sort()[0]
  const end = r?.departDate || extract.hotels.map((h) => h.checkOutDate).filter(Boolean).sort().slice(-1)[0]
  if (!start) return {}
  if (!end || end < start) return { startDate: start }
  return { startDate: start, days: dayDiff(start, end) + 1 }
}

/** 飯店入住／退房換成行程第幾天（1-based）；日期不在行程內或缺日期回 null，讓使用者自己選 */
export function hotelStayDays(
  hotel: HotelExtract,
  startDate: string | undefined,
  daysCount: number,
): { checkInDay: number; checkOutDay: number } | null {
  if (!startDate || !hotel.checkInDate) return null
  const checkInDay = dayDiff(startDate, hotel.checkInDate) + 1
  if (checkInDay < 1 || checkInDay > daysCount) return null
  const nights = hotel.checkOutDate ? Math.max(1, dayDiff(hotel.checkInDate, hotel.checkOutDate)) : 1
  return { checkInDay, checkOutDay: checkInDay + nights }
}

// 前端會先壓到長邊 1600px 的 JPEG，通常 200–500KB；base64 上限抓寬一點
const MAX_IMAGE_BASE64_LENGTH = 2_000_000

/** 截圖 data URL：只收 JPEG／PNG／WebP 的 base64，太大的不收 */
export function parseImageDataUrl(v: unknown): { mimeType: string; data: string } | null {
  if (typeof v !== 'string') return null
  const m = v.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/)
  if (!m || m[2].length > MAX_IMAGE_BASE64_LENGTH) return null
  return { mimeType: m[1], data: m[2] }
}

/** 給 Gemini 的指示：只要航班與住宿，不要個資 */
export const BOOKING_EXTRACT_PROMPT = `這些是台灣旅客的機票或訂房確認截圖（可能是 email、App 畫面、行程單）。請讀出航班與住宿資料，只回 JSON 物件，不要其他文字：
{"flights":[{"flightNo":"班號，例如 BR198","airline":"航空公司名稱（繁體中文，例如 長榮航空）","departDate":"起飛日期 YYYY-MM-DD","departTime":"起飛地當地時間 HH:MM（24 小時制）","fromCode":"起飛機場 IATA 三碼","fromName":"起飛機場名稱（繁體中文）","fromTerminal":"起飛航廈，例如 T2","arriveDate":"抵達日期 YYYY-MM-DD","arriveTime":"抵達地當地時間 HH:MM","toCode":"抵達機場 IATA 三碼","toName":"抵達機場名稱（繁體中文）","toTerminal":"抵達航廈"}],
"hotels":[{"name":"飯店名稱（照截圖上的寫法，可附原文）","address":"飯店地址（照截圖）","checkInDate":"入住日期 YYYY-MM-DD","checkOutDate":"退房日期 YYYY-MM-DD","roomType":"房型（照截圖，例如 雙人房 2 小床）","amount":"訂房總金額含幣別（照截圖，例如 ¥32,000 或 NT$6,800）","cancelDate":"免費取消期限日期 YYYY-MM-DD","cancelTime":"免費取消期限時間 HH:MM","phone":"飯店的電話（不是旅客的）"}],
"baggageNote":"托運行李額度，例如 托運 23 公斤（沒寫就空字串）"}
規則：
- 每一段航班（含轉機的每一段）各一筆。時間一律用截圖上寫的當地時間，不要換算時區。
- 年份沒寫時，依截圖上其他日期推斷；推斷不出來就留空字串。
- 截圖上沒有的欄位填空字串，不要猜、不要編造。不是機票或訂房的截圖就回 {"flights":[],"hotels":[]}。
- 免費取消期限只填截圖明確寫的「免費取消／可取消至」日期時間；寫不可取消或沒寫就留空字串。
- 電話只填飯店的電話；旅客的電話不要填。
- 不要回傳旅客姓名、訂位代號、電子機票號碼、護照號碼、旅客電話、email、付款資訊（卡號、付款方式）。`
