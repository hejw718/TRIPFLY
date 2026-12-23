// 新建行程「這趟最想做的事」勾選清單（2026-12-23 使用者核准方向）：
// 具體地點用勾的，比搜尋框好認；勾到的地點併進必去清單（wishlist），排行程照必去處理
// （近郊區自動變一日遊、主題樂園自己一天）。人工挑，每城 6–9 個，沒有清單的城市維持「想玩的類型」。
import type { CityId } from '~/types/travel'
import { comboParts } from '~/data/cityCombos'

export type MustDoKind = 'fullDay' | 'dayTrip' | 'halfDay'

export interface MustDoOption {
  id: string
  label: string
  /** 勾了就把這個地點放進必去清單 */
  placeId: string
  kind: MustDoKind
}

export const MUST_DO_KIND_LABEL: Record<MustDoKind, string> = {
  fullDay: '佔一整天',
  dayTrip: '近郊一日遊',
  halfDay: '半天',
}

const MUST_DO_BY_CITY: Partial<Record<CityId, MustDoOption[]>> = {
  tokyo: [
    { id: 'tokyo-disney', label: '迪士尼', placeId: 'tokyo-disney', kind: 'fullDay' },
    { id: 'tokyo-fuji', label: '富士山', placeId: 'tokyo-fuji-oishi-park', kind: 'dayTrip' },
    { id: 'tokyo-kamakura', label: '鎌倉江之島', placeId: 'tokyo-kamakura-daibutsu', kind: 'dayTrip' },
    { id: 'tokyo-asakusa', label: '淺草寺', placeId: 'tokyo-asakusa', kind: 'halfDay' },
    { id: 'tokyo-skytree', label: '晴空塔', placeId: 'tokyo-skytree', kind: 'halfDay' },
    { id: 'tokyo-teamlab', label: 'teamLab', placeId: 'tokyo-teamlab-planets', kind: 'halfDay' },
    { id: 'tokyo-shibuya', label: '澀谷 SKY', placeId: 'tokyo-shibuya', kind: 'halfDay' },
    { id: 'tokyo-yokohama', label: '橫濱港未來', placeId: 'tokyo-yokohama', kind: 'dayTrip' },
  ],
  kansai: [
    { id: 'kansai-usj', label: '環球影城', placeId: 'kansai-usj', kind: 'fullDay' },
    { id: 'kansai-kiyomizu', label: '京都清水寺', placeId: 'kansai-kiyomizu', kind: 'halfDay' },
    { id: 'kansai-fushimi', label: '伏見稻荷', placeId: 'kansai-fushimi-inari', kind: 'halfDay' },
    { id: 'kansai-arashiyama', label: '嵐山竹林', placeId: 'kansai-arashiyama', kind: 'halfDay' },
    { id: 'kansai-nara', label: '奈良餵鹿', placeId: 'kansai-nara-park', kind: 'dayTrip' },
    { id: 'kansai-kobe', label: '神戶', placeId: 'kansai-kitano-ijinkan', kind: 'dayTrip' },
    { id: 'kansai-himeji', label: '姬路城', placeId: 'kansai-himeji-castle', kind: 'dayTrip' },
    { id: 'kansai-arima', label: '有馬溫泉', placeId: 'kansai-arima-onsen', kind: 'dayTrip' },
    { id: 'kansai-osaka-castle', label: '大阪城', placeId: 'kansai-osaka-castle', kind: 'halfDay' },
  ],
  seoul: [
    { id: 'seoul-everland', label: '愛寶樂園', placeId: 'seoul-everland', kind: 'fullDay' },
    { id: 'seoul-lotte-world', label: '樂天世界', placeId: 'seoul-lotte-world', kind: 'fullDay' },
    { id: 'seoul-gyeongbokgung', label: '景福宮韓服', placeId: 'seoul-gyeongbokgung', kind: 'halfDay' },
    { id: 'seoul-namsan', label: 'N 首爾塔', placeId: 'seoul-namsan-tower', kind: 'halfDay' },
    { id: 'seoul-seongsu', label: '聖水洞', placeId: 'seoul-seongsu', kind: 'halfDay' },
    { id: 'seoul-gwangjang', label: '廣藏市場', placeId: 'seoul-gwangjang', kind: 'halfDay' },
    { id: 'seoul-gangnam', label: '江南選物', placeId: 'seoul-gangnam-beauty', kind: 'halfDay' },
    { id: 'seoul-hongdae', label: '弘大', placeId: 'seoul-hongdae', kind: 'halfDay' },
  ],
}

export function mustDoOptionsFor(cityId: CityId | string | null | undefined): MustDoOption[] {
  // 多城市組合：兩城的清單接在一起（先去的城市在前）
  const parts = comboParts(cityId)
  if (parts) return [...mustDoOptionsFor(parts[0]), ...mustDoOptionsFor(parts[1])]
  return (cityId && MUST_DO_BY_CITY[cityId as CityId]) || []
}

/** 勾到的項目要佔掉幾個整天（主題樂園、近郊一日遊各算一天） */
export function mustDoFullDays(options: MustDoOption[], selectedIds: string[]): number {
  return options.filter((o) => selectedIds.includes(o.id) && o.kind !== 'halfDay').length
}

/**
 * 整天行程名額：抵達日、回程日通常只剩半天（搭機），完整天＝天數 − 2；
 * 只排當地（人已經在當地）每天都是完整天。
 * 兩城市行程再扣換城市那天（半天在新幹線／KTX 上，不排樂園、近郊一日遊）。
 */
export function mustDoFullDayRoom(days: number, localRoute = false, multiCity = false): number {
  return localRoute ? days : Math.max(0, days - 2 - (multiCity ? 1 : 0))
}

/** 名額用完：還沒勾的整天選項鎖住不能勾（半天的不鎖） */
export function mustDoLocked(option: MustDoOption, selectedIds: string[], fullDays: number, room: number): boolean {
  return option.kind !== 'halfDay' && !selectedIds.includes(option.id) && fullDays >= room
}

/**
 * 天數提醒：名額內告訴使用者其他天自動排；先勾再把天數改少超過名額時提醒自己拿掉（不自動取消）。
 * 回傳 null 代表沒選整天行程。
 */
export function mustDoCapacityHint(
  days: number,
  fullDays: number,
  room = mustDoFullDayRoom(days),
  multiCity = false
): { over: boolean; text: string } | null {
  if (fullDays === 0) return null
  if (fullDays > room) {
    const minus = multiCity ? '抵達、回程和換城市那天' : '抵達和回程'
    return { over: true, text: `${days} 天扣掉${minus}只有 ${room} 個完整天，整天行程選了 ${fullDays} 個，請拿掉 ${fullDays - room} 個或加天數` }
  }
  const rest = days - fullDays
  const full = fullDays >= room ? '，整天行程名額已用完' : ''
  return { over: false, text: `${days} 天選了 ${fullDays} 個整天行程，其他 ${rest} 天自動排${full}` }
}
