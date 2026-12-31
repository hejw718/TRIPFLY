import { getPlaceById } from '~/data/places'
import { isPlaceholderHotelPlace } from '~/data/sampleHotels'
import { BUILTIN_DESTINATION_PROFILES, getRecommendedPassesFor, resolveDestinationCountry } from '~/utils/destination'
import { formatOpenHoursLabel } from '~/utils/openHours'
import { isLocalPlan } from '~/utils/tripKind'
import { countTripStops } from '~/utils/myTrips'
import { meetupLabel, sanitizeMeetup } from '~/utils/dayMeetup'
import { noteLines } from '~/utils/tipLines'
import { cleanImportedSummary } from '~/utils/routeTextImport'
import { buildPlaceMapLink, type PlaceMapLink } from '~/utils/placeMapLink'
import {
  computeDayTimeline,
  formatDurationShortZh,
  formatTripDayDate,
  inferStopMealLabel,
  isAirportPlace,
  isHotelPlace,
  tripDayDateString,
  type TimelineItem
} from '~/utils/routeMath'
import { resolveSegmentDisplay, type ResolvedSegmentDisplay } from '~/utils/segmentDisplay'
import type { TripThemeId } from '~/utils/tripTheme'
import type {
  FlightSchedule,
  HotelStayItem,
  ItineraryPassItem,
  Place,
  PlaceTicketInfo,
  PlannerDayData,
  PlannerState
} from '~/types/travel'

export interface TripExportStop {
  /** 在原始 day.placeIds 中的索引（供出門手冊對齊延誤與鎖定狀態） */
  index: number
  place: Place
  displayName: string
  isPlaceholderHotel: boolean
  isHotel: boolean
  isAirport: boolean
  time: TimelineItem
  stayMinutes: number
  /** 餐別（早餐／午餐／下午茶／晚餐／宵夜，若無則 null） */
  mealLabel: string | null
  /** 顯示用小標籤（餐別優先，其次住宿／機場） */
  badge: string | null
  /** 作者站點備註（stopNotes） */
  note: string
  /** 格式化後的營業時間 */
  openHoursLabel: string
  /** 站點地圖連結（韓國 Naver Map，其餘 Google Maps） */
  mapLink: PlaceMapLink | null
  /** 當地語言名稱與地址（給司機看） */
  localLabel: string
  /** 到下一站的交通段資訊（最後一站為 null） */
  segmentToNext: ResolvedSegmentDisplay | null
  /** 該段使用的交通套票 */
  segmentPass?: ItineraryPassItem
  /** 該站景點門票資訊（不含個人購買憑證） */
  ticket?: PlaceTicketInfo
}

export interface TripExportDay {
  dayNumber: number
  title: string
  dateLabel: string
  isoDate: string
  weekday: string
  /** 每日集合文字（「08:30 集合・飯店大廳」；沒設為空字串） */
  meetupText: string
  /** 當晚真實住宿（未填或最後一天退房為 undefined） */
  nightHotel?: HotelStayItem
  /** 與原始 day.placeIds 1:1 對齊的地點陣列（供出門手冊即時延誤對齊） */
  rawPlaces: Place[]
  /** 與原始 day.placeIds 1:1 對齊的基準時間軸 */
  rawTimeline: TimelineItem[]
  /** 全部站點（含佔位住宿，供出門手冊索引對齊） */
  stops: TripExportStop[]
  /** 匯出用站點（已排除未填住宿佔位卡，供 PNG / Excel / LINE / PDF 使用） */
  exportStops: TripExportStop[]
}

export interface TripExportModel {
  id: string
  title: string
  cityId: PlannerState['cityId']
  cityLabel: string
  countryHint?: string
  startDate?: string
  daysCount: number
  transportMode: PlannerState['transportMode']
  transportModeLabel: '自駕' | '計程車' | '大眾運輸'
  flight?: FlightSchedule
  carRental?: PlannerState['carRental']
  /** 只排當地（一日遊、Pass 路線）：沒有航班、住宿，匯出不提「尚未填寫住宿」 */
  isLocal: boolean
  /** 已排除佔位飯店的真實住宿清單 */
  hotels: HotelStayItem[]
  hasRealHotel: boolean
  cityPasses: ItineraryPassItem[]
  usedPasses: ItineraryPassItem[]
  /** 匯出站點總數（不含佔位飯店） */
  totalStops: number
  days: TripExportDay[]
}

export function transportModeLabelZh(mode: PlannerState['transportMode']): '自駕' | '計程車' | '大眾運輸' {
  if (mode === 'car') return '自駕'
  if (mode === 'taxi') return '計程車'
  return '大眾運輸'
}

export function resolveTripCityLabel(state: PlannerState, explicitLabel?: string): string {
  if (explicitLabel?.trim()) return explicitLabel.trim()
  if (state.customDestination?.trim()) return state.customDestination.trim()
  return BUILTIN_DESTINATION_PROFILES[state.cityId]?.label || '自由行'
}

function resolvePlaceFromState(state: PlannerState, id: string): Place | undefined {
  if (state.hotel?.id === id) return state.hotel
  const stay = state.hotels?.find((h) => h.place.id === id)
  if (stay) return stay.place
  // 與規劃器一致：自訂站優先（同 id 時自訂資料才是使用者改過的版本）
  return state.customPlaces?.find((p) => p.id === id) || getPlaceById(id)
}

function fallbackUnknownPlace(state: PlannerState, id: string, nameOverride?: string): Place {
  return {
    id,
    name: nameOverride?.trim() || '未命名站點',
    cityId: state.cityId,
    cityName: '',
    country: '',
    category: '景點',
    lat: 0,
    lng: 0,
    stayMinutes: 60,
    openHours: '',
    summary: '',
    estimatedCostTwd: 0,
    tags: []
  }
}

function collectRealHotels(state: PlannerState): HotelStayItem[] {
  const raw: HotelStayItem[] =
    state.hotels && state.hotels.length > 0
      ? state.hotels
      : state.hotel
        ? [
            {
              id: state.hotel.id,
              place: state.hotel,
              checkInDay: 1,
              checkOutDay: Math.max(2, state.days.length),
              note: state.hotelNote
            }
          ]
        : []
  return raw.filter((h) => h?.place && !isPlaceholderHotelPlace(h.place))
}

function getHotelForNight(
  hotels: HotelStayItem[],
  dayNumber: number,
  totalDays: number
): HotelStayItem | undefined {
  if (hotels.length === 0) return undefined
  if (dayNumber >= totalDays && totalDays > 1) return undefined
  // 只認日期區間涵蓋當晚的住宿；區間外（例如已移動到下一城市但還沒填
  // 那邊的飯店）就顯示未填，絕不 fallback 第一間，否則羅托魯瓦的晚上
  // 會被寫成奧克蘭的飯店。
  return hotels.find((h) => dayNumber >= h.checkInDay && dayNumber < h.checkOutDay)
}

function parseHhmmToMin(hhmm?: string): number | undefined {
  if (!hhmm || !hhmm.includes(':')) return undefined
  const [h, m] = hhmm.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return undefined
  return h * 60 + m
}

function buildDayStops(
  state: PlannerState,
  day: PlannerDayData,
  places: Place[],
  timeline: TimelineItem[],
  cityLabel: string,
  countryHint: string | undefined,
  cityPasses: ItineraryPassItem[]
): TripExportStop[] {
  const placeHint = `${cityLabel} ${state.customDestination || ''}`.trim()
  return places.map((place, idx) => {
    const time = timeline[idx] || {
      placeId: place.id,
      arrivalTime: '',
      departTime: '',
      stayMinutes: place.stayMinutes || 60
    }
    const displayName = day.stopNameOverrides?.[idx]?.trim() || place.name
    const isPlaceholderHotel = isPlaceholderHotelPlace(place)
    const isHotel = isHotelPlace(place)
    const isAirport = isAirportPlace(place)
    const arrivalMin = parseHhmmToMin(time.arrivalTime)
    const mealLabel = inferStopMealLabel(place, arrivalMin, day.stopMealOverrides?.[idx])
    const badge = mealLabel || (isHotel ? '住宿' : isAirport ? '機場' : null)
    const note = (day.stopNotes?.[idx] || '').trim()
    const openHoursLabel = formatOpenHoursLabel(place.openHours) || ''
    const mapLink = isPlaceholderHotel
      ? null
      : buildPlaceMapLink({ ...place, name: displayName }, countryHint)
    const localLabel = [place.localName, place.localAddress].filter(Boolean).join(' ').trim()

    const next = places[idx + 1]
    const segmentToNext = next
      ? resolveSegmentDisplay({
          from: place,
          to: next,
          dayTransportMode: day.transportMode || state.transportMode,
          override: day.segmentOverrides?.[idx],
          gapMinutes: timeline[idx + 1]?.gapMinutesBefore || 0,
          placeHint,
          plainIncludeTotals: true
        })
      : null

    const segPassId = day.segmentPasses?.[idx]
    const segmentPass = segPassId ? cityPasses.find((p) => p.id === segPassId) : undefined

    return {
      index: idx,
      place,
      displayName,
      isPlaceholderHotel,
      isHotel,
      isAirport,
      time,
      stayMinutes: time.stayMinutes ?? place.stayMinutes ?? 60,
      mealLabel,
      badge,
      note,
      openHoursLabel,
      mapLink,
      localLabel,
      segmentToNext,
      segmentPass,
      ticket: day.tickets?.[idx]
    }
  })
}

/**
 * 過濾佔位飯店站點後，重新確保相鄰真實站點之間的交通段正確連接，
 * 最後一站的 segmentToNext 一律為 null。
 */
function buildExportStops(
  state: PlannerState,
  day: PlannerDayData,
  stops: TripExportStop[],
  cityLabel: string
): TripExportStop[] {
  const realStops = stops.filter((s) => !s.isPlaceholderHotel)
  const placeHint = `${cityLabel} ${state.customDestination || ''}`.trim()
  return realStops.map((stop, pos) => {
    const nextReal = realStops[pos + 1]
    if (!nextReal) {
      return { ...stop, segmentToNext: null, segmentPass: undefined }
    }
    // 原本就相鄰：直接沿用原交通段與覆寫，完全不重算
    if (nextReal.index === stop.index + 1) {
      return stop
    }
    // 中間跳過了佔位飯店：對兩個相鄰真實站重算基準交通段
    const bridged = resolveSegmentDisplay({
      from: stop.place,
      to: nextReal.place,
      dayTransportMode: day.transportMode || state.transportMode,
      placeHint,
      plainIncludeTotals: true
    })
    return { ...stop, segmentToNext: bridged, segmentPass: undefined }
  })
}

/**
 * 全站唯一的「出門手冊／PNG 圖片／Excel／LINE 純文字／A4 列印」共用資料源。
 * 保持純靜態基準資料，不混入現場即時延誤或個人票券憑證。
 */
export function buildTripExportModel(
  state: PlannerState,
  explicitCityLabel?: string
): TripExportModel {
  const cityLabel = resolveTripCityLabel(state, explicitCityLabel)
  // 查不到國家時是 null；下游參數與 model 欄位都用 undefined 表示「沒有」
  const countryHint = resolveDestinationCountry(state.cityId, state.customDestination) ?? undefined
  const hotels = collectRealHotels(state)
  const cityPasses = getRecommendedPassesFor(state.cityId, state.customDestination)

  const usedPassIds = new Set<string>()
  for (const day of state.days || []) {
    for (const id of day.passIds || []) {
      if (id) usedPassIds.add(id)
    }
    for (const id of Object.values(day.segmentPasses || {})) {
      if (id) usedPassIds.add(id)
    }
  }
  const usedPasses = cityPasses.filter((p) => usedPassIds.has(p.id))

  const totalDays = (state.days || []).length
  const days: TripExportDay[] = (state.days || []).map((day, dayIdx) => {
    const dayNumber = day.dayNumber || dayIdx + 1
    const rawPlaces = (day.placeIds || []).map((pid, idx) => {
      const customName = day.stopNameOverrides?.[idx]?.trim()
      const resolved = resolvePlaceFromState(state, pid)
      // 舊行程的匯入站簡介換成短寫法（手冊、列印、Excel 不再每站重複「從貼上的行程匯入」）
      const cleanSummary = resolved ? cleanImportedSummary(resolved.summary, resolved.name) : ''
      const base = !resolved
        ? fallbackUnknownPlace(state, pid, customName)
        : cleanSummary === resolved.summary
          ? resolved
          : { ...resolved, summary: cleanSummary }
      return customName ? { ...base, name: customName } : base
    })
    const rawTimeline = computeDayTimeline(
      rawPlaces,
      dayNumber,
      day.transportMode || state.transportMode,
      state.flight,
      day.stayOverrides,
      day.startTime,
      day.stopStartOverrides,
      day.segmentOverrides
    )
    const dateInfo = formatTripDayDate(state.startDate, dayNumber)
    const stops = buildDayStops(
      state,
      day,
      rawPlaces,
      rawTimeline,
      cityLabel,
      countryHint,
      cityPasses
    )
    const exportStops = buildExportStops(state, day, stops, cityLabel)

    return {
      dayNumber,
      title: day.title || `第 ${dayNumber} 天`,
      meetupText: meetupLabel(sanitizeMeetup(day.meetup), rawTimeline[0]?.arrivalTime),
      dateLabel: dateInfo?.shortLabel || '',
      // formatTripDayDate 只回傳 shortLabel / weekdayChar；ISO 日期另外算
      isoDate: tripDayDateString(state.startDate, dayNumber) || '',
      weekday: dateInfo?.weekdayChar || '',
      nightHotel: getHotelForNight(hotels, dayNumber, totalDays),
      rawPlaces,
      rawTimeline,
      stops,
      exportStops
    }
  })

  const totalStops = countTripStops(state.days, state.customPlaces)

  return {
    id: state.id,
    title: state.title || `${cityLabel} ${totalDays} 日行程`,
    cityId: state.cityId,
    cityLabel,
    countryHint,
    startDate: state.startDate,
    daysCount: totalDays,
    transportMode: state.transportMode,
    transportModeLabel: transportModeLabelZh(state.transportMode),
    flight: state.flight,
    carRental: state.carRental,
    isLocal: isLocalPlan(state),
    hotels,
    hasRealHotel: hotels.length > 0,
    cityPasses,
    usedPasses,
    totalStops,
    days
  }
}

/**
 * 依共用 Model 產出可直接貼到 LINE 群組的純文字行程表（無多餘英文裝飾字）。
 * 隱私：只用公開備註（stopNotes）；私人備註、費用、訂房人、電話都在
 * privateNotes，Model 本來就不帶，這裡也絕不讀。住宿只寫名稱，
 * 不寫 HotelStayItem.note（可能是房型／訂房確認碼）。
 * handbookUrl 有給就附在最後，旅伴點開看完整版。
 */
export function formatTripAsLineText(model: TripExportModel, handbookUrl?: string): string {
  const lines: string[] = []
  lines.push(`【${model.title}】`)
  const lastIsoDate = model.days[model.days.length - 1]?.isoDate
  if (model.startDate && lastIsoDate && lastIsoDate !== model.startDate) {
    lines.push(`${model.startDate}～${lastIsoDate}（共 ${model.daysCount} 天）`)
  } else if (model.startDate) {
    lines.push(`出發日期：${model.startDate}（共 ${model.daysCount} 天）`)
  } else {
    lines.push(`天數：共 ${model.daysCount} 天`)
  }
  lines.push(`主要交通：${model.transportModeLabel}`)

  if (model.flight && (model.flight.arrivalTime || model.flight.departureTime)) {
    const outPart = model.flight.arrivalTime
      ? `去程 ${[model.flight.outboundFlightNo, `${model.flight.arrivalTime} 落地`].filter(Boolean).join(' ')}`
      : ''
    const retPart = model.flight.departureTime
      ? `回程 ${[model.flight.returnFlightNo, `${model.flight.departureTime} 起飛`].filter(Boolean).join(' ')}`
      : ''
    lines.push(`班機：${[outPart, retPart].filter(Boolean).join(' ／ ')}`)
  }

  if (model.carRental) {
    lines.push(
      `租車：${model.carRental.company || '自駕'}・${model.carRental.pickupLocation}（${model.carRental.pickupTime}–${model.carRental.returnTime}）`
    )
  }

  if (model.usedPasses.length > 0) {
    lines.push(`預計套票：${model.usedPasses.map((p) => p.name.split('（')[0]).join('、')}`)
  }

  lines.push('')
  model.days.forEach((day) => {
    lines.push(`━━ 第 ${day.dayNumber} 天${day.dateLabel ? `・${day.dateLabel}` : ''} ━━`)
    if (day.meetupText) lines.push(`📍 ${day.meetupText}`)
    if (day.exportStops.length === 0) {
      lines.push('（尚未安排站點）')
    } else {
      day.exportStops.forEach((stop) => {
        const tag = stop.badge ? `[${stop.badge}] ` : ''
        const timeRange =
          stop.time.arrivalTime && stop.time.departTime
            ? `${stop.time.arrivalTime}–${stop.time.departTime}`
            : ''
        lines.push(`${timeRange} ${tag}${stop.displayName}`.trim())
        for (const line of noteLines(stop.note)) {
          lines.push(`   備註：${line}`)
        }
        if (stop.segmentToNext) {
          const passText = stop.segmentPass
            ? `（套票：${stop.segmentPass.name.split('（')[0]}）`
            : ''
          const prefix = stop.segmentToNext.isVerified ? '' : '約 '
          lines.push(
            `   ↓ ${stop.segmentToNext.modeShort} ${prefix}${formatDurationShortZh(stop.segmentToNext.minutes)}${passText}`
          )
        }
      })
    }
    // 住宿一行放每天最後：真實住宿寫名稱，未填寫佔位（nightHotel 為空）
    // 明說尚未填寫；最後一天退房回家，不寫
    const hotelAlreadyListed =
      day.nightHotel &&
      day.exportStops.some((s) => s.isHotel && s.displayName === day.nightHotel!.place.name)
    if (day.dayNumber < model.daysCount && !hotelAlreadyListed && (day.nightHotel || !model.isLocal)) {
      lines.push(
        day.nightHotel ? `今晚住：${day.nightHotel.place.name}` : '今晚住：尚未填寫住宿'
      )
    }
    lines.push('')
  })

  if (handbookUrl) {
    lines.push('完整行程看這裡：')
    lines.push(handbookUrl)
  }
  lines.push('— 由直直走 SmoothWay 整理')
  return lines.join('\n')
}

export type AiImagePromptStyle =
  | 'editorial-line' | 'kawaii-craft' | 'papercut' | 'boarding-pass' | 'cinema'

/** AI Prompt 沒有自己的風格選擇器，直接連動彈窗上方常駐風格 */
export const AI_PROMPT_STYLE_BY_THEME: Record<TripThemeId, AiImagePromptStyle> = {
  'editorial-line': 'editorial-line',
  'kawaii-craft': 'kawaii-craft',
  papercut: 'papercut',
  'boarding-pass': 'boarding-pass',
  cinema: 'cinema'
}

export const AI_IMAGE_PROMPT_STYLES: Array<{
  id: AiImagePromptStyle
  label: string
  description: string
}> = [
  {
    id: 'editorial-line',
    label: '日系極簡手繪細線',
    description:
      '日系極簡手繪線條插畫、炭棕色細線（#3D2C24）、局部低飽和淡彩點綴（鼠尾草綠／暖米／霧橘）、大面積留白、旅遊雜誌插圖風、無陰影去背（Japanese minimalist editorial line art, delicate dark charcoal-brown monoline ink, sparse muted watercolor spot-color accents, flat travel journal sketch）；無厚重卡片框，用極細橫線與超大襯線時刻數字排版。'
  },
  {
    id: 'kawaii-craft',
    label: '粗圓線條 Q 版文創',
    description:
      '粗圓線條的 Q 版文創風：粗圓深炭褐外框（#3D2C24）配微硬陰影，航空信封紅藍斜紋邊框與右上角鋸齒郵票明信片版型；搭配海藍、珊瑚橘、奶油黃、鼠尾草綠平塗 Q 版旅遊插畫。'
  },
  {
    id: 'papercut',
    label: '立體手工剪紙',
    description:
      '立體手工剪紙拼貼風：多層霧面色紙裁切拼貼質感（暖燕麥紙底 #F3EFE6、磚紅、松綠、奶油黃），頂部活頁筆記本孔洞、紙膠帶斜貼主插畫、微斜色紙標籤疊壓在插畫一角，下方為錯落微傾的色紙便條行程卡。'
  },
  {
    id: 'boarding-pass',
    label: '雙段式登機證',
    description:
      '雙段式登機證票根風：深海航空藍標頭（#142E4C）、超大機場代碼與航線虛線、三欄登機資訊格、中間半圓撕票虛線、航班時刻表式行程與底部條碼，點綴國際橘（#E85D2A）。'
  },
  {
    id: 'cinema',
    label: '日系電影劇照',
    description:
      '日系電影寬銀幕劇照風：滿版貼頂 16:9 溫暖動畫水粉風景劇照（黃昏暖金光影）、底部壓一行白色電影字幕，下方接深色底（#111113）與琥珀金（#E59A4B）的極簡電影場記表行程。'
  }
]

/**
 * 依共用 Model 產出可直接貼到 Gemini / Nano Banana 的全程一張攻略圖 Prompt。
 * 帶入實際行程資料，要求繁體中文、不得編造未提供的地點。
 */
export function formatTripAsAiImagePrompt(
  model: TripExportModel,
  theme: TripThemeId = 'kawaii-craft'
): string {
  const styleId = AI_PROMPT_STYLE_BY_THEME[theme] || 'kawaii-craft'
  const style =
    AI_IMAGE_PROMPT_STYLES.find((s) => s.id === styleId) || AI_IMAGE_PROMPT_STYLES[0]
  const ratio =
    model.daysCount <= 3
      ? '直式 3:4'
      : model.daysCount <= 5
        ? '直式長圖 9:16'
        : '超長直式長圖（約 9:21），天數多請把字排小一點但仍要可讀'

  const dayLines = model.days.map((day) => {
    const stopsText = day.exportStops.length
      ? day.exportStops
          .map((stop) => {
            const tag = stop.badge ? `（${stop.badge}）` : ''
            const seg = stop.segmentToNext
              ? `，接著${stop.segmentToNext.modeShort}約 ${formatDurationShortZh(stop.segmentToNext.minutes)}`
              : ''
            return `${stop.time.arrivalTime ? `${stop.time.arrivalTime} ` : ''}${stop.displayName}${tag}${seg}`
          })
          .join(' → ')
      : '自由安排（尚未排站點）'
    const hotelText = day.nightHotel ? `；今晚住：${day.nightHotel.place.name}` : ''
    return `- 第 ${day.dayNumber} 天${day.dateLabel ? `（${day.dateLabel}）` : ''}：${stopsText}${hotelText}`
  })

  const hotelText = model.hasRealHotel
    ? model.hotels
        .map((h) => `${h.place.name}（第 ${h.checkInDay}–${h.checkOutDay} 天）`)
        .join('、')
    : model.isLocal
      ? ''
      : '尚未指定（不要自己編飯店）'

  const flightText =
    model.flight && (model.flight.arrivalTime || model.flight.departureTime)
      ? [
          model.flight.arrivalTime
            ? `去程 ${[model.flight.outboundFlightNo, `${model.flight.arrivalTime} 落地`].filter(Boolean).join(' ')}`
            : '',
          model.flight.departureTime
            ? `回程 ${[model.flight.returnFlightNo, `${model.flight.departureTime} 起飛`].filter(Boolean).join(' ')}`
            : ''
        ]
          .filter(Boolean)
          .join(' ／ ')
      : ''

  const lines: string[] = [
    `請根據以下旅遊行程，幫我繪製一張「${style.label}」風格的全程攻略圖（全部天數都在同一張圖上）：`,
    `- 風格：${style.description}`,
    `- 版面比例：${ratio}，依天數分區呈現，每天一格、順序由上到下。`,
    '- 圖上所有文字請使用正確清晰的繁體中文，站名與時間照下方資料一字不改，不要出現錯字、亂碼或英文裝飾字。',
    '- 只畫下方提供的地點與資訊，不要編造沒有提供的景點、餐廳、飯店或時間。',
    '- 文字大小要足夠、對比清楚，放大或傳到 LINE 群組都讀得懂；寧可留白，不要塞滿。',
    '- 畫面右下角加上一個低調的小署名：「直直走 SmoothWay」（不要做成巨大浮水印）。',
    '',
    `標題：【${model.title}】`,
    `目的地與交通：${model.cityLabel}・${model.daysCount} 天・以${model.transportModeLabel}為主・共 ${model.totalStops} 站`,
    ...(flightText ? [`班機：${flightText}`] : []),
    ...(hotelText ? [`住宿：${hotelText}`] : []),
    '',
    '每日行程：',
    ...dayLines
  ]

  return lines.join('\n')
}
