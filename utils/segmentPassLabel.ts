import type { ItineraryPassItem } from '~/types/travel'
import { classifyPass, shortPassName } from '~/utils/ticketBinding'

export type SegmentTicketMode = 'walk' | 'transit' | 'car'

// 每段交通用什麼票：交通周遊券寫「適用：X」，租車段只寫「自駕」，
// 大眾運輸沒標套票就是單程票；步行與計程車不硬套票券。
export function segmentTicketLabel(
  mode: SegmentTicketMode,
  pass?: ItineraryPassItem | null,
  modeLabel = '',
): string | null {
  if (pass) {
    const kind = classifyPass(pass)
    if (kind === 'rental-car') {
      return mode === 'car' && !/計程車|taxi/i.test(modeLabel) ? '自駕' : null
    }
    if (kind === 'airport-transfer') {
      return mode === 'car' ? `適用：${shortPassName(pass)}` : null
    }
    if (kind !== 'transport-pass') return null
    return mode === 'transit' ? `適用：${shortPassName(pass)}` : null
  }
  return mode === 'transit' ? '單程票' : null
}

// 公開編輯行程沒有逐段標記時，只把票綁到真正適用的路段：
// 機場票只用機場段、市區卡不用機場段、JR 只用鐵道／長距離、
// 租車只用自駕段、景點周遊券與單點門票不綁交通段。
export function inferSegmentPass(
  passes: ItineraryPassItem[],
  segment: { modeLabel: string; fromName: string; toName: string; distanceKm?: number | null },
): ItineraryPassItem | undefined {
  const modeLabel = segment.modeLabel || ''
  const hasTransitKeyword = /地鐵|公車|巴士|線|JR|電車|特急|纜車|單軌/.test(modeLabel)
  const isWalk = /步行/.test(modeLabel) && !hasTransitKeyword
  const isTaxi = /計程車|taxi/i.test(modeLabel) && !hasTransitKeyword
  const isSelfDrive = /自駕|開車/.test(modeLabel) && !hasTransitKeyword
  const isAirportSegment = /機場|airport/i.test(`${segment.fromName} ${segment.toName}`)
  if (isWalk) return undefined

  const scored: Array<{ pass: ItineraryPassItem; priority: number }> = []
  for (const pass of passes) {
    const kind = classifyPass(pass)
    if (kind === 'attraction-pass' || kind === 'single-ticket') continue
    if (kind === 'rental-car') {
      if (isSelfDrive) scored.push({ pass, priority: 0 })
      continue
    }
    if (kind === 'airport-transfer') {
      if ((isSelfDrive || isTaxi) && isAirportSegment) {
        scored.push({ pass, priority: 0 })
      }
      continue
    }
    if (isTaxi || isSelfDrive) continue

    const text = `${pass.id} ${pass.name} ${pass.tag || ''}`
    const isAirportPass = /arex|rapi:t|skyliner|機場.*(票|列車)/i.test(text)
    const isCityPass =
      /climate|氣候同行卡|wowpass|t-money|subway|地鐵.*券|交通卡/i.test(text)
    const isJrPass = /\bjr\b|-jr|鐵路周遊券|rail/i.test(text)
    const isKeihanPass = /京阪/.test(text)
    const isMonorailPass = /單軌|yui rail|monorail/i.test(text)

    if (isAirportPass && isCityPass) {
      // Skyliner＋地鐵券這類組合票：機場段與市區段都精準綁定。
      scored.push({ pass, priority: isAirportSegment ? 0 : 2 })
    } else if (isAirportPass) {
      if (isAirportSegment) scored.push({ pass, priority: 0 })
    } else if (isKeihanPass) {
      if (
        /京阪/.test(modeLabel) ||
        /伏見稻荷|清水五條|祇園四條|出町柳/.test(`${segment.fromName} ${segment.toName}`)
      ) {
        scored.push({ pass, priority: 1 })
      }
    } else if (isJrPass) {
      if (
        /JR|特急|鐵路/.test(modeLabel) ||
        (!isAirportSegment && (segment.distanceKm || 0) >= 10)
      ) {
        scored.push({ pass, priority: 1 })
      }
    } else if (isMonorailPass) {
      if (
        /單軌|yui rail|monorail/i.test(modeLabel) ||
        (/那霸機場|國際通|縣廳前|牧志|美榮橋|旭橋/.test(
          `${segment.fromName} ${segment.toName}`,
        ) &&
          (segment.distanceKm || 0) <= 15)
      ) {
        scored.push({ pass, priority: 1 })
      }
    } else if (isCityPass || /周遊券|觀光.*券/i.test(text)) {
      if (!isAirportSegment) scored.push({ pass, priority: 2 })
    }
  }
  return scored.sort((a, b) => a.priority - b.priority)[0]?.pass
}
