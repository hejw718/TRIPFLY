import { CITY_PASSES } from '~/data/cityPasses'
import { getPlaceById } from '~/data/places'
import type { ItineraryPassItem } from '~/types/travel'
import {
  buildTicketTrial,
  estimateStopTicketTwd,
  type TrialStop,
} from '~/utils/ticketTrial'

// 釜山攻略頁「Pass 划不划算」試算：勾想去的景點＋選節奏，
// 用行程票券試算同一顆引擎（buildTicketTrial）算單買總價 vs 三種券。
// 官方價（2026-12 查證 visitbusanpass.com）：24H ₩55,000／48H ₩85,000／
// BIG5 ₩65,000（A 組挑 2＋B 組挑 3，首次使用後 180 天有效）。
// 統一以參考匯率 1 NT$ ≈ 43 韓元估算並取整至十位數：
// 24H 約 NT$1,280、BIG5 約 NT$1,510、48H 約 NT$1,980。

export const BUSAN_PASS_KRW_PER_TWD = 43
export const BIG5_LIMIT_A = 2
export const BIG5_LIMIT_B = 3

export type BusanPassPace = '24h' | '48h' | 'slow'

export interface BusanPassVariant {
  id: 'big5' | '24h' | '48h'
  label: string
  priceTwd: number
  priceKrw: number
  validDays: number
  /** 哪種節奏能用這張：24h 節奏三張都行，48h 節奏排除 24H，不趕只剩 BIG5 */
  paces: BusanPassPace[]
  note: string
}

export const BUSAN_PASS_VARIANTS: BusanPassVariant[] = [
  { id: '24h', label: '24H', priceTwd: 1280, priceKrw: 55000, validDays: 1, paces: ['24h'], note: '24 小時內玩完' },
  { id: '48h', label: '48H', priceTwd: 1980, priceKrw: 85000, validDays: 2, paces: ['24h', '48h'], note: '48 小時內玩完' },
  { id: 'big5', label: 'BIG5', priceTwd: 1510, priceKrw: 65000, validDays: 180, paces: ['24h', '48h', 'slow'], note: 'A 組挑 2＋B 組挑 3，180 天內慢慢用' },
]

// BIG5 的 A 組（紫色，大票價）在站內池子裡的站；其餘涵蓋站是 B 組（藍色）。
// 2026-12 官方清單：A 組含 X the SKY、CLUB D OASIS、樂天世界、Skyline Luge、
// Spa Land（新世界百貨 Centum City 汗蒸幕）等。
const BIG5_GROUP_A = new Set([
  'busan-x-the-sky',
  'busan-club-d-oasis',
  'busan-lotte-world',
  'busan-skyline-luge',
  'busan-shinsegae',
])

/** 試算可勾的站：Pass 涵蓋清單扣掉天空膠囊列車（Pass 只含地面海岸列車） */
export function busanPassCalcPlaces() {
  const pass = CITY_PASSES.busan.find((item) => item.id === 'pass-busan-vbp')
  return (pass?.coveredPlaceIds || [])
    .filter((id) => id !== 'busan-blueline-mipo')
    .map((id) => getPlaceById(id))
    .filter((place): place is NonNullable<typeof place> => Boolean(place))
    .map((place) => ({
      id: place.id,
      name: place.name,
      group: BIG5_GROUP_A.has(place.id) ? ('A' as const) : ('B' as const),
      estimateTwd: estimateStopTicketTwd(toTrialStop(place.id, 0)) || 0,
    }))
}

function toTrialStop(placeId: string, index: number): TrialStop {
  const place = getPlaceById(placeId)
  return {
    dayNumber: 1,
    index,
    placeId,
    name: place?.name || placeId,
    category: place?.category,
    tags: place?.tags,
    estimatedCostTwd: place?.estimatedCostTwd,
  }
}

export interface BusanPassCalcRow {
  variant: BusanPassVariant
  /** 買這張＋沒涵蓋到的單買，總共花多少 */
  totalTwd: number
  /** 比全單買省多少（負值＝多花） */
  savingsTwd: number
  coveredCount: number
  /** BIG5 實際用掉的站（A2＋B3 子集）；24H/48H 是全部勾選站 */
  coveredNames: string[]
  /** 超出額度須另行單買的站數（僅 BIG5 可能 > 0） */
  extraCount: number
  /** 超出額度須另行單買的估算金額 */
  extraCostTwd: number
  /** A 組超過 2 站的數量（僅 BIG5） */
  excessA: number
  /** B 組超過 3 站的數量（僅 BIG5） */
  excessB: number
}

export interface BusanPassCalcResult {
  singleTotalTwd: number
  rows: BusanPassCalcRow[]
  /** 最划算的那張；全單買最便宜時 null（誠實說不用買） */
  best: BusanPassCalcRow | null
}

export function calcBusanPass(
  selectedIds: string[],
  pace: BusanPassPace,
): BusanPassCalcResult {
  const places = busanPassCalcPlaces().filter((place) => selectedIds.includes(place.id))
  const singleTotalTwd = places.reduce((sum, place) => sum + place.estimateTwd, 0)
  const basePass = CITY_PASSES.busan.find((item) => item.id === 'pass-busan-vbp')
  const countA = places.filter((p) => p.group === 'A').length
  const countB = places.filter((p) => p.group === 'B').length

  const rows: BusanPassCalcRow[] = BUSAN_PASS_VARIANTS.filter((variant) =>
    variant.paces.includes(pace),
  ).map((variant) => {
    // BIG5 只能用 A2＋B3：先挑估值最高的合法子集，其餘單買。
    const isBig5 = variant.id === 'big5'
    const covered = isBig5
      ? [
          ...places.filter((p) => p.group === 'A').sort((a, b) => b.estimateTwd - a.estimateTwd).slice(0, BIG5_LIMIT_A),
          ...places.filter((p) => p.group === 'B').sort((a, b) => b.estimateTwd - a.estimateTwd).slice(0, BIG5_LIMIT_B),
        ]
      : places
    const pass: ItineraryPassItem = {
      ...(basePass as ItineraryPassItem),
      id: `pass-busan-vbp-${variant.id}`,
      name: `Visit Busan Pass ${variant.label}`,
      priceText: `NT$ ${variant.priceTwd.toLocaleString()} 起`,
      validDays: variant.validDays,
      coveredPlaceIds: covered.map((place) => place.id),
    }
    const trial = buildTicketTrial({
      passes: [pass],
      stops: covered.map((place, index) => toTrialStop(place.id, index)),
      segments: [],
    })
    const row = trial.rows[0]
    const coveredValue = row?.singleBuyEstimateTwd || 0
    const extraCostTwd = Math.max(0, singleTotalTwd - coveredValue)
    const totalTwd = variant.priceTwd + extraCostTwd
    return {
      variant,
      totalTwd,
      savingsTwd: singleTotalTwd - totalTwd,
      coveredCount: covered.length,
      coveredNames: covered.map((place) => place.name),
      extraCount: Math.max(0, places.length - covered.length),
      extraCostTwd,
      excessA: isBig5 ? Math.max(0, countA - BIG5_LIMIT_A) : 0,
      excessB: isBig5 ? Math.max(0, countB - BIG5_LIMIT_B) : 0,
    }
  }).sort((a, b) => a.totalTwd - b.totalTwd)

  const best = rows.length && rows[0].savingsTwd > 0 ? rows[0] : null
  return { singleTotalTwd, rows, best }
}
