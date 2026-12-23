// 站點適合的時段（2026-12-23 QA 回饋：函館山夜景排上午、函館朝市排下午）。
// 資料有標 bestTime 就照標；沒標的（使用者自訂、AI 查來的）看名字：含「夜景」算傍晚、含「朝市」算早上。
// 「夜景」標籤不能拿來判斷：商圈、港邊也掛夜景標籤，白天去一樣好逛。
import type { Place } from '~/types/travel'

export type BestTime = 'morning' | 'evening'

/** 夜景站最早抵達（冬季 16:30 天黑；夏季也還有夕陽可看） */
export const EVENING_FROM_MIN = 16 * 60 + 30
/** 夜景站太早到時，最多等到天黑的起點：14:30 後到就留空檔等 16:30 再上山，更早到就不算這個時段 */
export const EVENING_WAIT_FROM_MIN = 14 * 60 + 30
/** 朝市最晚抵達（多數店 13:00–14:00 收，中午前到才逛得到） */
export const MORNING_UNTIL_MIN = 11 * 60 + 30

export function bestTimeOf(p: Pick<Place, 'name' | 'bestTime' | 'summary' | 'tips' | 'tags'>): BestTime | null {
  if (p.bestTime) return p.bestTime
  if (/夜景/.test(p.name || '')) return 'evening'
  // AI 池只在簡介寫「建議黃昏去」（福岡塔）：照簡介判傍晚，不要排下午三點半
  if (/黃昏|夕陽|日落/.test(`${p.summary || ''} ${p.tips || ''}`) && /塔|展望|夜景|纜車|山頂/.test(`${p.name} ${(p.tags||[]).join(' ')}`)) return 'evening'
  if (/朝市/.test(p.name || '')) return 'morning'
  return null
}

/** 排到的抵達時間是不是錯時段；回傳給使用者看的提醒，沒問題回 null */
export function timeSlotWarning(p: Pick<Place, 'name' | 'bestTime' | 'summary' | 'tips' | 'tags'>, arrivalMin: number): string | null {
  const slot = bestTimeOf(p)
  const m = ((arrivalMin % 1440) + 1440) % 1440
  const hhmm = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  if (slot === 'evening' && arrivalMin < EVENING_FROM_MIN) {
    return `要天黑後才看得到夜景，建議 16:30 後再去（目前排 ${hhmm} 抵達）`
  }
  if (slot === 'morning' && arrivalMin > MORNING_UNTIL_MIN) {
    return `多數店中午過後就收，建議早上去（目前排 ${hhmm} 抵達）`
  }
  return null
}

/**
 * 夜景站下午就到（14:30–16:30）：指定 16:30 開始，中間是空檔（跟晚餐 17:30 再吃同一套），
 * 不要 15:50 就上山看不到夜景。回傳要加的「站序 → 開始時間」。
 */
export function eveningWaitStarts(
  places: Array<Pick<Place, 'name' | 'bestTime' | 'summary' | 'tips' | 'tags'>>,
  arrivalMin: Array<number | null>
): Record<number, string> {
  const out: Record<number, string> = {}
  places.forEach((p, i) => {
    const arr = arrivalMin[i]
    if (arr == null || bestTimeOf(p) !== 'evening') return
    if (arr >= EVENING_WAIT_FROM_MIN && arr < EVENING_FROM_MIN) {
      out[i] = `${String(Math.floor(EVENING_FROM_MIN / 60)).padStart(2, '0')}:${String(EVENING_FROM_MIN % 60).padStart(2, '0')}`
    }
  })
  return out
}
