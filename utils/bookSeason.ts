// 手冊與行程圖卡的季節裝飾：看「出發日」的月份決定，不看今天。
//   春 3–5 月、夏 6–8 月、秋 9–11 月、冬 12–2 月（冬天整季都用聖誕老公公＋麋鹿那套）
// 目的地目前都在北半球，沒處理南半球季節相反。
// 四季都有插畫（SeasonArt*.vue）；之後若新增季節但還沒畫好，先不要放進 SEASON_ART_READY。

export type BookSeason = 'spring' | 'summer' | 'autumn' | 'winter'

export const SEASON_LABEL: Record<BookSeason, string> = {
  spring: '春日',
  summer: '夏日',
  autumn: '秋日',
  winter: '冬日'
}

const SEASON_ART_READY: ReadonlySet<BookSeason> = new Set(['spring', 'summer', 'autumn', 'winter'])

function seasonOfMonth(month: number): BookSeason {
  if (month >= 3 && month <= 5) return 'spring'
  if (month >= 6 && month <= 8) return 'summer'
  if (month >= 9 && month <= 11) return 'autumn'
  return 'winter'
}

/** 出發日所在季節；沒填出發日或格式不對回 null */
export function tripSeasonFor(startDate: string | undefined): BookSeason | null {
  const m = startDate?.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return null
  const month = Number(m[2])
  if (month < 1 || month > 12) return null
  return seasonOfMonth(month)
}

/** 有畫好裝飾的季節才回傳，否則 null（照一般風格） */
export function decorSeasonFor(startDate: string | undefined): BookSeason | null {
  const season = tripSeasonFor(startDate)
  return season && SEASON_ART_READY.has(season) ? season : null
}
