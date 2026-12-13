// 共用連結工具（規劃器／手冊／地圖共用一份，不要再各寫一份）
export function normalizeTicketUrl(raw?: string): string {
  const trimmed = (raw || '').trim()
  if (!trimmed) return ''
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const u = new URL(candidate)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return ''
    return u.toString()
  } catch {
    return ''
  }
}

export function googleNavUrl(place: { lat?: number; lng?: number; name: string }): string {
  const dest = place.lat && place.lng ? `${place.lat},${place.lng}` : encodeURIComponent(place.name)
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}`
}
