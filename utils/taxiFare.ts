// 計程車車費粗估（起跳＋里程，換算台幣約數）。各國費率不同、會漲價，
// 一律標「約」，只給預算概念，不是報價。
const RATES: Array<{ match: RegExp; baseTwd: number; perKmTwd: number }> = [
  { match: /日本|東京|大阪|京都|沖繩|九州|北海道|福岡|名古屋|神戶|奈良|廣島|仙台|四國|高松|松山/, baseTwd: 110, perKmTwd: 75 },
  { match: /韓國|首爾|釜山|濟州|仁川|大邱/, baseTwd: 115, perKmTwd: 24 },
  { match: /台灣|臺灣|台北|台中|台南|高雄/, baseTwd: 85, perKmTwd: 25 },
  { match: /泰國|曼谷|清邁|普吉/, baseTwd: 40, perKmTwd: 10 },
  { match: /越南|峴港|胡志明|河內/, baseTwd: 35, perKmTwd: 15 },
]

export function estimateTaxiFareTwd(distanceKm: number, placeHint = ''): number {
  const rate = RATES.find((r) => r.match.test(placeHint)) || { baseTwd: 100, perKmTwd: 40 }
  const fare = rate.baseTwd + Math.max(0, distanceKm) * rate.perKmTwd
  return Math.max(50, Math.round(fare / 10) * 10)
}

export function taxiFareText(distanceKm: number, placeHint = ''): string {
  return `車費約 NT$ ${estimateTaxiFareTwd(distanceKm, placeHint).toLocaleString()}`
}
