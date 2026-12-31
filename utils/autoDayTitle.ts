// 每天的標題自動跟著內容走：「第 2 天（海雲台藍線公園＋CLUB D OASIS）」。
// 自動排行程產生時、規劃器裡改了景點之後都用這一套；使用者自己取的標題不動。
import { shortPlaceName } from './placeName'
import type { FlightSchedule, Place } from '~/types/travel'

// 當天標題講去哪：取當天前兩個景點（不算住宿、機場車站、餐廳），
// 不要每天都寫同一句同行步調（Day 2、Day 3 都是「親子放電・主題體驗」）
export function dayHighlightLabel(dayPlaces: Place[]): string {
  const names = dayPlaces
    .filter((p) => !['住宿區域', '交通樞紐', '知名餐廳'].includes(p.category) && !p.id.startsWith('meal-'))
    .map((p) => shortPlaceName(p.name))
    .filter((name, i, all) => name && all.indexOf(name) === i)
  return names.slice(0, 2).join('＋')
}

/**
 * 依內容產生的每日標題。有航班時第一天講落地、最後一天講起飛（跟時間軸一致）；
 * 其他天用當天前兩個景點，沒有景點時用 fallback（自動排行程給同行步調），再沒有就只寫天數。
 */
export function autoDayTitle(opts: {
  dayNumber: number
  totalDays: number
  places: Place[]
  flight?: FlightSchedule
  fallback?: string
}): string {
  const { dayNumber, totalDays, flight } = opts
  if (flight && dayNumber === 1) return `第 1 天（${flight.arrivalTime || '時間待填'} 落地入境）`
  if (flight && dayNumber === totalDays) return `第 ${dayNumber} 天（${flight.departureTime || '時間待填'} 返程起飛）`
  const label = dayHighlightLabel(opts.places) || opts.fallback || ''
  return label ? `第 ${dayNumber} 天（${label}）` : `第 ${dayNumber} 天`
}

/**
 * 內容改了之後要不要換成新的自動標題：
 * 空白、系統預設（「第 3 天」「第 3 天探索路線」「第 3 天（複製自 D2）」），
 * 或跟改之前的自動標題一字不差（＝使用者沒改過）才換；其他都當成使用者自己取的，不動。
 */
export function shouldAutoRetitle(title: string | undefined, previousAuto: string | undefined): boolean {
  const t = (title || '').trim()
  if (!t) return true
  if (/^第\s*\d+\s*天(探索路線|（複製自 D\d+）)?$/.test(t)) return true
  return previousAuto !== undefined && t === previousAuto
}

/** 頁首顯示用：拿掉「第 N 天」與外層括號（旁邊已經寫 D2），只留內容；只有天數時回空字串 */
export function dayTitleBody(title: string | undefined): string {
  return (title || '')
    .replace(/^第\s*\d+\s*天\s*/, '')
    .trim()
    .replace(/^（(.*)）$/, '$1')
}

/** 地圖卡標題（規劃器、公開攻略頁共用）：跟全站的 D1／D2 天數標籤同一個寫法，不用「DAY 01」 */
export function dayRouteMapTitle(dayNumber: number): string {
  return `D${dayNumber} 路線`
}
