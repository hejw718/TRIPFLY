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
