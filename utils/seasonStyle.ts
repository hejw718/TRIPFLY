// 季節裝飾款式（每季配色、插畫不同，見 SeasonDecor、utils/seasonPalette）
//   cozy    繪本風（奶油紙底、雙層縫線框）
//   sticker 貼紙手帳風（方格底、紙膠帶）
//   off     不用（照一般風格）
//
// 跟手冊風格走同一條路（2026-12-25 改）：手冊與匯出圖片讀同一個值，
// 來源三層——網址 ?season= ＞ 這台裝置 ＞ 行程存的 handbookSeasonStyle；
// 都沒選過預設繪本風。「明確選不用」跟「沒選過」必須分得清楚，
// 不然選了不用、旅伴打開又變回繪本風。
import type { BookSeason } from '~/utils/bookSeason'

export type SeasonCardStyle = 'cozy' | 'sticker'
/** 存進去的款式值：'off' 是明確關掉，不是沒設定 */
export type SeasonStyleValue = SeasonCardStyle | 'off'
export interface SeasonCard {
  season: BookSeason
  style: SeasonCardStyle
}

export const SEASON_STYLE_OPTIONS: ReadonlyArray<{ id: SeasonCardStyle | null; label: string }> = [
  { id: 'cozy', label: '繪本風' },
  { id: 'sticker', label: '貼紙手帳風' },
  { id: null, label: '不用' }
]

export const DEFAULT_SEASON_STYLE: SeasonCardStyle = 'cozy'

/** 解析款式值：有效回 'cozy'／'sticker'／'off'，沒選過或亂寫回 undefined */
export function parseSeasonStyle(raw: unknown): SeasonStyleValue | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw
  return value === 'cozy' || value === 'sticker' || value === 'off' ? value : undefined
}

export function seasonStyleToValue(style: SeasonCardStyle | null): SeasonStyleValue {
  return style ?? 'off'
}

/**
 * 實際套用的季節款式：網址 ?season= 優先，其次這台裝置選過的，
 * 再來行程存的（作者選的，旅伴打開也一樣）；都沒有預設繪本風。
 * 任一層是 'off' 就回 null，不再往下找——那是明確關掉。
 */
export function resolveSeasonStyle(input: {
  query?: unknown
  local?: unknown
  saved?: unknown
}): SeasonCardStyle | null {
  const value =
    parseSeasonStyle(input.query) ?? parseSeasonStyle(input.local) ?? parseSeasonStyle(input.saved)
  if (value === 'off') return null
  return value ?? DEFAULT_SEASON_STYLE
}

// 這台裝置的選擇沿用舊 key，既有使用者手冊上選過的款式原封不動保留
const storageKey = (tripId: string) => `tripfly_season_style_${tripId}`

export function readSeasonStyleLocal(tripId: string): string | null {
  try {
    return localStorage.getItem(storageKey(tripId))
  } catch {
    return null
  }
}

/** style 傳 '' 表示清掉這台裝置的選擇（已存進雲端行程時） */
export function saveSeasonStyle(tripId: string, style: SeasonCardStyle | null | ''): void {
  try {
    if (style === '') localStorage.removeItem(storageKey(tripId))
    else localStorage.setItem(storageKey(tripId), seasonStyleToValue(style))
  } catch {
    // 無痕模式忽略
  }
}
