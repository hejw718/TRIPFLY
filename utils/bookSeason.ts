// 繪本手冊的季節主題：看「行程日期」決定，不看今天。
// 12 月去的行程，11 月打開手冊也是聖誕版；聖誕節過完才出發就不套。
// 之後要加櫻花、紅葉、新年，在這裡加一季即可。

export type BookSeason = 'christmas'

interface SeasonRange {
  id: BookSeason
  /** 月、日（含頭尾） */
  from: [number, number]
  to: [number, number]
}

const SEASONS: SeasonRange[] = [
  // 12/1 起各地聖誕市集、點燈陸續開始，到聖誕節當天
  { id: 'christmas', from: [12, 1], to: [12, 25] }
]

function parseYmd(text: string | undefined): Date | null {
  const m = text?.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return null
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

function inRange(date: Date, range: SeasonRange): boolean {
  const md = (date.getMonth() + 1) * 100 + date.getDate()
  return md >= range.from[0] * 100 + range.from[1] && md <= range.to[0] * 100 + range.to[1]
}

/** 行程任何一天落在季節區間內就套用；沒填出發日不套 */
export function bookSeasonFor(startDate: string | undefined, dayCount: number): BookSeason | null {
  const start = parseYmd(startDate)
  if (!start) return null
  const days = Math.max(1, Math.min(dayCount || 1, 60))
  for (const season of SEASONS) {
    for (let i = 0; i < days; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
      if (inRange(d, season)) return season.id
    }
  }
  return null
}
