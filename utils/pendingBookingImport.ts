// 建立新行程時讀到的訂位截圖：建立表單只用得到日期和班機時間，
// 班號、飯店這些要等行程建好、進規劃器後用同一套 applyBookingImport 填進去。
// 中間用 sessionStorage 接手（同一個分頁、只放這一份行程的 id 底下），讀到就刪。
import type { BookingImportSelection } from '~/composables/usePlannerBookingImport'

const KEY_PREFIX = 'tripfly_pending_booking:'

export function savePendingBookingImport(tripId: string, selection: BookingImportSelection): void {
  // 出發日期、天數已經在建立時用掉了，不要進規劃器再套一次
  const { startDate: _startDate, days: _days, ...rest } = selection
  if (!rest.flightPatch && !rest.hotels.length) return
  try {
    sessionStorage.setItem(KEY_PREFIX + tripId, JSON.stringify(rest))
  } catch {
    // 無痕模式等存不了：班機時間已經帶進去了，其他的使用者到第 2 步再匯一次
  }
}

export function takePendingBookingImport(tripId: string): BookingImportSelection | null {
  try {
    const raw = sessionStorage.getItem(KEY_PREFIX + tripId)
    if (!raw) return null
    sessionStorage.removeItem(KEY_PREFIX + tripId)
    const parsed = JSON.parse(raw) as BookingImportSelection
    return parsed && Array.isArray(parsed.hotels) ? parsed : null
  } catch {
    return null
  }
}
