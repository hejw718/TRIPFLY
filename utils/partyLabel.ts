import type { PartyMembers, PublicItinerary } from '~/types/travel'

// 同行成員白話標籤：只有大人寫「2位大人」；有長輩才寫帶爸爸媽媽（三代同堂寫帶阿公阿嬤）、有小孩寫帶小朋友
export function formatPartyLabel(members?: PartyMembers | null): string | null {
  if (!members) return null
  const hasKids = members.kids > 0 || members.toddlers > 0
  const parts: string[] = []
  if (members.adults > 0) parts.push(`${members.adults}位大人`)
  if (members.seniors > 0) {
    parts.push(hasKids ? `帶阿公阿嬤${members.seniors}人` : `帶爸爸媽媽${members.seniors > 2 ? `${members.seniors}人` : ''}`)
  }
  if (members.teens > 0) parts.push(`帶青少年${members.teens}人`)
  if (members.kids > 0) parts.push(`帶小朋友${members.kids}人`)
  if (members.toddlers > 0) parts.push(`帶小小孩${members.toddlers}人`)
  return parts.length ? parts.join('・') : null
}

// 編輯行程沒存成員資料：依標題／風格推測適合誰去；旅人分享沒資料就不亂猜
export function partyLabelForItinerary(itinerary: PublicItinerary): string | null {
  const explicit = formatPartyLabel(itinerary.members)
  if (explicit) return explicit
  if (itinerary.isCommunity && itinerary.slug.startsWith('community-')) return null
  const text = `${itinerary.title} ${itinerary.travelStyle} ${itinerary.highlights.join(' ')}`
  if (/親子三代|三代/.test(text)) return '帶阿公阿嬤・帶小朋友'
  if (/孝親|帶長輩|長輩/.test(text)) return '帶爸爸媽媽'
  if (/親子|帶小孩|小朋友/.test(text)) return '帶小朋友'
  return '2位大人'
}

export function sanitizePartyMembers(value: unknown): PartyMembers | undefined {
  if (!value || typeof value !== 'object') return undefined
  const raw = value as Record<string, unknown>
  const num = (key: string) => {
    const n = Number(raw[key])
    return Number.isFinite(n) ? Math.max(0, Math.min(12, Math.round(n))) : 0
  }
  const members: PartyMembers = {
    adults: num('adults'),
    seniors: num('seniors'),
    teens: num('teens'),
    kids: num('kids'),
    toddlers: num('toddlers')
  }
  const total = members.adults + members.seniors + members.teens + members.kids + members.toddlers
  return total > 0 ? members : undefined
}
