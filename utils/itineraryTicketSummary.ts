import { directTicketLinksFor, type DirectTicketLink } from '~/config/affiliates'
import { matchStopAffiliateHint } from '~/utils/stopAffiliateHints'
import { passCoversStop } from '~/utils/ticketBinding'
import type { ItineraryDay, ItineraryPassItem, Place } from '~/types/travel'

export interface StopTicketSummaryItem {
  key: string
  label: string
  stopName: string
  dayNumbers: number[]
  searchKeyword: string
  links: DirectTicketLink[]
}

// 只收真的要買票入場／搭乘的景點票。韓服、療程、購物、跟團與機場車票
// 即使站卡有導購小字，也不是這裡的「景點票券」，不要混進彙整。
const TICKET_RULE_IDS = new Set([
  'theme-park',
  'aquarium',
  'tower',
  'museum',
  'sky-capsule',
  'beach-train',
  'cable-car',
])

/**
 * 公開頁「行前票券與網卡」的單點景點票彙整。
 *
 * 快照的 recommendedPasses 只存周遊券／交通券；膠囊列車、纜車、水族館
 * 這類單點票以前只出現在站卡小字，彙整區因此只剩 eSIM。改由公開頁
 * 依實際站點即時推導（與站卡同一套 matchStopAffiliateHint 規則），
 * 已公開的雲端快照不用重新發布也會補上。
 *
 * 已被彙整裡的周遊券／單點票涵蓋的站不重複列；沒有已確認直達商品頁
 * 的不列，不用搜尋頁充數。
 */
export function collectStopTicketSummary(input: {
  days: ItineraryDay[]
  cityName: string
  passes: ItineraryPassItem[]
  subId?: string
  resolvePlace?: (placeId: string) => Place | undefined
}): StopTicketSummaryItem[] {
  const byKeyword = new Map<string, StopTicketSummaryItem>()

  for (const day of input.days) {
    day.stops.forEach((stop, stopIdx) => {
      const place = input.resolvePlace?.(stop.placeId)
      const stopName = stop.name || place?.name || stop.placeId
      const hint = matchStopAffiliateHint({
        text: [stop.name, place?.name, stop.note, stop.insiderTip, ...(place?.tags || [])]
          .filter(Boolean)
          .join(' '),
        stopName,
        cityName: input.cityName,
        context: {
          dayNumber: day.dayNumber,
          totalDays: input.days.length,
          stopIndex: stopIdx,
          stopCount: day.stops.length,
        },
      })
      if (!hint || !TICKET_RULE_IDS.has(hint.ruleId)) return

      const stopInfo = {
        placeId: stop.placeId,
        name: stopName,
        category: stop.category || place?.category,
        tags: place?.tags,
        note: stop.note,
      }
      if (input.passes.some((pass) => passCoversStop(pass, stopInfo))) return

      const existing = byKeyword.get(hint.searchKeyword)
      if (existing) {
        if (!existing.dayNumbers.includes(day.dayNumber)) {
          existing.dayNumbers.push(day.dayNumber)
        }
        return
      }

      const links = directTicketLinksFor(hint.searchKeyword, input.subId || 'itinerary_stop_ticket')
      if (!links.length) return
      byKeyword.set(hint.searchKeyword, {
        key: hint.searchKeyword,
        label: hint.label,
        stopName,
        dayNumbers: [day.dayNumber],
        searchKeyword: hint.searchKeyword,
        links,
      })
    })
  }

  return [...byKeyword.values()]
}
