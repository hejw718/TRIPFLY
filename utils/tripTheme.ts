import { resolveSeasonStyle, seasonStyleToValue, type SeasonCardStyle } from '~/utils/seasonStyle'

/**
 * 出門手冊、全程一張圖與 AI prompt 共用的風格主題。
 * 匯出彈窗選一次，手冊連結用 ?theme= 帶著走；沒有參數的舊連結維持原樣。
 */
export type TripThemeId =
  | 'editorial-line' | 'kawaii-craft' | 'papercut' | 'boarding-pass' | 'cinema'

/** 沒選過風格時的樣子 */
export const DEFAULT_TRIP_THEME: TripThemeId = 'kawaii-craft'

export const TRIP_THEME_OPTIONS: Array<{
  id: TripThemeId
  label: string
  dotColor: string
}> = [
  { id: 'editorial-line', label: '極簡細線', dotColor: '#5E806C' },
  { id: 'kawaii-craft', label: 'Q版文創', dotColor: '#F27457' },
  { id: 'papercut', label: '立體剪紙', dotColor: '#B8503C' },
  { id: 'boarding-pass', label: '登機票根', dotColor: '#142E4C' },
  { id: 'cinema', label: '電影劇照', dotColor: '#E59A4B' }
]

/** 各風格的紙張底色：PNG 匯出底色、換樣子面板縮圖共用 */
export const THEME_PAPER_BG: Record<TripThemeId, string> = {
  'editorial-line': '#FAF8F3',
  'kawaii-craft': '#FFFDF7',
  papercut: '#F3EFE6',
  'boarding-pass': '#DDE4EC',
  cinema: '#111113'
}

export interface HandbookThemeTokens {
  ink: string
  sub: string
  accent: string
  accentInk: string
  secondary: string
  secondarySoft: string
  navBg: string
  navInk: string
  divider: string
  isDark?: boolean
}

/** 出門手冊與分享圖共用的主題色票：讓手冊頁不再全部寫死冷灰藍 */
export const HANDBOOK_THEME_TOKENS: Record<TripThemeId, HandbookThemeTokens> = {
  'editorial-line': {
    ink: '#3D2C24', sub: '#736862', accent: '#5E806C', accentInk: '#FAF8F3',
    secondary: '#4A6B5D', secondarySoft: '#DCEFE0', navBg: '#3D2C24', navInk: '#FAF8F3',
    divider: 'rgba(61, 44, 36, 0.16)'
  },
  'kawaii-craft': {
    ink: '#3D2C24', sub: '#736862', accent: '#0E8FA8', accentInk: '#FFFFFF',
    secondary: '#0E6D80', secondarySoft: '#D7F3F8', navBg: '#F27457', navInk: '#FFFFFF',
    divider: 'rgba(61, 44, 36, 0.18)'
  },
  papercut: {
    ink: '#2F3530', sub: '#737A74', accent: '#B8503C', accentInk: '#FAF8F3',
    secondary: '#2E5244', secondarySoft: '#DFE7E2', navBg: '#B8503C', navInk: '#FAF8F3',
    divider: 'rgba(47, 53, 48, 0.16)'
  },
  'boarding-pass': {
    ink: '#142E4C', sub: '#64748B', accent: '#E85D2A', accentInk: '#FFFFFF',
    secondary: '#142E4C', secondarySoft: '#DCE7F2', navBg: '#E85D2A', navInk: '#FFFFFF',
    divider: 'rgba(20, 46, 76, 0.16)'
  },
  cinema: {
    ink: '#F5F2EB', sub: '#A19B92', accent: '#E59A4B', accentInk: '#111113',
    secondary: '#E59A4B', secondarySoft: 'rgba(229, 154, 75, 0.18)', navBg: '#E59A4B', navInk: '#111113',
    divider: 'rgba(255, 255, 255, 0.16)', isDark: true
  }
}

/**
 * 2026-12 換成 5 款主打風格前存下的舊風格（行程 handbookTheme、分享連結 ?theme=、裝置設定）照這張表對應，
 * 讓所有舊存檔與舊分享連結都能無痛打開。
 */
const LEGACY_THEME_MAP: Record<string, TripThemeId> = {
  bento: 'kawaii-craft',
  squishy: 'kawaii-craft',
  crayon: 'kawaii-craft',
  'sticker-journal': 'kawaii-craft',
  'korean-diary': 'kawaii-craft',
  washi: 'editorial-line',
  blueprint: 'boarding-pass',
  timetable: 'kawaii-craft',
  maproute: 'boarding-pass',
  picturebook: 'kawaii-craft',
  journal: 'editorial-line'
}

export function parseTripTheme(value: unknown): TripThemeId | null {
  const raw = Array.isArray(value) ? value[0] : value
  if (typeof raw !== 'string') return null
  if (TRIP_THEME_OPTIONS.some((option) => option.id === raw)) return raw as TripThemeId
  return LEGACY_THEME_MAP[raw] ?? null
}

export function tripThemeLabel(theme: TripThemeId): string {
  return TRIP_THEME_OPTIONS.find((option) => option.id === theme)?.label || 'Q版文創'
}

/**
 * 出門手冊實際套用的風格：網址 ?theme= 優先（舊分享連結、只想自己換著看），
 * 其次這台裝置上選過的，再來是行程存的；都沒有回 null（畫面上當作預設的小物標本）。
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
 * 選的風格／季節款式跟行程存的不同時才加 ?theme=／?season=，確保旅伴看到選的樣子；
 * 沒有雲端時用 ?data= 快照（快照裡已帶風格與季節款式）。
 */
export function buildHandbookShareUrl(
  origin: string,
  input: {
    tripId: string
    cloudUrl?: string
    theme: TripThemeId
    savedTheme?: string | null
    season?: SeasonCardStyle | null
    savedSeason?: unknown
    encode: () => string
  }
): string {
  if (input.cloudUrl) {
    const params: string[] = []
    if (input.theme !== (parseTripTheme(input.savedTheme) || DEFAULT_TRIP_THEME)) {
      params.push(`theme=${encodeURIComponent(input.theme)}`)
    }
    if (input.season !== undefined && input.season !== resolveSeasonStyle({ saved: input.savedSeason })) {
      params.push(`season=${seasonStyleToValue(input.season)}`)
    }
    if (!params.length) return input.cloudUrl
    const sep = input.cloudUrl.includes('?') ? '&' : '?'
    return `${input.cloudUrl}${sep}${params.join('&')}`
  }
  return `${origin}/trip/${encodeURIComponent(input.tripId)}?data=${encodeURIComponent(input.encode())}`
}
