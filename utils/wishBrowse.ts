import { getPlacesByCity } from '~/data/places'
import type { CityId, Place } from '~/types/travel'

// 新建行程「看全部地點」的篩選。放在這裡而不是元件裡，是因為這個專案的測試跑在
// node 環境、沒有元件測試，邏輯留在 .vue 裡就等於沒被測到——而這種篩選錯了
// （住宿跑進清單、景點與吃的分錯邊）在畫面上很難看出來。

export type WishBrowseKind = 'all' | 'sight' | 'food'

/** 住宿與交通樞紐不是「想去的地方」，不列進可勾選的清單 */
export function wishBrowsePlaces(cityId: CityId): Place[] {
  return getPlacesByCity(cityId).filter(
    (p) => p.category !== '住宿區域' && p.category !== '交通樞紐',
  )
}

export function isFoodPlace(place: Place): boolean {
  return place.category === '知名餐廳' || place.category === '美食商圈'
}

export function wishBrowseCounts(places: Place[]): Record<WishBrowseKind, number> {
  const food = places.filter(isFoodPlace).length
  return { all: places.length, sight: places.length - food, food }
}

/** 名稱、分類、標籤都能搜（「雨天」「親子」這類標籤是使用者會想到的字） */
export function wishBrowseFilter(
  places: Place[],
  opts: { kind?: WishBrowseKind; keyword?: string } = {},
): Place[] {
  const kind = opts.kind ?? 'all'
  const q = (opts.keyword || '').trim().toLowerCase()
  return places.filter((p) => {
    if (kind === 'sight' && isFoodPlace(p)) return false
    if (kind === 'food' && !isFoodPlace(p)) return false
    if (!q) return true
    return (
      p.name.toLowerCase().includes(q) ||
      p.category.includes(q) ||
      (p.tags || []).some((t) => t.toLowerCase().includes(q))
    )
  })
}

/** 同一類的放一起、多的在前面，比一長條好掃 */
export function wishBrowseGroups(places: Place[]): Array<[string, Place[]]> {
  const by = new Map<string, Place[]>()
  for (const p of places) {
    if (!by.has(p.category)) by.set(p.category, [])
    by.get(p.category)!.push(p)
  }
  return [...by.entries()].sort((a, b) => b[1].length - a[1].length)
}
