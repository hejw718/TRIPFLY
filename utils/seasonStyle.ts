// 季節裝飾款式，記在這台裝置（每季配色、插畫不同，見 SeasonDecor、utils/seasonPalette）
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

/**
 * 手冊和圖卡各記各的（使用者 2026-12-23 決定）：
 *   handbook 手冊標題區＋頁尾插畫，預設開（繪本風）
 *   card     傳給旅伴的圖卡，預設關（用常駐風格），要季節款再到面板選
 */
export type SeasonStyleScope = 'handbook' | 'card'

const DEFAULTS: Record<SeasonStyleScope, SeasonCardStyle | null> = { handbook: 'cozy', card: null }
const storageKey = (scope: SeasonStyleScope, tripId: string) =>
  scope === 'handbook' ? `tripfly_season_style_${tripId}` : `tripfly_season_card_${tripId}`

export function parseSeasonStyle(raw: string | null | undefined, scope: SeasonStyleScope): SeasonCardStyle | null {
  if (raw === 'cozy' || raw === 'sticker') return raw
  if (raw === 'off') return null
  return DEFAULTS[scope]
}

export function readSeasonStyle(scope: SeasonStyleScope, tripId: string): SeasonCardStyle | null {
  try {
    return parseSeasonStyle(localStorage.getItem(storageKey(scope, tripId)), scope)
  } catch {
    return DEFAULTS[scope]
  }
}

export function saveSeasonStyle(scope: SeasonStyleScope, tripId: string, style: SeasonCardStyle | null): void {
  try {
    localStorage.setItem(storageKey(scope, tripId), style ?? 'off')
  } catch {
    // 無痕模式忽略
  }
}
