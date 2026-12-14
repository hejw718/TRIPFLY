// 計程車車費粗估（起跳＋里程，當地幣別）。各國費率不同、會漲價，
// 一律標「約」，只給預算概念，不是報價。海外不套新台幣；
// 認不出目的地國家就不顯示金額，避免幣別標錯。
interface TaxiRate {
  match: RegExp
  symbol: string
  base: number
  perKm: number
  roundTo: number
  min: number
}

const RATES: TaxiRate[] = [
  // 韓國：首爾／釜山中型計程車起跳約 ₩4,800，里程約 ₩700–800/km 粗估
  { match: /韓國|首爾|釜山|濟州|仁川|大邱|光州|大田|蔚山|慶州|全州|江陵|水原/, symbol: '₩', base: 4800, perKm: 750, roundTo: 100, min: 4800 },
  // 日本：東京起跳約 ¥500，里程約 ¥350–400/km 粗估
  { match: /日本|東京|大阪|京都|沖繩|九州|北海道|福岡|名古屋|神戶|奈良|廣島|仙台|四國|高松|松山|札幌|橫濱|鎌倉|箱根|金澤|長崎|熊本|鹿兒島|那霸/, symbol: '¥', base: 500, perKm: 380, roundTo: 10, min: 500 },
  { match: /台灣|臺灣|台北|台中|台南|高雄|桃園|新竹|嘉義|基隆|宜蘭|花蓮|台東|屏東|南投|彰化|雲林|苗栗|澎湖|金門|馬祖/, symbol: 'NT$', base: 85, perKm: 25, roundTo: 10, min: 85 },
  // 泰國曼谷起跳 ฿35，里程約 ฿8/km 粗估
  { match: /泰國|曼谷|清邁|普吉|芭達雅|華欣|甲米|蘇美/, symbol: '฿', base: 35, perKm: 8, roundTo: 5, min: 35 },
  // 越南起跳約 ₫15,000，里程約 ₫14,000/km 粗估
  { match: /越南|峴港|胡志明|河內|富國|芽莊|大叻|會安|下龍/, symbol: '₫', base: 15000, perKm: 14000, roundTo: 1000, min: 15000 },
  // 新加坡起跳約 S$4.4，里程約 S$0.9/km 粗估
  { match: /新加坡|Singapore/i, symbol: 'S$', base: 4.4, perKm: 0.9, roundTo: 0.5, min: 4.4 },
  // 香港起跳約 HK$29，里程約 HK$10/km 粗估
  { match: /香港|Hong Kong/i, symbol: 'HK$', base: 29, perKm: 10, roundTo: 1, min: 29 },
]

export function estimateTaxiFare(
  distanceKm: number,
  placeHint = ''
): { symbol: string; amount: number } | null {
  const rate = RATES.find((r) => r.match.test(placeHint))
  if (!rate) return null
  const fare = rate.base + Math.max(0, distanceKm) * rate.perKm
  const rounded = Math.round(fare / rate.roundTo) * rate.roundTo
  return { symbol: rate.symbol, amount: Math.max(rate.min, rounded) }
}

export function taxiFareText(distanceKm: number, placeHint = ''): string | undefined {
  const fare = estimateTaxiFare(distanceKm, placeHint)
  if (!fare) return undefined
  const amount = Number.isInteger(fare.amount)
    ? fare.amount.toLocaleString()
    : fare.amount.toFixed(1)
  return `車費約 ${fare.symbol}${amount}`
}
