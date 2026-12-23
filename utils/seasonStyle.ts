// 季節裝飾款式：手冊和圖卡共用同一個選擇，記在這台裝置（每季配色、插畫不同，見 SeasonDecor）
//   cozy    繪本風（奶油紙底、雙層縫線框）
//   sticker 貼紙手帳風（方格底、紙膠帶）
//   null    不用（照一般風格）
import type { BookSeason } from '~/utils/bookSeason'

export type SeasonCardStyle = 'cozy' | 'sticker'
export interface SeasonCard {
  season: BookSeason
  style: SeasonCardStyle
}

export const SEASON_STYLE_OPTIONS: ReadonlyArray<{ id: SeasonCardStyle | null; label: string }> = [
  { id: 'cozy', label: '繪本風' },
  { id: 'sticker', label: '貼紙手帳風' },
  { id: null, label: '不用' }
]

const DEFAULT_STYLE: SeasonCardStyle = 'cozy'
const storageKey = (tripId: string) => `tripfly_season_style_${tripId}`

export function parseSeasonStyle(raw: string | null | undefined): SeasonCardStyle | null {
  if (raw === 'cozy' || raw === 'sticker') return raw
  if (raw === 'off') return null
  return DEFAULT_STYLE
}

export function readSeasonStyle(tripId: string): SeasonCardStyle | null {
  try {
    return parseSeasonStyle(localStorage.getItem(storageKey(tripId)))
  } catch {
    return DEFAULT_STYLE
  }
}

export function saveSeasonStyle(tripId: string, style: SeasonCardStyle | null): void {
  try {
    localStorage.setItem(storageKey(tripId), style ?? 'off')
  } catch {
    // 無痕模式忽略
  }
}
