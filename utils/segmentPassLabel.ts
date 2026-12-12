import type { ItineraryPassItem } from '~/types/travel'

export type SegmentTicketMode = 'walk' | 'transit' | 'car'

// 票券短名：交通段小標籤只放得下短名（用氣候同行卡／用JR PASS），
// 全名留給套票卡與購票連結。
export function shortPassName(pass: Pick<ItineraryPassItem, 'id' | 'name'>): string {
  const text = `${pass.id} ${pass.name}`
  if (/climate|氣候同行卡/i.test(text)) return '氣候同行卡'
  if (/wowpass/i.test(text)) return 'WOWPASS'
  if (/t-money/i.test(text)) return 'T-money'
  if (/\bjr\b|-jr|鐵路周遊券|rail/i.test(text)) return 'JR PASS'
  if (/arex/i.test(text)) return 'AREX'
  if (/rapi:t/i.test(text)) return 'Rapi:t'
  if (/skyliner/i.test(text)) return 'Skyliner'
  if (/subway/i.test(text)) return 'Tokyo Subway'
  if (/京阪/.test(text)) return '京阪電車券'
  if (/單軌|yui rail|monorail/i.test(text)) return '單軌電車券'
  if (/visit busan/i.test(text)) return 'Visit Busan Pass'
  if (/discover seoul/i.test(text)) return 'Discover Seoul Pass'
  if (/接送|transfer/i.test(text)) return '專車接送'
  if (/租車|carhire|-car\b/i.test(text)) return '租車'
  return pass.name.split(/[（(/]/)[0].trim() || pass.name
}

// 每段交通用什麼票：有標記套票寫「用X」，大眾運輸沒標套票就是單程票；
// 步行不用票不標，計程車／自駕只有標了租車／接送才標。
export function segmentTicketLabel(
  mode: SegmentTicketMode,
  pass?: Pick<ItineraryPassItem, 'id' | 'name'> | null
): string | null {
  if (pass) {
    if (mode === 'transit') return `用${shortPassName(pass)}`
    if (mode === 'car' && /租車|接送|carhire|transfer|-car\b/i.test(`${pass.id} ${pass.name}`)) {
      return `用${shortPassName(pass)}`
    }
    return null
  }
  return mode === 'transit' ? '單程票' : null
}

// 公開編輯行程沒有逐段標記，依當天適用套票推這段用哪張：
// 機場票只用機場段、市區交通卡不用機場段、JR PASS 只用鐵道／長距離段、
// 景點通行證不是交通票不推。推不到就回 undefined（顯示單程票）。
export function inferSegmentPass(
  passes: ItineraryPassItem[],
  segment: { modeLabel: string; fromName: string; toName: string; distanceKm?: number | null }
): ItineraryPassItem | undefined {
  const modeLabel = segment.modeLabel || ''
  const isWalkOrTaxi =
    (/步行/.test(modeLabel) && !/地鐵|公車|巴士|線|JR|電車/.test(modeLabel)) ||
    (/計程車|自駕/.test(modeLabel) && !/地鐵|公車|巴士|線|JR|電車/.test(modeLabel))
  if (isWalkOrTaxi) return undefined
  const isAirportSegment = /機場|airport/i.test(`${segment.fromName} ${segment.toName}`)

  const scored: Array<{ pass: ItineraryPassItem; priority: number }> = []
  for (const pass of passes) {
    const text = `${pass.id} ${pass.name} ${pass.tag || ''}`
    if (/visit busan|discover seoul|門票|快速通關/i.test(text)) continue
    const isAirportPass = /arex|rapi:t|skyliner|機場.*(票|列車|接送)|接送/i.test(text)
    const isJrPass = /\bjr\b|-jr|鐵路周遊券|rail/i.test(text)
    const isCityTransitPass =
      /climate|氣候同行卡|wowpass|t-money|subway|京阪|單軌|monorail|交通卡|周遊券|觀光.*券/i.test(text)
    if (isAirportPass) {
      if (isAirportSegment) scored.push({ pass, priority: 0 })
    } else if (isJrPass) {
      if (/JR|特急|鐵路|電車/.test(modeLabel) || (segment.distanceKm || 0) >= 20) {
        scored.push({ pass, priority: 1 })
      }
    } else if (isCityTransitPass && !isAirportSegment) {
      scored.push({ pass, priority: 2 })
    }
  }
  return scored.sort((a, b) => a.priority - b.priority)[0]?.pass
}
