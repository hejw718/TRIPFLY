// 規劃器每天的交通費粗估（每人、台幣）。
// 搭車段：只算市區地鐵／公車單程票（成人、交通卡價），用路程公里數套官方票價級距；
// 跨城、機場、超出級距、不在有票價資料的市區範圍內 → 算「沒有價格資料」，不亂填。
// 計程車段沿用 utils/taxiFare.ts 的起跳＋里程粗估，再用目的地預設匯率換台幣。
// 走路不算段；自駕（油錢、停車）不算。
// 票價都查過官方頁面（2026-12-24 查），漲價時改這裡：
import type { CityId } from '~/types/travel'
import type { PlannerTransportCost } from '~/utils/dayBudget'
import { getDestinationCurrency } from '~/utils/destination'
import { estimateTaxiFare } from '~/utils/taxiFare'

interface Box { latMin: number; latMax: number; lngMin: number; lngMax: number }

interface FareSystem {
  /** 段的城市名（Place.cityName）要符合 */
  city: RegExp
  /** 有些地區（京阪神、北海道…）只有部分市區有票價資料，兩端都要在範圍內 */
  box?: Box
  currency: string
  /** [最多幾公里, 票價]，照公里由小到大；超過最後一級就不算 */
  bands: Array<[number, number]>
}

/** 首爾地鐵（首都圈）：交通卡 10 km 內 ₩1,550，10–50 km 每 5 km +100（2025-06-28 起）
 *  http://www.seoulmetro.co.kr/kr/page.do?menuIdx=354 */
const SEOUL_BANDS: Array<[number, number]> = [[10, 1550], ...Array.from({ length: 8 }, (_, i): [number, number] => [15 + i * 5, 1650 + i * 100])]

const SYSTEMS: FareSystem[] = [
  { city: /首爾/, currency: 'KRW', bands: SEOUL_BANDS },
  // 釜山地鐵：交通卡 1 區（10 km 內）₩1,600、2 區 ₩1,800
  // https://work.humetro.busan.kr/homepage/default/page/subLocation.do?menu_no=1001010501
  { city: /釜山/, currency: 'KRW', bands: [[10, 1600], [30, 1800]] },
  // 濟州市區／幹線公車：刷卡均一 ₩1,150（官網查不到，依 2026-05 首爾新聞報導）
  // https://m.seoul.co.kr/news/2026/04/30/20260430500235
  { city: /濟州/, currency: 'KRW', bands: [[30, 1150]] },
  // 東京 Metro：IC 1–6 km ¥178、7–11 ¥209、12–19 ¥252、20–27 ¥293、28–40 ¥324
  // https://www.tokyometro.jp/lang_en/ticket/types/regular/index.html（官網擋自動讀取，數字取自該頁搜尋摘要）
  // 範圍限 23 區：橫濱、鎌倉、江之島、河口湖 cityName 也是「東京」，不能套 Metro 票價
  { city: /東京/, box: { latMin: 35.53, latMax: 35.83, lngMin: 139.56, lngMax: 139.93 }, currency: 'JPY', bands: [[6, 178], [11, 209], [19, 252], [27, 293], [40, 324]] },
  // 大阪 Metro：3 km ¥190、7 ¥240、13 ¥290、19 ¥340、以上 ¥390（大阪市區範圍）
  // https://subway.osakametro.co.jp/guide/fare/fare/price.php
  { city: /京阪神|大阪/, box: { latMin: 34.57, latMax: 34.76, lngMin: 135.4, lngMax: 135.6 }, currency: 'JPY', bands: [[3, 190], [7, 240], [13, 290], [19, 340], [30, 390]] },
  // 京都市巴士：均一區 ¥230（京都市區範圍）https://www.city.kyoto.lg.jp/kotsu/page/0000240682.html
  { city: /京阪神|京都/, box: { latMin: 34.93, latMax: 35.08, lngMin: 135.67, lngMax: 135.82 }, currency: 'JPY', bands: [[15, 230]] },
  // 札幌市營地下鐵：3 km ¥210、7 ¥250、11 ¥290、15 ¥330、19 ¥360、21 ¥380（札幌市區範圍）
  // https://www.city.sapporo.jp/st/josyaken/ryokin/ryoukin.html
  { city: /北海道|札幌/, box: { latMin: 42.98, latMax: 43.12, lngMin: 141.25, lngMax: 141.45 }, currency: 'JPY', bands: [[3, 210], [7, 250], [11, 290], [15, 330], [19, 360], [21, 380]] },
  // 沖繩單軌 Yui Rail：3 km ¥250、6 ¥290、9 ¥320、13 ¥360、17 ¥390（2025-02-01 起，那霸沿線範圍）
  // https://www.yui-rail.co.jp/ticketinfo-ticket/ticketinfo/ticket/
  { city: /沖繩/, box: { latMin: 26.19, latMax: 26.26, lngMin: 127.64, lngMax: 127.74 }, currency: 'JPY', bands: [[3, 250], [6, 290], [9, 320], [13, 360], [17, 390]] },
  // 松山市內電車：刷卡均一 ¥230（2026-04-01 起，松山市區範圍）https://www.iyotetsu.co.jp/sp/topics/26/0401.html
  { city: /四國|松山/, box: { latMin: 33.8, latMax: 33.88, lngMin: 132.7, lngMax: 132.82 }, currency: 'JPY', bands: [[10, 230]] },
]

const TAXI_CURRENCY: Record<string, string> = { '₩': 'KRW', '¥': 'JPY', 'NT$': 'TWD', '฿': 'THB', '₫': 'VND', 'S$': 'SGD', 'HK$': 'HKD' }

export interface TransportLeg {
  modeLabel: string
  distanceKm?: number
  fromName: string
  toName: string
  fromCity?: string
  toCity?: string
  fromLat?: number
  fromLng?: number
  toLat?: number
  toLng?: number
}

export interface FareContext {
  cityId: CityId
  customDestination?: string | null
  /** 計程車費率用的地名（城市名＋自訂目的地） */
  placeHint: string
}

type LegKind = 'walk' | 'car' | 'taxi' | 'transit' | 'unknown'

function legKind(modeLabel: string): LegKind {
  if (modeLabel.startsWith('步行')) return 'walk'
  // 還沒定位、座標或距離異常、機場交通：不知道怎麼搭，算沒有價格資料
  if (/尚未定位|待確認|機場交通/.test(modeLabel)) return 'unknown'
  if (modeLabel.includes('自駕')) return 'car'
  if (modeLabel.includes('計程車')) return 'taxi'
  return 'transit'
}

const inBox = (box: Box, lat?: number, lng?: number) =>
  typeof lat === 'number' && typeof lng === 'number' && lat >= box.latMin && lat <= box.latMax && lng >= box.lngMin && lng <= box.lngMax

/** 搭車段的當地票價；查不到回 null */
export function transitFareLocal(leg: TransportLeg): { currency: string; amount: number } | null {
  if (/機場|airport/i.test(`${leg.fromName} ${leg.toName}`)) return null
  // 兩端城市都要屬於同一個票價系統；暫定住宿那類沒寫城市的站看另一端（跨城自然對不上）
  const cities = [leg.fromCity, leg.toCity].filter((c): c is string => Boolean(c?.trim()))
  if (cities.length === 0) return null
  // 沒有距離就不是「最低票價」，是「不知道」
  if (typeof leg.distanceKm !== 'number' || !(leg.distanceKm > 0)) return null
  const km = leg.distanceKm
  const sys = SYSTEMS.find(
    (s) =>
      cities.every((c) => s.city.test(c)) &&
      (!s.box || (inBox(s.box, leg.fromLat, leg.fromLng) && inBox(s.box, leg.toLat, leg.toLng))),
  )
  const band = sys?.bands.find(([maxKm]) => km <= maxKm)
  return sys && band ? { currency: sys.currency, amount: band[1] } : null
}

/** 一天的交通費：搭車、計程車有估價的段加總成台幣（取整到 10 元在 plannerDayCost 做） */
export function dayTransportCost(legs: TransportLeg[], ctx: FareContext): PlannerTransportCost {
  const currency = getDestinationCurrency(ctx.cityId, ctx.customDestination)
  const toTwd = (code: string, amount: number) => (currency && currency.code === code ? amount * currency.rateToTwd : null)
  let amountTwd = 0
  let legCount = 0
  let unpricedCount = 0
  for (const leg of legs) {
    const kind = legKind(leg.modeLabel)
    if (kind === 'walk' || kind === 'car') continue
    let twd: number | null = null
    if (kind === 'taxi') {
      const km = typeof leg.distanceKm === 'number' && leg.distanceKm > 0 ? leg.distanceKm : null
      const fare = km === null ? null : estimateTaxiFare(km, ctx.placeHint)
      twd = fare ? toTwd(TAXI_CURRENCY[fare.symbol] || '', fare.amount) : null
    } else if (kind === 'transit') {
      const fare = transitFareLocal(leg)
      twd = fare ? toTwd(fare.currency, fare.amount) : null
    }
    if (twd === null) unpricedCount++
    else {
      amountTwd += twd
      legCount++
    }
  }
  return { amountTwd: Math.round(amountTwd), legCount, unpricedCount }
}
