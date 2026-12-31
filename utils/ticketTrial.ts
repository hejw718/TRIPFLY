import type {
  ItineraryPassItem,
  PassCategory,
  TransportOperator,
} from '~/types/travel'
import {
  classifyPass,
  coveredPlaceKey,
  isPaidAttractionStop,
  passCoversStop,
  passCoverageNote,
  shortPassName,
  isStoredValueCard,
} from '~/utils/ticketBinding'
import { classifyLeg } from '~/utils/legOperator'
import { getDestinationCurrency } from '~/utils/destination'
import { transitFareLocal, type FareContext } from '~/utils/transitFare'
import { resolvePassRule, type PassRule, type PassBox } from '~/utils/passRules'
import { isAirportSegmentByName } from '~/utils/segmentPassLabel'

// 票券試算（主流程先排再算）：行程排好後，依實際站點／路段精準綁定，
// 算出每張券涵蓋幾站／幾段、單買粗估與回本判斷。Step 3 抽屜與
// Step 4 採買清單共用同一份結果，上下不會互相矛盾。
//
// 試算原則（避免三種誤判）：
// 1. 營運商白名單：路段先分類營運商（legOperator），票券只算白名單內的
//    路段，excludedRouteKeys 明確排除（例如 JR 九州券不含博多↔小倉）。
// 2. 滑動視窗：只算連續 validDays 天內車資最高的區間，一日券不跨日累加。
// 3. 互斥與已購重算：同 mutualExclusionGroup 只推省最多的主力；
//    使用者勾選已購買後，其餘券只用剩下的未覆蓋路段重新試算。

export interface TrialStop {
  dayNumber: number
  index: number
  placeId: string
  name: string
  category?: string
  tags?: string[]
  note?: string
  estimatedCostTwd?: number
  purchased?: boolean
}

export interface TrialSegment {
  dayNumber: number
  index: number
  fromName: string
  toName: string
  modeLabel: string
  distanceKm?: number
  fromCity?: string
  toCity?: string
  markedPassId?: string
  fromLat?: number
  fromLng?: number
  toLat?: number
  toLng?: number
  /** 分類後的營運商（試算時填入，供明細顯示與除錯） */
  operator?: TransportOperator
  routeKey?: string
  fareEstimateTwd?: number
}

export type TicketTrialStatus =
  | 'owned'
  | 'primary'
  | 'alternative'
  | 'supplement'
  | 'essential'
  | 'overlap'
  | 'not-worth'
  | 'unused'

export interface TicketTrialRow {
  pass: ItineraryPassItem
  kind: ReturnType<typeof classifyPass>
  category: PassCategory
  validDays: number
  /** 版本標註，例如「以 3 日券試算」 */
  versionLabel?: string
  coveredStops: TrialStop[]
  coveredSegments: TrialSegment[]
  coveredCount: number
  /** 最佳視窗內單買粗估（NT$）；估不出來時 null，不硬編數字 */
  singleBuyEstimateTwd: number | null
  passPriceTwd: number | null
  /** 單買粗估 − 票價；正值代表回本 */
  savingsTwd: number | null
  /** 建議啟用區間，例如「建議 D2–D4 使用」；無涵蓋時 null */
  suggestedDaysLabel: string | null
  /** 建議啟用天數（1 起算），多日券一鍵排入用 */
  suggestedDayNumbers: number[]
  status: TicketTrialStatus
  isRecommended: boolean
  verdict: string
  /** worth=建議買、close=接近回本、single=單買就好、none=這趟用不到 */
  verdictTone: 'worth' | 'close' | 'single' | 'none'
  coverageNote: string
}

export interface SingleTicketItem {
  key: string
  name: string
  dayNumbers: number[]
  purchased: boolean
  estimateTwd: number | null
}

// 已知付費站點的單買門票粗估（NT$，約略市價）：站點 estimatedCostTwd
// 是整站花費（含吃喝購物），直接拿來比周遊券會高估回本，所以另給門票估值。
const TICKET_ESTIMATE_TWD: Record<string, number> = {
  'busan-songdo-cable': 420,
  'busan-blueline-mipo': 450,
  'busan-shinsegae': 590,
  // 官網單買價：Luge 2 趟 25,000 韓元
  'busan-skyline-luge': 590,
  // 2026-12 官方門票粗估（韓元換算約略）：海岸列車全站券、ARTE、X the SKY、
  // CLUB D OASIS、樂天世界、Running Man、雷射槍對戰
  'busan-cheongsapo-beach-train': 370,
  'busan-arte-museum': 510,
  'busan-x-the-sky': 670,
  'busan-club-d-oasis': 760,
  'busan-lotte-world': 1130,
  'busan-running-man': 440,
  'busan-songdo-laser-arena': 350,
  'busan-samjeong-laser-arena': 350,
  // Spa Land 成人 ₩26,000、ibgogage 韓服 ₩12,000、Flipbook 1 本 ₩15,000（2 張 Pass 換 1 本）
  'busan-spa-land': 600,
  'busan-ibgogage': 280,
  'busan-flipbook-studio': 350,
  'seoul-gyeongbokgung': 70,
  'seoul-namsan-tower': 480,
  'seoul-lotte-world': 1350,
  'kansai-osaka-castle': 250,
  'kansai-umeda': 420,
  'kansai-usj': 1920,
  'tokyo-skytree': 500,
  'tokyo-disney': 1900,
  'okinawa-churaumi': 480,
  'okinawa-world': 560,
  'shikoku-ritsurin': 90,
  'shikoku-matsuyama-castle': 110,
  'kyushu-kumamoto-castle': 160,
  'kyushu-glover-garden': 130,
  'kyushu-mount-inasa': 260,
  'kyushu-huis-ten-bosch': 1650,
  'kyushu-fukuoka-tower': 170,
  'kyushu-kokura-castle': 80,
  'kyushu-beppu-jigoku': 480,
  'kyushu-senganen': 210,
  'nz-sky-tower': 800,
  'nz-auckland-museum': 600,
  'nz-te-puia': 1700,
  'nz-redwoods': 700,
  'nz-polynesian-spa': 900,
  'nz-hobbiton': 2300,
  'nz-waitomo': 1500,
  'nz-hamilton-gardens': 400,
  'hokkaido-mount-hakodate': 400,
}

export function parsePassPriceTwd(priceText: string): number | null {
  const match = priceText.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/)
  return match ? Math.round(Number(match[1])) : null
}

/** 單站門票粗估（NT$）；攻略頁票券試算與行程試算共用同一份估值 */
export function estimateStopTicketTwd(stop: TrialStop): number | null {
  if (TICKET_ESTIMATE_TWD[stop.placeId]) return TICKET_ESTIMATE_TWD[stop.placeId]
  // 未知站點用站點預估花費的一半粗估門票，避免把餐飲購物全算進去。
  if (stop.estimatedCostTwd && stop.estimatedCostTwd > 0) {
    return Math.round(stop.estimatedCostTwd / 2)
  }
  return null
}

/**
 * 交通單程票價（NT$）：有官方票價就以 utils/transitFare 為準（跟每日交通費同一份），
 * 查不到才退回粗估級距。X 被高估會讓票券顯得比實際更值得買。
 */
function segmentFareEstimate(
  segment: TrialSegment,
  operator?: TransportOperator,
  fareContext?: FareContext,
): number {
  if (fareContext) {
    const local = transitFareLocal(segment)
    if (local) {
      const currency = getDestinationCurrency(fareContext.cityId, fareContext.customDestination)
      if (currency && currency.code === local.currency) {
        return Math.round(local.amount * currency.rateToTwd)
      }
    }
  }
  const km = segment.distanceKm || 0
  if (/機場|airport/i.test(`${segment.fromName} ${segment.toName}`)) {
    // 地鐵進機場（例如福岡機場線）就是市區票價，不能用機場接送量級估。
    if (operator === 'FUKUOKA_SUBWAY' || operator === 'SUBWAY') return 60
    return km > 40 ? 450 : 260
  }
  if (km > 120) return 1150
  if (km > 80) return 900
  if (km > 50) return 650
  if (km > 30) return 420
  if (km > 15) return 160
  return 60
}

function segmentInPassBox(
  segment: Pick<TrialSegment, 'fromLat' | 'fromLng' | 'toLat' | 'toLng'>,
  box: PassBox | undefined,
): boolean {
  if (!box) return true
  const ends: Array<[number | undefined, number | undefined]> = [
    [segment.fromLat, segment.fromLng],
    [segment.toLat, segment.toLng],
  ]
  for (const [lat, lng] of ends) {
    if (typeof lat !== 'number' || typeof lng !== 'number') return true
    if (lat < box.latMin || lat > box.latMax) return false
    if (lng < box.lngMin || lng > box.lngMax) return false
  }
  return true
}

interface EnrichedSegment extends TrialSegment {
  key: string
  operator: TransportOperator
  alternativeOperators: TransportOperator[]
  fareTwd: number
}

interface WindowResult<T> {
  items: T[]
  totalTwd: number
  startDay: number
  endDay: number
}

/** 滑動視窗：連續 validDays 天內，金額總和最高的區間。 */
function bestWindow<T extends { dayNumber: number }>(
  items: T[],
  amountOf: (item: T) => number,
  validDays: number,
  maxTripDay: number,
): WindowResult<T> | null {
  if (items.length === 0) return null
  const candidateStarts = Array.from(new Set(items.map((item) => item.dayNumber))).sort(
    (a, b) => a - b,
  )
  let best: WindowResult<T> | null = null
  for (const startDay of candidateStarts) {
    const endDay = startDay + validDays - 1
    const windowItems = items.filter(
      (item) => item.dayNumber >= startDay && item.dayNumber <= endDay,
    )
    const totalTwd = windowItems.reduce((sum, item) => sum + amountOf(item), 0)
    if (
      !best ||
      totalTwd > best.totalTwd ||
      (totalTwd === best.totalTwd && windowItems.length > best.items.length)
    ) {
      best = {
        items: windowItems,
        totalTwd,
        startDay,
        endDay: Math.min(endDay, Math.max(maxTripDay, startDay)),
      }
    }
  }
  return best
}

function suggestedLabel(window: WindowResult<unknown> | null): string | null {
  if (!window) return null
  return window.startDay === window.endDay
    ? `建議 D${window.startDay} 使用`
    : `建議 D${window.startDay}–D${window.endDay} 使用`
}

interface RowDraft {
  pass: ItineraryPassItem
  kind: TicketTrialRow['kind']
  rule: PassRule
  coveredStops: TrialStop[]
  coveredSegments: EnrichedSegment[]
  singleBuyEstimateTwd: number | null
  passPriceTwd: number | null
  savingsTwd: number | null
  suggestedDaysLabel: string | null
  suggestedDayNumbers: number[]
  verdictTone: TicketTrialRow['verdictTone']
  verdict: string
  status: TicketTrialStatus
  owned: boolean
}

function buildVerdict(draft: {
  pass: ItineraryPassItem
  kind: TicketTrialRow['kind']
  coveredCount: number
  singleBuyEstimateTwd: number | null
  passPriceTwd: number | null
  savingsTwd: number | null
  suggestedDaysLabel: string | null
  pricePerSegment?: boolean
  unitPriceTwd?: number | null
}): Pick<TicketTrialRow, 'verdict' | 'verdictTone'> {
  const { pass, kind, coveredCount, singleBuyEstimateTwd, passPriceTwd, savingsTwd } = draft
  if (coveredCount === 0) {
    return { verdict: '這趟還沒排到會用到的站點／路段，先不用買。', verdictTone: 'none' }
  }
  if (kind === 'rental-car') {
    return {
      verdict: `涵蓋 ${coveredCount} 段自駕移動，油錢、過路費與停車費另計。`,
      verdictTone: 'worth',
    }
  }
  if (kind === 'airport-transfer') {
    return {
      verdict: `涵蓋 ${coveredCount} 段機場往返，多人同行或紅眼班機比較省事。`,
      verdictTone: 'close',
    }
  }
  if (isStoredValueCard(pass)) {
    return {
      verdict: `這趟有 ${coveredCount} 段會用到，先儲值逐段扣款就好，不用先算回本。`,
      verdictTone: 'worth',
    }
  }
  const windowText = draft.suggestedDaysLabel ? `${draft.suggestedDaysLabel}，` : ''
  const priceText =
    draft.pricePerSegment && draft.unitPriceTwd && coveredCount > 1
      ? `買 ${coveredCount} 張單程票約 NT$${passPriceTwd?.toLocaleString()}（每張約 NT$${draft.unitPriceTwd.toLocaleString()} 起）`
      : `買這張約 NT$${passPriceTwd?.toLocaleString()} 起`
  if (singleBuyEstimateTwd !== null && passPriceTwd !== null && savingsTwd !== null) {
    if (savingsTwd >= 0) {
      return {
        verdict: `單買約 NT$${singleBuyEstimateTwd.toLocaleString()} → 買這張省 NT$${savingsTwd.toLocaleString()}`,
        verdictTone: 'worth',
      }
    }
    if (singleBuyEstimateTwd >= passPriceTwd * 0.7) {
      return {
        verdict: `單買約 NT$${singleBuyEstimateTwd.toLocaleString()}，接近回本，再多用一段就划算`,
        verdictTone: 'close',
      }
    }
    return {
      verdict: `單買約 NT$${singleBuyEstimateTwd.toLocaleString()}，單買就好`,
      verdictTone: 'single',
    }
  }
  if (coveredCount >= 3) {
    return { verdict: `涵蓋 ${coveredCount} 處，用滿通常回本。`, verdictTone: 'worth' }
  }
  if (coveredCount === 2) {
    return { verdict: '涵蓋 2 處，接近回本；再加一處更划算。', verdictTone: 'close' }
  }
  return { verdict: '只用到 1 處，單買門票／單程票就好。', verdictTone: 'single' }
}

export interface TicketTrial {
  rows: TicketTrialRow[]
  /** 建議買的券（主力贏家＋回本補漏），Step 3 膠囊數字用 */
  recommended: TicketTrialRow[]
  /** 沒被任何周遊券涵蓋的付費景點，單買門票 */
  singleTickets: SingleTicketItem[]
  summary: {
    recommendedCount: number
    /** 建議購買票券的預估總節省（粗估，NT$） */
    estimatedSavingsTwd: number
    ownedCount: number
  }
}

export function buildTicketTrial(input: {
  passes: ItineraryPassItem[]
  stops: TrialStop[]
  segments: TrialSegment[]
  ownedPassIds?: string[]
  /** 給了就用官方票價算單程票；沒給維持粗估級距 */
  fareContext?: FareContext
}): TicketTrial {
  const { passes, stops, segments, fareContext } = input
  const ownedIds = new Set(input.ownedPassIds || [])
  const maxTripDay = Math.max(
    1,
    ...stops.map((stop) => stop.dayNumber),
    ...segments.map((segment) => segment.dayNumber),
  )

  const enriched: EnrichedSegment[] = segments.map((segment) => {
    const classification = classifyLeg(segment)
    const fareTwd = segmentFareEstimate(segment, classification.operator, fareContext)
    return {
      ...segment,
      key: `${segment.dayNumber}:${segment.index}`,
      operator: classification.operator,
      alternativeOperators: classification.alternativeOperators,
      routeKey: classification.routeKey,
      fareEstimateTwd: fareTwd,
      fareTwd,
    }
  })

  /** 這張券在「排除已覆蓋路段」後，真正能搭的路段 */
  function eligibleSegments(
    pass: ItineraryPassItem,
    rule: PassRule,
    excludedKeys: Set<string>,
  ): EnrichedSegment[] {
    return enriched.filter((segment) => {
      if (excludedKeys.has(segment.key)) return false
      // 使用者手動標記這段用這張券，尊重標記，不再用營運商擋；
      // 但已改成步行／計程車／自駕的段，舊標記不算數。
      if (
        segment.markedPassId === pass.id &&
        !['WALK', 'TAXI', 'RENTAL_CAR'].includes(segment.operator)
      ) {
        return true
      }
      if (!segmentInPassBox(segment, rule.box)) return false
      if (segment.routeKey && rule.excludedRouteKeys.includes(segment.routeKey)) return false
      if (rule.validOperators.includes(segment.operator)) return true
      // 替代搭法只認跨城替代（JR ↔ 高速巴士）；市區段的公車替代
      // 不讓巴士券吃掉地鐵／路面電車段，補漏券才算得準。
      return segment.alternativeOperators.some(
        (operator) =>
          (operator === 'HIGHWAY_BUS' || operator.startsWith('JR')) &&
          rule.validOperators.includes(operator),
      )
    })
  }

  function draftFor(
    pass: ItineraryPassItem,
    excludedSegmentKeys: Set<string>,
    excludedStopKeys: Set<string>,
  ): RowDraft {
    const kind = classifyPass(pass)
    const rule = resolvePassRule(pass)
    const passPriceTwd = parsePassPriceTwd(pass.priceText)
    let coveredStops: TrialStop[] = []
    let coveredSegments: EnrichedSegment[] = []
    let singleBuyEstimateTwd: number | null = null
    let label: string | null = null
    let suggestedDayNumbers: number[] = []

    if (kind === 'attraction-pass' || kind === 'single-ticket') {
      const seenCoveredPlaces = new Set<string>()
      const eligibleStops = stops.filter((stop) => {
        if (excludedStopKeys.has(`${stop.dayNumber}:${stop.index}`)) return false
        if (!passCoversStop(pass, stop)) return false
        // 同一景點的換票站＋入場站只算一處，避免「涵蓋 6 處」明細列 10 項。
        const placeKey = coveredPlaceKey(stop)
        if (seenCoveredPlaces.has(placeKey)) return false
        seenCoveredPlaces.add(placeKey)
        return true
      })
      const window = bestWindow(
        eligibleStops,
        (stop) => estimateStopTicketTwd(stop) || 0,
        rule.validDays,
        maxTripDay,
      )
      coveredStops = window?.items || []
      label = suggestedLabel(window)
      if (window) suggestedDayNumbers = Array.from({ length: window.endDay - window.startDay + 1 }, (_, i) => window.startDay + i)
      const estimates = coveredStops
        .map(estimateStopTicketTwd)
        .filter((value): value is number => value !== null)
      singleBuyEstimateTwd = estimates.length
        ? estimates.reduce((sum, value) => sum + value, 0)
        : null
    } else if (isStoredValueCard(pass)) {
      coveredSegments = enriched.filter(
        (segment) =>
          !excludedSegmentKeys.has(segment.key) &&
          !['WALK', 'TAXI', 'RENTAL_CAR', 'UNKNOWN'].includes(segment.operator),
      )
    } else if (kind === 'rental-car' || kind === 'airport-transfer') {
      // 租車／接送不是天數型票券，涵蓋整趟對應移動，不套滑動視窗。
      // 機場接送只算起點或終點是機場的計程車／自駕段（與路段選票 inferSegmentPass 同一判斷），
      // 市區計程車不算，不然全程搭計程車的行程會把接送券標成必買。
      coveredSegments = eligibleSegments(pass, rule, excludedSegmentKeys).filter(
        (segment) => kind !== 'airport-transfer' || isAirportSegmentByName(segment.fromName, segment.toName),
      )
    } else {
      const eligible = eligibleSegments(pass, rule, excludedSegmentKeys)
      const window = bestWindow(eligible, (segment) => segment.fareTwd, rule.validDays, maxTripDay)
      coveredSegments = window?.items || []
      label = suggestedLabel(window)
      if (window) suggestedDayNumbers = Array.from({ length: window.endDay - window.startDay + 1 }, (_, i) => window.startDay + i)
      singleBuyEstimateTwd = window ? window.totalTwd : null
    }

    const coveredCount = coveredStops.length + coveredSegments.length
    // 單程票來回要買兩張，票價依涵蓋段數放大再比回本。
    const effectivePriceTwd =
      rule.pricePerSegment && passPriceTwd !== null && coveredSegments.length > 0
        ? passPriceTwd * coveredSegments.length
        : passPriceTwd
    const savingsTwd =
      singleBuyEstimateTwd !== null && effectivePriceTwd !== null
        ? singleBuyEstimateTwd - effectivePriceTwd
        : null
    const { verdict, verdictTone } = buildVerdict({
      pass,
      kind,
      coveredCount,
      singleBuyEstimateTwd,
      passPriceTwd: effectivePriceTwd,
      savingsTwd,
      suggestedDaysLabel: label,
      pricePerSegment: rule.pricePerSegment,
      unitPriceTwd: passPriceTwd,
    })
    return {
      pass,
      kind,
      rule,
      coveredStops,
      coveredSegments,
      singleBuyEstimateTwd,
      passPriceTwd: effectivePriceTwd,
      savingsTwd,
      suggestedDaysLabel: label,
      suggestedDayNumbers,
      verdictTone,
      verdict,
      status: 'unused',
      owned: ownedIds.has(pass.id),
    }
  }

  const emptySet = new Set<string>()

  // 1) 已購票券先算，覆蓋的路段／站點標記起來，其餘券用殘餘重算。
  const drafts = new Map<string, RowDraft>()
  const ownedSegmentKeys = new Set<string>()
  const ownedStopKeys = new Set<string>()
  for (const pass of passes) {
    if (!ownedIds.has(pass.id)) continue
    const draft = draftFor(pass, emptySet, emptySet)
    draft.status = 'owned'
    drafts.set(pass.id, draft)
    draft.coveredSegments.forEach((segment) => ownedSegmentKeys.add(segment.key))
    draft.coveredStops.forEach((stop) =>
      ownedStopKeys.add(`${stop.dayNumber}:${stop.index}`),
    )
  }
  const ownedGroups = new Set(
    Array.from(drafts.values())
      .map((draft) => draft.rule.mutualExclusionGroup)
      .filter((group): group is string => Boolean(group)),
  )

  // 2) 主力跨城：在殘餘路段上試算，互斥群組只選省最多的贏家。
  const primaryPasses = passes.filter(
    (pass) => !ownedIds.has(pass.id) && resolvePassRule(pass).category === 'PRIMARY_PASS',
  )
  const primaryDrafts = primaryPasses.map((pass) =>
    draftFor(pass, ownedSegmentKeys, ownedStopKeys),
  )
  const plannedSegmentKeys = new Set(ownedSegmentKeys)
  const groups = new Map<string, RowDraft[]>()
  for (const draft of primaryDrafts) {
    const group = draft.rule.mutualExclusionGroup || `solo:${draft.pass.id}`
    groups.set(group, [...(groups.get(group) || []), draft])
  }
  for (const [group, members] of groups) {
    if (ownedGroups.has(group)) {
      members.forEach((draft) => {
        draft.status = 'overlap'
        draft.coveredSegments = []
        draft.coveredStops = []
        draft.suggestedDaysLabel = null
      draft.suggestedDayNumbers = []
        draft.suggestedDayNumbers = []
        draft.verdict = '與已購票券重疊，無須重複購買。'
        draft.verdictTone = 'single'
      })
      continue
    }
    // 使用者已在路段上標記某張主力券，代表搭法已定，那張優先當主力，
    // 其餘同群組收為替代方案，不用試算數字推翻使用者的選擇。
    const markedCount = (draft: RowDraft) =>
      draft.coveredSegments.filter((segment) => segment.markedPassId === draft.pass.id).length
    const ranked = [...members].sort(
      (a, b) =>
        markedCount(b) - markedCount(a) ||
        (b.savingsTwd ?? -Infinity) - (a.savingsTwd ?? -Infinity) ||
        (a.passPriceTwd ?? Infinity) - (b.passPriceTwd ?? Infinity),
    )
    const winner = ranked[0]
    for (const draft of members) {
      const usable = draft.verdictTone === 'worth' || draft.verdictTone === 'close'
      if (draft === winner && usable) {
        draft.status = 'primary'
        draft.coveredSegments.forEach((segment) => plannedSegmentKeys.add(segment.key))
      } else if (usable) {
        draft.status = 'alternative'
      } else {
        draft.status = draft.coveredSegments.length + draft.coveredStops.length > 0
          ? 'not-worth'
          : 'unused'
      }
    }
  }
  primaryDrafts.forEach((draft) => drafts.set(draft.pass.id, draft))

  // 3) 補漏與必備：補漏只用「已購＋主力贏家」之外的殘餘路段試算，
  //    不跟主力重複計算同一段車資。
  for (const pass of passes) {
    if (drafts.has(pass.id)) continue
    const rule = resolvePassRule(pass)
    // 必備工具（IC 卡／租車）顯示整趟會用到的段，不扣主力覆蓋。
    const draft =
      rule.category === 'ESSENTIAL'
        ? draftFor(pass, emptySet, emptySet)
        : draftFor(pass, plannedSegmentKeys, ownedStopKeys)
    const coveredCount = draft.coveredStops.length + draft.coveredSegments.length
    if (rule.category === 'ESSENTIAL') {
      draft.status = coveredCount > 0 ? 'essential' : 'unused'
    } else if (draft.verdictTone === 'worth' || draft.verdictTone === 'close') {
      draft.status = 'supplement'
    } else if (
      ownedSegmentKeys.size > 0 &&
      draftFor(pass, emptySet, emptySet).verdictTone !== draft.verdictTone
    ) {
      // 原本回本、扣掉已購覆蓋後不再回本 → 與已購重疊。
      draft.status = 'overlap'
      draft.coveredSegments = []
      draft.coveredStops = []
      draft.suggestedDaysLabel = null
      draft.verdict = '與已購票券重疊，無須重複購買。'
      draft.verdictTone = 'single'
    } else {
      draft.status = coveredCount > 0 ? 'not-worth' : 'unused'
    }
    drafts.set(pass.id, draft)
  }

  const statusRank: Record<TicketTrialStatus, number> = {
    owned: 0,
    primary: 1,
    supplement: 2,
    essential: 3,
    alternative: 4,
    overlap: 5,
    'not-worth': 6,
    unused: 7,
  }
  const rows: TicketTrialRow[] = passes
    .map((pass) => drafts.get(pass.id)!)
    .sort(
      (a, b) =>
        statusRank[a.status] - statusRank[b.status] ||
        (b.savingsTwd ?? -Infinity) - (a.savingsTwd ?? -Infinity),
    )
    .map((draft) => ({
      pass: draft.pass,
      kind: draft.kind,
      category: draft.rule.category,
      validDays: draft.rule.validDays,
      versionLabel: draft.rule.versionLabel,
      coveredStops: draft.coveredStops,
      coveredSegments: draft.coveredSegments,
      coveredCount: draft.coveredStops.length + draft.coveredSegments.length,
      singleBuyEstimateTwd: draft.singleBuyEstimateTwd,
      passPriceTwd: draft.passPriceTwd,
      savingsTwd: draft.savingsTwd,
      suggestedDaysLabel: draft.suggestedDaysLabel,
      suggestedDayNumbers: draft.suggestedDayNumbers,
      status: draft.status,
      isRecommended:
        (draft.status === 'primary' || draft.status === 'supplement') &&
        (draft.verdictTone === 'worth' || draft.verdictTone === 'close'),
      verdict: draft.verdict,
      verdictTone: draft.verdictTone,
      coverageNote: passCoverageNote(draft.pass),
    }))

  const coveredStopKeys = new Set(
    rows.flatMap((row) =>
      row.coveredStops.map((stop) => `${stop.dayNumber}:${stop.index}`),
    ),
  )
  const singleMap = new Map<string, SingleTicketItem>()
  for (const stop of stops) {
    if (coveredStopKeys.has(`${stop.dayNumber}:${stop.index}`)) continue
    // 已購票也列進採買清單標示狀態，但不重複推銷。
    if (!stop.purchased && !isPaidAttractionStop(stop)) continue
    const key = stop.placeId || stop.name
    const existing = singleMap.get(key)
    if (existing) {
      if (!existing.dayNumbers.includes(stop.dayNumber)) {
        existing.dayNumbers.push(stop.dayNumber)
      }
      existing.purchased = existing.purchased && Boolean(stop.purchased)
    } else {
      singleMap.set(key, {
        key,
        name: stop.name,
        dayNumbers: [stop.dayNumber],
        purchased: Boolean(stop.purchased),
        estimateTwd: estimateStopTicketTwd(stop),
      })
    }
  }

  const recommended = rows.filter((row) => row.isRecommended)
  return {
    rows,
    recommended,
    singleTickets: Array.from(singleMap.values()),
    summary: {
      recommendedCount: recommended.length,
      estimatedSavingsTwd: recommended.reduce(
        (sum, row) => sum + Math.max(0, row.savingsTwd || 0),
        0,
      ),
      ownedCount: rows.filter((row) => row.status === 'owned').length,
    },
  }
}

export { shortPassName }
