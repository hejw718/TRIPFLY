// 住宿訂房私人資料（房型、金額、訂房人、付款、取消期限、電話）：
// 跟私人備註一樣存在 privateNotes，只給擁有者與共編者。這裡是前後端共用的整理規則與顯示文字。
import type { HotelBookingPrivate } from '~/types/travel'

export const HOTEL_BOOKING_TEXT_MAX = 60
export const HOTEL_BOOKING_PHONE_MAX = 30
export const HOTEL_BOOKING_MAX_STAYS = 30

/** 付款方式快選 */
export const HOTEL_PAYMENT_OPTIONS = ['已線上付清', '到店付款', '已付訂金'] as const

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/

const cleanText = (v: unknown, max = HOTEL_BOOKING_TEXT_MAX) =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max).trim() : ''

/** 電話只留數字與 + - ( ) 空白 #，其他字元拿掉 */
export function cleanPhone(v: unknown): string {
  if (typeof v !== 'string') return ''
  return v.replace(/[^\d+\-() #]/g, '').replace(/\s+/g, ' ').trim().slice(0, HOTEL_BOOKING_PHONE_MAX).trim()
}

/** 整理一筆；全部空白回 undefined（代表這間沒有訂房資料） */
export function sanitizeHotelBooking(raw: unknown): HotelBookingPrivate | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>
  const out: HotelBookingPrivate = {}
  const roomType = cleanText(r.roomType)
  const amount = cleanText(r.amount)
  const booker = cleanText(r.booker)
  const payment = cleanText(r.payment)
  const phone = cleanPhone(r.phone)
  const cancelDate = typeof r.cancelDate === 'string' && DATE.test(r.cancelDate) ? r.cancelDate : ''
  // 沒有日期時，單獨的時間沒有意義
  const cancelTime = cancelDate && typeof r.cancelTime === 'string' && HHMM.test(r.cancelTime) ? r.cancelTime : ''
  if (roomType) out.roomType = roomType
  if (amount) out.amount = amount
  if (booker) out.booker = booker
  if (payment) out.payment = payment
  if (cancelDate) out.cancelDate = cancelDate
  if (cancelTime) out.cancelTime = cancelTime
  if (phone) out.phone = phone
  return Object.keys(out).length ? out : undefined
}

/** 整份訂房資料（key＝住宿 id）；壞的、空的拿掉，最多 HOTEL_BOOKING_MAX_STAYS 間 */
export function sanitizeHotelBookings(raw: unknown): Record<string, HotelBookingPrivate> {
  const out: Record<string, HotelBookingPrivate> = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const key = k.trim().slice(0, 120)
    const booking = sanitizeHotelBooking(v)
    if (!key || !booking) continue
    out[key] = booking
    if (Object.keys(out).length >= HOTEL_BOOKING_MAX_STAYS) break
  }
  return out
}

/** 卡片上的一行摘要：「雙人房・¥32,000・小明訂・到店付款」 */
export function hotelBookingSummary(b: HotelBookingPrivate | undefined): string {
  if (!b) return ''
  return [b.roomType, b.amount, b.booker ? `${b.booker}訂` : '', b.payment].filter(Boolean).join('・')
}

export type CancelDeadlineTone = 'ok' | 'soon' | 'past'

/**
 * 免費取消期限的提示。以使用者裝置的日期比較（期限通常是飯店當地時間，差幾小時不影響「還剩幾天」的提醒）。
 * 3 天內（含當天）算快到期。
 */
export function cancelDeadlineStatus(
  b: HotelBookingPrivate | undefined,
  now: Date = new Date(),
): { text: string; tone: CancelDeadlineTone } | null {
  if (!b?.cancelDate || !DATE.test(b.cancelDate)) return null
  const [y, m, d] = b.cancelDate.split('-').map(Number)
  const label = `${m}/${d}${b.cancelTime ? ` ${b.cancelTime}` : ''}`
  const deadline = new Date(y, m - 1, d)
  if (b.cancelTime) {
    const [hh, mm] = b.cancelTime.split(':').map(Number)
    deadline.setHours(hh, mm, 0, 0)
  } else {
    deadline.setHours(23, 59, 59, 999)
  }
  if (now.getTime() > deadline.getTime()) return { text: `免費取消期限已過（${label}）`, tone: 'past' }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const days = Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / 86400000)
  if (days <= 0) return { text: b.cancelTime ? `今天 ${b.cancelTime} 前可免費取消` : '今天前可免費取消', tone: 'soon' }
  if (days <= 3) return { text: `${label} 前可免費取消・剩 ${days} 天`, tone: 'soon' }
  return { text: `${label} 前可免費取消`, tone: 'ok' }
}

/** tel: 連結用（只留數字與開頭的 +） */
export function telHref(phone: string | undefined): string {
  if (!phone) return ''
  const digits = phone.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '')
  return digits.replace(/\D/g, '').length >= 5 ? `tel:${digits}` : ''
}
