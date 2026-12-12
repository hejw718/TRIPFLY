import type { PartyMembers, PublicItinerary } from '~/types/travel'

// 同行成員白話標籤：爸爸媽媽2人・帶阿公阿嬤2人・帶小朋友1人
export function formatPartyLabel(members?: PartyMembers | null): string | null {
  if (!members) return null
  const parts: string[] = []
  if (members.adults > 0) parts.push(`爸爸媽媽${members.adults}人`)
  if (members.seniors > 0) parts.push(`帶阿公阿嬤${members.seniors}人`)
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
  if (/親子三代|三代/.test(text)) return '爸爸媽媽2人・帶阿公阿嬤・小朋友'
  if (/孝親|帶長輩|長輩/.test(text)) return '爸爸媽媽2人・帶阿公阿嬤'
  if (/親子|帶小孩|小朋友/.test(text)) return '爸爸媽媽2人・帶小朋友'
  return '爸爸媽媽2人'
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
