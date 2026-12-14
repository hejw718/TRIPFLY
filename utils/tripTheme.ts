/**
 * 出門手冊、全程一張圖與 AI prompt 共用的風格主題。
 * 匯出彈窗選一次，手冊連結用 ?theme= 帶著走；沒有參數的舊連結維持原樣。
 */
export type TripThemeId = 'timetable' | 'maproute' | 'picturebook' | 'journal'

export const TRIP_THEME_OPTIONS: Array<{
  id: TripThemeId
  label: string
  dotColor: string
}> = [
  { id: 'timetable', label: '清爽時間表', dotColor: '#4A6B5D' },
  { id: 'maproute', label: '地圖路線', dotColor: '#7BA08C' },
  { id: 'picturebook', label: '日系繪本', dotColor: '#F2A497' },
  { id: 'journal', label: '日系旅手帳', dotColor: '#8B6B4E' }
]

export function parseTripTheme(value: unknown): TripThemeId | null {
  const raw = Array.isArray(value) ? value[0] : value
  return TRIP_THEME_OPTIONS.some((option) => option.id === raw)
    ? (raw as TripThemeId)
    : null
}

export function tripThemeLabel(theme: TripThemeId): string {
  return TRIP_THEME_OPTIONS.find((option) => option.id === theme)?.label || '清爽時間表'
}

/**
 * 出門手冊實際套用的風格：網址 ?theme= 優先（舊分享連結、只想自己換著看），
 * 其次這台裝置上選過的，再來是行程存的；都沒有回 null（原本的手冊外觀，等同清爽時間表）。
 */
export function resolveHandbookTheme(input: {
  query?: unknown
  local?: unknown
  saved?: unknown
}): TripThemeId | null {
  return parseTripTheme(input.query) || parseTripTheme(input.local) || parseTripTheme(input.saved)
}

/**
 * 「分享手冊連結」的網址。雲端行程分享雲端網址（旅伴看到的跟著編輯更新），
 * 選的風格跟行程存的不同時才加 ?theme=；沒有雲端時用 ?data= 快照（快照裡已帶風格）。
 */
export function buildHandbookShareUrl(
  origin: string,
  input: {
    tripId: string
    cloudUrl?: string
    theme: TripThemeId
    savedTheme?: TripThemeId | null
    encode: () => string
  }
): string {
  if (input.cloudUrl) {
    if (input.theme === (input.savedTheme || 'timetable')) return input.cloudUrl
    const sep = input.cloudUrl.includes('?') ? '&' : '?'
    return `${input.cloudUrl}${sep}theme=${encodeURIComponent(input.theme)}`
  }
  return `${origin}/trip/${encodeURIComponent(input.tripId)}?data=${encodeURIComponent(input.encode())}`
}
