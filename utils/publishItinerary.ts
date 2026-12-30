import { carryEditorialFields, DEFAULT_COMMUNITY_FAQS } from '~/utils/editorialItinerary'
import { isValidItineraryCoverUrl } from '~/utils/itineraryCover'
// 公開投稿轉換：把規劃器行程原樣快照成公開行程。
//
// 鐵則（2026-12-11 事故後訂定）：
// 1. 所有站點都要保留，包含不在內建地點庫的自訂站（Google Maps 貼上、
//    診所、餐廳、超市…）。以前只送 placeIds 再用 getPlaceById 過濾，
//    7 站只剩機場 1 站。
// 2. 時間／停留／交通段照作者排程（computeDayTimeline 與規劃器同一套），
//    不用 09:00 起每 2 小時編時間。
// 3. 票券只列作者真的持有或在路段標記用到的，不繼承同城市精選行程的
//    推薦套票充當「會用到」。
// 4. 不編內容：沒飯店就不顯示飯店、沒預算就不顯示預算、航班只顯示作者
//    實際填的、主要交通由實際路段推導、不宣稱「實際走過」。
import { getPlaceById } from '~/data/places'
import { computeDayTimeline, estimateTravelMinutes, inferStopMealLabel, isAirportPlace } from '~/utils/routeMath'
import { buildTicketTrial } from '~/utils/ticketTrial'
import { classifyPass, isStoredValueCard, shortPassName } from '~/utils/ticketBinding'
import { BUILTIN_DESTINATION_PROFILES, getRecommendedPassesFor, resolveDestinationCountry, resolveDestinationSlug } from '~/utils/destination'
import { cleanOpenHours } from '~/utils/openHours'
import { sanitizePartyMembers } from '~/utils/partyLabel'
import type {
  CityId,
  FlightSchedule,
  HotelStayItem,
  ItineraryDay,
  ItineraryPassItem,
  Place,
  PartyMembers,
  PlannerDayData,
  PublicItinerary
} from '~/types/travel'

export interface PublishPayload {
  title: string
  authorName: string
  summaryNote?: string
  travelStyle?: string
  cityId: CityId
  cityName?: string
  country?: string
  customDestination?: string
  startDate?: string
  transportMode: 'transit' | 'car' | 'taxi'
  /** 只排當地（一日遊、Pass 路線）：不帶航班 */
  tripKind?: 'local'
  carRental?: { company?: string }
  plannerId?: string
  /** 這份規劃器用過的舊 id（本機草稿升級成雲端時換過）：只用來找回原本那篇原地更新，不能拿來驗證身分 */
  previousPlannerIds?: string[]
  /** 共編金鑰：證明是這份規劃器的編輯者，可原地更新已綁帳號的公開頁（不公開） */
  editKey?: string
  flight?: FlightSchedule
  members?: PartyMembers
  hotel?: Place
  hotels?: HotelStayItem[]
  ownedPassIds?: string[]
  customPlaces?: Place[]
  /** 作者有填總預算（NT$）才顯示；規劃器目前沒有此欄位，通常不傳 */
  budgetTwd?: number
  /** 作者在公開面板挑選的站內 Q 版封面（只收白名單路徑） */
  coverImageUrl?: string
  days: PlannerDayData[]
}


const MODE_LABELS = {
  walk: '步行',
  taxi: '計程車',
  car: '自駕',
  transit: '大眾運輸'
} as const

function cleanText(value: unknown, maxLength: number): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
}

function cleanMultiline(value: unknown, maxLength: number): string {
  return String(value ?? '').trim().slice(0, maxLength)
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

function isHhmm(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

// 公開快照不帶私人費用：站點備註只要出現訂房金額、訂房者、電話、
// 待分攤這類私人內容，整段備註就不公開（planner 原文不動）。
// 切句容易切出怪句子，也可能漏掉同段的其他私人資訊，整段拿掉最安全。
const PRIVATE_NOTE_RE = /待分攤|訂房|到店付|線上刷卡|刷卡|電話|\+81[-\d]|NT\$/
export function stripPrivateCostClauses(summary: string): string {
  return PRIVATE_NOTE_RE.test(summary) ? '' : summary
}

function sanitizePlace(raw: Place, cityId: CityId, meta: { cityName: string; country: string }): Place {
  return {
    id: cleanText(raw.id, 120),
    name: cleanText(raw.name, 80) || '自訂站點',
    cityId,
    cityName: cleanText(raw.cityName, 40) || meta.cityName,
    country: cleanText(raw.country, 40) || meta.country,
    category: (cleanText(raw.category, 20) || '景點') as Place['category'],
    lat: clampNumber(raw.lat, -90, 90, 0),
    lng: clampNumber(raw.lng, -180, 180, 0),
    stayMinutes: Math.round(clampNumber(raw.stayMinutes, 0, 24 * 60, 60)),
    openHours: cleanOpenHours(cleanText(raw.openHours, 200)),
    summary: stripPrivateCostClauses(cleanMultiline(raw.summary, 300)),
    estimatedCostTwd: Math.round(clampNumber(raw.estimatedCostTwd, 0, 100000, 0)),
    tags: Array.isArray(raw.tags) ? raw.tags.map((t) => cleanText(t, 30)).filter(Boolean).slice(0, 8) : [],
    // 查證過的最近車站（交通段上下車站顯示），公開頁不要掉成單端
    ...(cleanText(raw.nearestStation, 80) ? { nearestStation: cleanText(raw.nearestStation, 80) } : {}),
    // 機場站到市區常見交通（目的地資料），公開頁移動時間才跟規劃頁一致
    ...(Number(raw.cityTransferMinutes) > 0
      ? {
          cityTransferMinutes: Math.round(clampNumber(raw.cityTransferMinutes, 1, 300, 60)),
          ...(cleanText(raw.cityTransferLabel, 40) ? { cityTransferLabel: cleanText(raw.cityTransferLabel, 40) } : {})
        }
      : {})
    // affiliate 一律不帶進公開快照，避免把廣告商品說成作者用到的
  }
}

function sanitizeFlight(raw?: FlightSchedule): FlightSchedule | undefined {
  if (!raw) return undefined
  const flight: FlightSchedule = {
    arrivalTime: isHhmm(raw.arrivalTime) ? raw.arrivalTime : '',
    departureTime: isHhmm(raw.departureTime) ? raw.departureTime : ''
  }
  const textFields = [
    'outboundFlightNo',
    'returnFlightNo',
    'outboundAirline',
    'returnAirline',
    'outboundFromCode',
    'outboundFromName',
    'outboundToCode',
    'outboundToName',
    'returnFromCode',
    'returnFromName',
    'returnToCode',
    'returnToName',
    'baggageNote'
  ] as const
  for (const field of textFields) {
    const value = cleanText(raw[field], 40)
    if (value) flight[field] = value
  }
  const timeFields = ['outboundDepartTime', 'returnArrivalTime'] as const
  for (const field of timeFields) {
    if (isHhmm(raw[field])) flight[field] = raw[field]
  }
  // 完全沒填班號也沒填時間就不公開航班區塊，不拿示範航班充當
  const hasAny =
    flight.outboundFlightNo || flight.returnFlightNo || flight.arrivalTime || flight.departureTime
  return hasAny ? flight : undefined
}

function taipeiToday(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now)
}

export function parsePublishTags(raw?: string): string[] {
  return [
    ...new Set(
      String(raw || '')
        .split(/[、，,・/]/)
        .map((tag) => tag.trim())
        .filter(Boolean)
    )
  ].slice(0, 6)
}

/**
 * 把投稿 payload 轉成公開行程。existing 存在時（重新投稿同一份行程）
 * 沿用原 slug 與 publishedAt，原地更新，不產生重複篇。
 */
export function buildCommunityItinerary(
  body: PublishPayload,
  now: Date,
  existing?: PublicItinerary,
  options?: { canRenameEditorialAuthor?: boolean }
): PublicItinerary {
  const cityId: CityId = body.cityId && BUILTIN_DESTINATION_PROFILES[body.cityId] ? body.cityId : 'busan'
  const meta = {
    cityName: cleanText(body.cityName, 40) || cleanText(body.customDestination, 40) || BUILTIN_DESTINATION_PROFILES[cityId].label,
    country: cleanText(body.country, 40) || resolveDestinationCountry(cityId, body.customDestination) || (body.customDestination?.trim() ? '' : BUILTIN_DESTINATION_PROFILES[cityId].country)
  }
  const title = cleanText(body.title, 60)
  // 站方上稿的篇：署名維持後台設定的站方名稱，不被一般發布者暱稱蓋掉；
  // 管理員本人重新發布時可改署名（例如編輯部改小隊），伺服器端驗證身分後才傳這個旗標
  const authorName =
    existing?.editorial && existing.authorName && !options?.canRenameEditorialAuthor
      ? existing.authorName
      : cleanText(body.authorName, 20)
  const summaryNote = cleanMultiline(body.summaryNote, 180)
  const transportMode = body.transportMode === 'car' ? 'car' : body.transportMode === 'taxi' ? 'taxi' : 'transit'
  const isLocal = body.tripKind === 'local'
  // 當地路線不搭機：就算草稿殘留航班也不公開
  const flight = isLocal ? undefined : sanitizeFlight(body.flight)
  const startDate =
    typeof body.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.startDate)
      ? body.startDate
      : undefined

  const nonEmptyDays = (Array.isArray(body.days) ? body.days : [])
    .filter((d) => Array.isArray(d?.placeIds) && d.placeIds.length > 0)
    .slice(0, 14)
  if (nonEmptyDays.length === 0) {
    throw new Error('請至少安排 1 個景點再公開分享')
  }

  const tags = parsePublishTags(body.travelStyle)
  const travelStyle =
    tags.join('、') ||
    (nonEmptyDays.length === 1 ? '一日快閃' : nonEmptyDays.length === 2 ? '週末小旅行' : '順路分享')

  // 地點解析：自訂站／飯店優先，其次內建庫；解析不到也保留站點（用作者改的名）
  const customById = new Map<string, Place>()
  for (const raw of Array.isArray(body.customPlaces) ? body.customPlaces.slice(0, 300) : []) {
    if (raw?.id) customById.set(String(raw.id), sanitizePlace(raw, cityId, meta))
  }
  const hotelPlaces: Place[] = []
  if (body.hotel?.id) hotelPlaces.push(sanitizePlace(body.hotel, cityId, meta))
  for (const stay of Array.isArray(body.hotels) ? body.hotels.slice(0, 20) : []) {
    if (stay?.place?.id) hotelPlaces.push(sanitizePlace(stay.place, cityId, meta))
  }
  const resolvePlace = (id: string, fallbackName: string): Place => {
    const found =
      customById.get(id) ||
      hotelPlaces.find((p) => p.id === id) ||
      (() => {
        const builtin = getPlaceById(id)
        return builtin ? sanitizePlace(builtin, cityId, meta) : undefined
      })()
    if (found) return fallbackName && fallbackName !== found.name ? { ...found, name: fallbackName } : found
    // 解析不到的地點也原樣保留這一站，絕不默默丟掉
    return {
      id,
      name: fallbackName || '自訂站點',
      cityId,
      cityName: meta.cityName,
      country: meta.country,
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

  const snapshotPlaces = new Map<string, Place>()
  const segmentModeCounts = { walk: 0, taxi: 0, car: 0, transit: 0 }

  const formattedDays: ItineraryDay[] = nonEmptyDays.map((day, dIdx) => {
    const dayNumber = dIdx + 1
    const places = day.placeIds.slice(0, 40).map((placeId, sIdx) => {
      const nameOverride = cleanText(day.stopNameOverrides?.[sIdx], 80)
      const place = resolvePlace(String(placeId), nameOverride)
      if (!snapshotPlaces.has(place.id)) snapshotPlaces.set(place.id, place)
      return place
    })

    // 與規劃器同一套時間計算：實際抵達／離開／停留／空檔
    const timeline = computeDayTimeline(
      places,
      dayNumber,
      day.transportMode || transportMode,
      flight,
      day.stayOverrides,
      day.startTime,
      day.stopStartOverrides,
      day.segmentOverrides
    )

    const stops = places.map((place, sIdx) => {
      const slot = timeline[sIdx]
      let transportToNext: ItineraryDay['stops'][number]['transportToNext']
      if (sIdx < places.length - 1 && slot && timeline[sIdx + 1]) {
        const mode = day.segmentOverrides?.[sIdx]?.mode || day.transportMode || transportMode
        segmentModeCounts[mode] += 1
        const toMinutes = (hhmm: string) => {
          const [h, m] = hhmm.split(':').map(Number)
          return h * 60 + m
        }
        const gapMinutes = Math.max(0, timeline[sIdx + 1].gapMinutesBefore || 0)
        const minutes = Math.max(
          0,
          toMinutes(timeline[sIdx + 1].arrivalTime) - toMinutes(slot.departTime) - gapMinutes
        )
        transportToNext = {
          mode,
          // 車段標籤照實際 mode：taxi 計程車、car 自駕，不用合併標籤
          modeLabel: MODE_LABELS[mode],
          minutes,
          gapMinutes,
          ...(day.segmentPasses?.[sIdx]
            ? { passId: String(day.segmentPasses[sIdx]).slice(0, 80) }
            : {})
        }
      }
      // 最後一天末站機場：結束時間是回程起飛時刻，不是任意切的停留分鐘
      // （例如 17:58 到機場、22:00 起飛，不能寫成 17:58–19:28 停留 90 分，
      // 會讓人以為 19:28 就離開機場；最晚到機場時間由公開頁另行標示）
      const isFinalAirportStop =
        dIdx === nonEmptyDays.length - 1 &&
        sIdx === places.length - 1 &&
        places.length > 1 &&
        (isAirportPlace(place) || place.name.includes('機場')) &&
        Boolean(flight?.departureTime)
      const toMin = (hhmm: string) => {
        const [h, m] = hhmm.split(':').map(Number)
        return h * 60 + m
      }
      return {
        placeId: place.id,
        name: place.name,
        startTime: slot?.arrivalTime || '',
        endTime: isFinalAirportStop ? flight!.departureTime : slot?.departTime || '',
        stayMinutes: isFinalAirportStop
          ? Math.max(0, toMin(flight!.departureTime) - toMin(slot?.arrivalTime || flight!.departureTime))
          : slot?.stayMinutes ?? place.stayMinutes,
        category: place.category,
        openHours: cleanOpenHours(place.openHours) || undefined,
        // 餐別標籤照規劃器同一推導（含作者手動覆寫），公開頁直接顯示
        // null 也要存：作者手動選「無」時公開頁不可再依時間推導回來
        mealLabel: inferStopMealLabel(
          { ...place, name: day.stopNameOverrides?.[sIdx]?.trim() || place.name },
          slot?.arrivalTime ? toMin(slot.arrivalTime) : undefined,
          ['breakfast', 'lunch', 'tea', 'dinner', 'supper', 'none'].includes(day.stopMealOverrides?.[sIdx] as string)
            ? day.stopMealOverrides?.[sIdx]
            : undefined,
        ),
        // 只放作者自己的備註，不拿地點庫的介紹文充當作者筆記
        note: cleanMultiline(day.stopNotes?.[sIdx], 500),
        transportToNext
      }
    })

    // 住宿：只顯示作者真的排的飯店；一日快閃／沒排飯店就不顯示
    const stay = (Array.isArray(body.hotels) ? body.hotels : []).find(
      (h) => h && h.checkInDay <= dayNumber && dayNumber < h.checkOutDay
    )
    const stayHotelName = stay?.place?.name
      ? cleanText(stay.place.name, 80)
      : body.hotel?.name && nonEmptyDays.length > 1
        ? cleanText(body.hotel.name, 80)
        : ''

    return {
      dayNumber,
      title: cleanText(day.title, 50) || `第 ${dayNumber} 天`,
      summary: `共 ${stops.length} 站，照作者排的時間與順序。`,
      ...(stayHotelName ? { stayHotel: { name: stayHotelName, areaNote: '' } } : {}),
      stops
    }
  })

  // 票券：只列作者持有（ownedPassIds）或在路段／當日標記用到的
  const usedPassIds = new Set<string>()
  const passUseDays = new Map<string, Set<number>>()
  for (const id of Array.isArray(body.ownedPassIds) ? body.ownedPassIds : []) {
    if (id) usedPassIds.add(String(id))
  }
  nonEmptyDays.forEach((day, dIdx) => {
    const ids = [
      ...(Array.isArray(day.passIds) ? day.passIds : []),
      ...Object.values(day.segmentPasses || {})
    ]
    for (const id of ids) {
      if (!id) continue
      usedPassIds.add(String(id))
      if (!passUseDays.has(String(id))) passUseDays.set(String(id), new Set())
      passUseDays.get(String(id))!.add(dIdx + 1)
    }
  })
  // 試算數字跟著公開快照走：票券卡顯示「單買約 NT$X → 買這張省 NT$Y」，
  // 用與規劃器同一套 buildTicketTrial，不編數字。
  const trialStops = nonEmptyDays.flatMap((day, dIdx) =>
    (day.placeIds || []).map((placeId, index) => {
      const place = resolvePlace(String(placeId), day.stopNameOverrides?.[index]?.trim() || '')
      return {
        dayNumber: dIdx + 1,
        index,
        placeId: place.id,
        name: place.name,
        category: place.category,
        tags: place.tags,
        note: day.stopNotes?.[index] || '',
        estimatedCostTwd: place.estimatedCostTwd,
        purchased: Boolean(day.tickets?.[index]?.purchased)
      }
    })
  )
  const trialSegments = nonEmptyDays.flatMap((day, dIdx) => {
    const places = (day.placeIds || []).map((placeId, index) =>
      resolvePlace(String(placeId), day.stopNameOverrides?.[index]?.trim() || '')
    )
    return places.slice(0, -1).map((from, index) => {
      const to = places[index + 1]
      const segOv = day.segmentOverrides?.[index]
      const mode: 'transit' | 'car' | 'taxi' =
        segOv?.mode === 'car' ? 'car' : segOv?.mode === 'taxi' ? 'taxi' : segOv?.mode === 'transit' ? 'transit' : day.transportMode || transportMode
      const estimate = estimateTravelMinutes(from, to, mode)
      return {
        dayNumber: dIdx + 1,
        index,
        fromName: from.name,
        toName: to.name,
        modeLabel: segOv?.mode === 'walk' ? '步行' : mode === 'car' ? '自駕' : mode === 'taxi' ? '計程車' : estimate.modeLabel,
        distanceKm: estimate.distanceKm,
        fromCity: from.cityName,
        toCity: to.cityName,
        fromLat: from.lat,
        fromLng: from.lng,
        toLat: to.lat,
        toLng: to.lng,
        markedPassId: day.segmentPasses?.[index]
      }
    })
  })
  const allPasses = getRecommendedPassesFor(cityId, body.customDestination)
  const trial = buildTicketTrial({
    passes: allPasses,
    fareContext: { cityId, customDestination: body.customDestination, placeHint: '' },
    stops: trialStops,
    segments: trialSegments,
    ownedPassIds: Array.isArray(body.ownedPassIds) ? body.ownedPassIds : []
  })
  const trialByPassId = new Map(trial.rows.map((row) => [row.pass.id, row]))

  const recommendedPasses: ItineraryPassItem[] = allPasses
    .filter((pass) => {
      if (usedPassIds.has(pass.id)) return true
      // 作者沒手動標記、但試算涵蓋多處且回本的景點 Pass 也要進彙整，
      // 不然主打 Pass 的行程公開頁只剩 eSIM。
      const row = trialByPassId.get(pass.id)
      return Boolean(row && row.coveredStops.length >= 2 && (row.verdictTone === 'worth' || row.verdictTone === 'close'))
    })
    .map((pass) => {
      const row = trialByPassId.get(pass.id)
      const markedDays = [...(passUseDays.get(pass.id) || [])].sort((a, b) => a - b)
      const days =
        row && row.suggestedDayNumbers.length > 1
          ? row.suggestedDayNumbers
          : markedDays
      const verdict =
        row && (row.verdictTone === 'worth' || row.verdictTone === 'close') && row.coveredCount > 0
          ? row.verdict
          : null
      // 無限搭通票沒回本時改推同行程的儲值卡，數字用引擎的試算
      if (
        !verdict && row && row.verdictTone === 'single' && row.coveredCount > 0 &&
        classifyPass(pass) === 'transport-pass' && !isStoredValueCard(pass) &&
        row.singleBuyEstimateTwd !== null && row.passPriceTwd !== null
      ) {
        const stored = allPasses.find((p) => isStoredValueCard(p))
        if (stored) {
          return {
            ...pass,
            name: stored.name,
            tag: '這趟單買比較划算',
            priceText: '依儲值金額',
            useDays: '全程通用',
            reason: `這趟市區搭乘約 ${row.coveredCount} 段，單買約 NT$${row.singleBuyEstimateTwd.toLocaleString()}，${pass.name} NT$${row.passPriceTwd.toLocaleString()} 起不划算；用${shortPassName(stored)}逐段扣款就好。`
          }
        }
      }
      return {
        ...pass,
        useDays: days.length ? days.map((d) => `Day ${d}`).join(' · ') : '全程通用',
        reason: verdict
          ? usedPassIds.has(pass.id)
            ? `${authorName} 這趟用這張：${verdict}（粗估）`
            : `這趟景點用這張試算：${verdict}（粗估，出發前查官方清單）`
          : `${authorName} 在這趟行程有用到這張票券。`
      }
    })

  // 主要交通由實際路段推導，不用全域設定猜（例如計程車＋步行）
  const modeOrder = (['taxi', 'car', 'transit', 'walk'] as const).filter((m) => segmentModeCounts[m] > 0)
  const transportLabel = modeOrder.length
    ? modeOrder.map((m) => (m === 'taxi' ? '計程車' : m === 'car' ? '自駕' : m === 'transit' ? '大眾運輸' : '步行')).join('＋')
    : transportMode === 'car'
      ? '自駕為主'
      : transportMode === 'taxi'
        ? '計程車'
        : '大眾運輸'

  // WOWPASS 文案跟著主要交通走：沒搭大眾運輸就講換匯與刷卡消費，不寫地鐵公車必備
  if (!modeOrder.includes('transit')) {
    for (const pass of recommendedPasses) {
      if (/WOWPASS/i.test(pass.name)) {
        pass.tag = '換匯與刷卡消費'
        pass.reason = `這趟主要交通是${transportLabel}，WOWPASS 在這裡主要用來換匯、刷卡消費與超商付款，不必為了搭車儲值太多。`
      }
    }
  }

  const totalStops = formattedDays.reduce((acc, d) => acc + d.stops.length, 0)
  const budgetTwd = Number(body.budgetTwd)
  const today = taipeiToday(now)

  // slug 城市段用目的地自己的 slug（福岡 fukuoka、北九州 kyushu），
  // 不要拿預設 cityId 充數（自訂城市 cityId 停在 busan，福岡曾變 community-busan-…）。
  // 既有 slug 城市段不符時換掉、保留天數與後綴；舊 slug 留作別名，舊連結不斷。
  const regionSlug = resolveDestinationSlug(cityId, body.customDestination, title)
  const existingSlug = existing?.slug
  const slug = existingSlug
    ? existingSlug.replace(/^community-.+?-(\d+d-)/, `community-${regionSlug}-$1`)
    : `community-${regionSlug}-${nonEmptyDays.length}d-${now.getTime().toString(36)}`
  const slugAliases = [
    ...new Set([
      ...(existingSlug && existingSlug !== slug ? [existingSlug] : []),
      ...(existing?.slugAliases || [])
    ])
  ]
    .filter((alias) => alias !== slug && /^[a-z0-9-]+$/.test(alias))
    .slice(0, 10)

  return {
    slug,
    ...(slugAliases.length ? { slugAliases } : {}),
    title,
    seoTitle: `${title}｜${authorName} 分享的 ${meta.cityName} ${nonEmptyDays.length} 日行程`,
    seoDescription:
      summaryNote ||
      `${authorName} 分享的 ${meta.cityName} ${nonEmptyDays.length} 日行程安排，附完整逐日動線與時間。`,
    cityId,
    cityName: meta.cityName,
    country: meta.country,
    daysCount: nonEmptyDays.length,
    travelStyle,
    heroGradient: 'from-stone-800 to-stone-700',
    highlights: [
      summaryNote || `${authorName} 分享的行程安排`,
      `共 ${nonEmptyDays.length} 天・${totalStops} 站`,
      '可一鍵複製到你的排程工作台微調'
    ],
    ...(Number.isFinite(budgetTwd) && budgetTwd > 0
      ? { totalBudgetTwd: `約 NT$ ${Math.round(budgetTwd).toLocaleString()} / 人（不含機票住宿）` }
      : {}),
    transportMode: transportLabel,
    updatedAt: today,
    publishedAt: existing?.publishedAt || now.toISOString(),
    authorName,
    members: sanitizePartyMembers(body.members),
    isCommunity: true,
    ...(isLocal ? { tripKind: 'local' as const } : {}),
    sourcePlannerId: cleanText(body.plannerId, 80) || existing?.sourcePlannerId,
    startDate,
    customDestination: cleanText(body.customDestination, 60) || undefined,
    flight,
    customPlaces: [...snapshotPlaces.values()],
    recommendedPasses,
    days: formattedDays,
    faqs: DEFAULT_COMMUNITY_FAQS,
    // 管理員在後台補的站方欄位（站方上稿、Pass 路線、說明、常見問題）重新發布時保留；
    // 署名以這次算出的 authorName 為準（管理員改名時不被舊名蓋回）；
    // 作者在公開面板主動挑的站內 Q 版封面優先套用
    ...carryEditorialFields(existing),
    ...(isValidItineraryCoverUrl(body.coverImageUrl)
      ? { coverImageUrl: body.coverImageUrl!.trim() }
      : {}),
    authorName
  }
}

/**
 * 找可原地更新的既有投稿：先認來源規劃器 id；
 * 舊投稿還沒綁 plannerId 時，用同作者＋同標題＋同城市認領一次並綁定，
 * 讓錯誤的舊篇（例如只剩 1 站那篇）重新投稿後直接被修正、不留重複。
 */
export function findUpdatableCommunityItinerary(
  existing: PublicItinerary[],
  body: PublishPayload
): PublicItinerary | undefined {
  const plannerId = cleanText(body.plannerId, 80)
  if (plannerId) {
    const byPlanner = existing.find((item) => item.sourcePlannerId === plannerId)
    if (byPlanner) return byPlanner
  }
  // 本機草稿升級成雲端行程換了 id：用舊 id 找回原本那篇（重新公開後 sourcePlannerId 會改成新 id）
  const previousIds = Array.isArray(body.previousPlannerIds)
    ? body.previousPlannerIds.slice(0, 10).map((id) => cleanText(id, 80)).filter(Boolean)
    : []
  for (const id of previousIds.reverse()) {
    const byPrevious = existing.find((item) => item.sourcePlannerId === id)
    if (byPrevious) return byPrevious
  }
  return existing.find(
    (item) =>
      !item.sourcePlannerId &&
      item.authorName === cleanText(body.authorName, 20) &&
      item.title === cleanText(body.title, 60) &&
      item.cityId === body.cityId
  )
}

/**
 * 重新公開時能不能改掉找到的那篇：
 * - 綁帳號的：發布者本人，或拿得出這份行程共編金鑰的人 → 更新；其他人 → 拒絕（403）
 * - 沒綁帳號的（訪客發布）：拿得出共編金鑰的人 → 更新（登入者順便認領綁定）；
 *   其他人（含登入者）→ 當成新的一篇，不覆蓋別人的頁面
 * keyVerified 只能是「目前 plannerId 等於這篇的來源 id，且共編金鑰正確」；舊 id 找到的不算
 */
export function decidePublishTarget(input: {
  existing?: PublicItinerary
  userSub?: string
  keyVerified: boolean
}): 'update' | 'new' | 'forbidden' {
  const { existing, userSub, keyVerified } = input
  if (!existing) return 'new'
  if (existing.ownerUserId) {
    return existing.ownerUserId === userSub || keyVerified ? 'update' : 'forbidden'
  }
  return keyVerified ? 'update' : 'new'
}

/**
 * 拿得出共編金鑰的人查「這份行程已公開的那篇」：重新整理後訪客也知道是更新不是新發布，
 * 暱稱與旅遊風格標籤也能帶回來（標籤沒帶回的話，對話框會跳回預設詞，
 * 下次直接按公開就把改好的標籤蓋掉）。只認目前 id，站方隱藏的不算。
 */
export function findPublishedForPlanner(
  list: PublicItinerary[],
  plannerId: string,
): { slug: string; authorName: string; travelStyle: string } | null {
  if (!plannerId) return null
  const item = list.find((entry) => entry.sourcePlannerId === plannerId && !entry.hidden)
  return item ? { slug: item.slug, authorName: item.authorName || '', travelStyle: item.travelStyle || '' } : null
}
