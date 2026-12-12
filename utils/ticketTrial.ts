import type { ItineraryPassItem } from '~/types/travel'
import {
  classifyPass,
  isPaidAttractionStop,
  passCoversStop,
  passCoverageNote,
  shortPassName,
} from '~/utils/ticketBinding'
import { inferSegmentPass } from '~/utils/segmentPassLabel'

// 票券試算（主流程先排再算）：行程排好後，依實際站點／路段精準綁定，
// 算出每張券涵蓋幾站／幾段、單買粗估與回本判斷。Step 3 抽屜與
// Step 4 採買清單共用同一份結果，上下不會互相矛盾。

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
}

export interface TicketTrialRow {
  pass: ItineraryPassItem
  kind: ReturnType<typeof classifyPass>
  coveredStops: TrialStop[]
  coveredSegments: TrialSegment[]
  coveredCount: number
  /** 單買粗估（NT$）；估不出來時 null，不硬編數字 */
  singleBuyEstimateTwd: number | null
  passPriceTwd: number | null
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

function stopTicketEstimate(stop: TrialStop): number | null {
  if (TICKET_ESTIMATE_TWD[stop.placeId]) return TICKET_ESTIMATE_TWD[stop.placeId]
  // 未知站點用站點預估花費的一半粗估門票，避免把餐飲購物全算進去。
  if (stop.estimatedCostTwd && stop.estimatedCostTwd > 0) {
    return Math.round(stop.estimatedCostTwd / 2)
  }
  return null
}

// 交通單程粗估：市區一段約 NT$60，長距離／機場段依距離放大。
// 只是回本判斷的量級參考，文案一律標「粗估」。
function segmentFareEstimate(segment: TrialSegment): number {
  const km = segment.distanceKm || 0
  if (/機場|airport/i.test(`${segment.fromName} ${segment.toName}`)) {
    return km > 40 ? 450 : 260
  }
  if (km > 60) return 650
  if (km > 30) return 320
  if (km > 15) return 120
  return 60
}

function isStoredValueCard(pass: ItineraryPassItem): boolean {
  return /wowpass|t-money|儲值卡/i.test(pass.name)
}

function buildVerdict(
  pass: ItineraryPassItem,
  kind: TicketTrialRow['kind'],
  coveredCount: number,
  singleBuyEstimateTwd: number | null,
  passPriceTwd: number | null,
): Pick<TicketTrialRow, 'verdict' | 'verdictTone'> {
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
  if (singleBuyEstimateTwd !== null && passPriceTwd !== null) {
    if (singleBuyEstimateTwd >= passPriceTwd) {
      return {
        verdict: `單買粗估約 NT$${singleBuyEstimateTwd.toLocaleString()}，買這張約 NT$${passPriceTwd.toLocaleString()} 起，通常回本。`,
        verdictTone: 'worth',
      }
    }
    if (singleBuyEstimateTwd >= passPriceTwd * 0.7) {
      return {
        verdict: `單買粗估約 NT$${singleBuyEstimateTwd.toLocaleString()}，接近這張約 NT$${passPriceTwd.toLocaleString()} 起；再多用一站／一段就回本。`,
        verdictTone: 'close',
      }
    }
    return {
      verdict: `單買粗估約 NT$${singleBuyEstimateTwd.toLocaleString()}，比這張約 NT$${passPriceTwd.toLocaleString()} 起便宜，單買就好。`,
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
  /** 建議買的券（回本或接近回本且有涵蓋），依涵蓋數排序 */
  recommended: TicketTrialRow[]
  /** 沒被任何周遊券涵蓋的付費景點，單買門票 */
  singleTickets: SingleTicketItem[]
}

export function buildTicketTrial(input: {
  passes: ItineraryPassItem[]
  stops: TrialStop[]
  segments: TrialSegment[]
}): TicketTrial {
  const { passes, stops, segments } = input

  const rows: TicketTrialRow[] = passes.map((pass) => {
    const kind = classifyPass(pass)
    const coveredStops =
      kind === 'attraction-pass' || kind === 'single-ticket'
        ? stops.filter((stop) => passCoversStop(pass, stop))
        : []
    const coveredSegments =
      kind === 'attraction-pass' || kind === 'single-ticket'
        ? []
        : segments.filter(
            (segment) =>
              segment.markedPassId === pass.id ||
              inferSegmentPass([pass], segment)?.id === pass.id,
          )
    const coveredCount = coveredStops.length + coveredSegments.length

    let singleBuyEstimateTwd: number | null = null
    if (coveredStops.length > 0) {
      const estimates = coveredStops
        .map(stopTicketEstimate)
        .filter((value): value is number => value !== null)
      singleBuyEstimateTwd = estimates.length
        ? estimates.reduce((sum, value) => sum + value, 0)
        : null
    } else if (coveredSegments.length > 0 && kind === 'transport-pass' && !isStoredValueCard(pass)) {
      singleBuyEstimateTwd = coveredSegments.reduce(
        (sum, segment) => sum + segmentFareEstimate(segment),
        0,
      )
    }

    const passPriceTwd = parsePassPriceTwd(pass.priceText)
    const { verdict, verdictTone } = buildVerdict(
      pass,
      kind,
      coveredCount,
      singleBuyEstimateTwd,
      passPriceTwd,
    )
    return {
      pass,
      kind,
      coveredStops,
      coveredSegments,
      coveredCount,
      singleBuyEstimateTwd,
      passPriceTwd,
      verdict,
      verdictTone,
      coverageNote: passCoverageNote(pass),
    }
  })

  const toneRank = { worth: 0, close: 1, single: 2, none: 3 } as const
  rows.sort(
    (a, b) =>
      toneRank[a.verdictTone] - toneRank[b.verdictTone] ||
      b.coveredCount - a.coveredCount,
  )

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
        estimateTwd: stopTicketEstimate(stop),
      })
    }
  }

  return {
    rows,
    recommended: rows.filter(
      (row) => row.coveredCount > 0 && row.verdictTone !== 'single' && row.verdictTone !== 'none',
    ),
    singleTickets: Array.from(singleMap.values()),
  }
}

export { shortPassName }
