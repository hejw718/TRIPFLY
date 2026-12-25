import { resolveSeasonStyle, seasonStyleToValue, type SeasonCardStyle } from '~/utils/seasonStyle'

/**
 * 出門手冊、全程一張圖與 AI prompt 共用的風格主題。
 * 匯出彈窗選一次，手冊連結用 ?theme= 帶著走；沒有參數的舊連結維持原樣。
 */
export type TripThemeId =
  | 'bento' | 'squishy' | 'blueprint' | 'crayon'
  | 'sticker-journal' | 'washi' | 'korean-diary'

/** 沒選過風格時的樣子 */
export const DEFAULT_TRIP_THEME: TripThemeId = 'bento'

export const TRIP_THEME_OPTIONS: Array<{
  id: TripThemeId
  label: string
  dotColor: string
}> = [
  { id: 'bento', label: '小物標本', dotColor: '#FF6B4A' },
  { id: 'squishy', label: '軟糖貼紙', dotColor: '#FF85A1' },
  { id: 'blueprint', label: '順路藍圖', dotColor: '#14437A' },
  { id: 'crayon', label: '蠟筆手帳', dotColor: '#FFC107' },
  { id: 'sticker-journal', label: '貼紙手帳', dotColor: '#C08552' },
  { id: 'washi', label: '日式和紙', dotColor: '#8FA998' },
  { id: 'korean-diary', label: '韓系日記', dotColor: '#F4A7C3' }
]

/** 各風格的紙張底色：PNG 匯出底色、換樣子面板縮圖共用 */
export const THEME_PAPER_BG: Record<TripThemeId, string> = {
  bento: '#FAF6EE',
  squishy: '#FFF4D6',
  blueprint: '#14437A',
  crayon: '#FFFDF7',
  'sticker-journal': '#FBF3E4',
  washi: '#F5EFE3',
  'korean-diary': '#FFF5F8'
}

/**
 * 2026-12 換成新四款前存下的風格（行程 handbookTheme、分享連結 ?theme=、裝置設定）照這張表對應：
 * 清爽時間表→小物標本、地圖路線→順路藍圖（一樣畫每天路線）、日系繪本／旅手帳→蠟筆手帳（手繪感）。
 */
const LEGACY_THEME_MAP: Record<string, TripThemeId> = {
  timetable: 'bento',
  maproute: 'blueprint',
  picturebook: 'crayon',
  journal: 'crayon'
}

export function parseTripTheme(value: unknown): TripThemeId | null {
  const raw = Array.isArray(value) ? value[0] : value
  if (typeof raw !== 'string') return null
  if (TRIP_THEME_OPTIONS.some((option) => option.id === raw)) return raw as TripThemeId
  return LEGACY_THEME_MAP[raw] ?? null
}

export function tripThemeLabel(theme: TripThemeId): string {
  return TRIP_THEME_OPTIONS.find((option) => option.id === theme)?.label || '小物標本'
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
