import type { TripThemeId } from '~/utils/tripTheme'

export type ThemeRegion = 'japan' | 'korea' | 'island' | 'global'

const KOREA_RE = /韓國|首爾|釜山|濟州|大邱|仁川|慶州|江陵|全州|水原|seoul|busan|jeju|korea/i
const ISLAND_RE = /沖繩|那霸|石垣|宮古|曼谷|泰國|清邁|普吉|峴港|富國|越南|河內|胡志明|新加坡|峇里|印尼|宿霧|長灘|菲律賓|關島|夏威夷|馬爾地夫|okinawa|bangkok|danang|phu quoc|singapore|bali/i
const JAPAN_RE = /日本|東京|大阪|京都|京阪神|神戶|奈良|北海道|札幌|小樽|函館|九州|福岡|熊本|由布院|四國|高松|松山|名古屋|東北|仙台|岡山|廣島|金澤|輕井澤|箱根|鎌倉|富士|tokyo|osaka|kyoto|kansai|hokkaido|shikoku|japan/i

export function detectThemeRegion(destination?: string | null): ThemeRegion {
  const text = (destination || '').trim()
  if (!text) return 'global'
  if (KOREA_RE.test(text)) return 'korea'
  if (ISLAND_RE.test(text)) return 'island'
  if (JAPAN_RE.test(text)) return 'japan'
  return 'global'
}

/**
 * 各風格依地區對應的主視覺插畫；缺某區時自動落回 default。
 * 後續補齊剩餘區域插畫（例如 korea-cinema、island-editorial、global-*）只要在此補上路徑即可。
 */
const THEME_ILLUSTRATIONS: Record<
  Exclude<TripThemeId, 'boarding-pass'>,
  { default: string } & Partial<Record<ThemeRegion, string>>
> = {
  'editorial-line': {
    default: '/illustrations/themes/editorial-line.jpg',
    japan: '/illustrations/themes/editorial-line.jpg',
    korea: '/illustrations/themes/editorial-line-korea.jpg',
    island: '/illustrations/themes/editorial-line-island.jpg'
  },
  'kawaii-craft': {
    default: '/illustrations/themes/kawaii-craft.jpg',
    japan: '/illustrations/themes/kawaii-craft-japan.jpg',
    korea: '/illustrations/themes/kawaii-craft-korea.jpg',
    island: '/illustrations/themes/kawaii-craft.jpg'
  },
  papercut: {
    default: '/illustrations/themes/papercut.jpg',
    japan: '/illustrations/themes/papercut.jpg',
    korea: '/illustrations/themes/papercut-korea.jpg',
    island: '/illustrations/themes/papercut-island.jpg'
  },
  cinema: {
    default: '/illustrations/themes/cinema.jpg',
    japan: '/illustrations/themes/cinema.jpg',
    korea: '/illustrations/themes/cinema-korea.jpg',
    island: '/illustrations/themes/cinema-island.jpg'
  }
}

export function themeIllustrationUrl(theme: TripThemeId, destination?: string | null): string | null {
  if (theme === 'boarding-pass') return null
  const entry = THEME_ILLUSTRATIONS[theme]
  if (!entry) return null
  const region = detectThemeRegion(destination)
  return entry[region] || entry.default
}
