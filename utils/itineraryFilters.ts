import type { PublicItinerary } from '~/types/travel'
import { isDayTripItinerary } from '~/utils/tripKind'
import { ITINERARY_SCENES, itineraryScenes, type ItinerarySceneId } from '~/utils/itineraryScenes'

/**
 * 行程攻略篩選（首頁與 /itinerary 共用）：情境標籤＋地區＋天數＋類型四個維度，以 AND 組合。
 * 不分編輯／旅人來源，每份攻略一律只顯示作者名。
 */
export type ItineraryDaysFilter = 'all' | 1 | 2 | 3 | 4 | '5+'
/** 類型：全部、一日遊（1 天的攻略，Pass 除外）、Pass 路線（管理員標的 routeKind: 'pass'） */
export type ItineraryKindFilter = 'all' | 'daytrip' | 'pass'

export interface ItineraryFilters {
  /** 'all' 或國家名（如「韓國」） */
  region: string
  days: ItineraryDaysFilter
  kind: ItineraryKindFilter
  /** 快速情境標籤（見 utils/itineraryScenes）；'all' 不限 */
  scene: 'all' | ItinerarySceneId
}

export const DEFAULT_ITINERARY_FILTERS: ItineraryFilters = {
  region: 'all',
  days: 'all',
  kind: 'all',
  scene: 'all'
}

export interface FilterOption<T extends string | number> {
  id: T
  label: string
  /** 套用其他維度篩選後，選這個選項會剩幾份 */
  count: number
}

function matchesRegion(item: PublicItinerary, region: string): boolean {
  return region === 'all' || item.country === region
}

function matchesDays(item: PublicItinerary, days: ItineraryDaysFilter): boolean {
  if (days === 'all') return true
  if (days === '5+') return item.daysCount >= 5
  return item.daysCount === days
}

function matchesKind(item: PublicItinerary, kind: ItineraryKindFilter): boolean {
  if (kind === 'all') return true
  if (kind === 'daytrip') return isDayTripItinerary(item)
  return item.routeKind === kind
}

function matchesScene(item: PublicItinerary, scene: ItineraryFilters['scene']): boolean {
  return scene === 'all' || itineraryScenes(item).has(scene)
}

export function filterItineraries(
  list: PublicItinerary[],
  filters: ItineraryFilters
): PublicItinerary[] {
  return list.filter(
    (item) =>
      matchesRegion(item, filters.region) &&
      matchesDays(item, filters.days) &&
      matchesKind(item, filters.kind) &&
      matchesScene(item, filters.scene ?? 'all')
  )
}

/**
 * 每個維度的選項與數量。數量是「其他維度照目前選擇、這個維度換成該選項」
 * 的結果數（faceted count），所以數量為 0 的選項按下去必定是空清單，
 * UI 會把它停用，不讓使用者點進死路。
 */
export function itineraryFilterOptions(
  list: PublicItinerary[],
  filters: ItineraryFilters
): {
  region: FilterOption<string>[]
  days: FilterOption<ItineraryDaysFilter>[]
  kind: FilterOption<ItineraryKindFilter>[]
  scene: FilterOption<ItinerarySceneId>[]
} {
  const countWith = (patch: Partial<ItineraryFilters>) =>
    filterItineraries(list, { ...filters, ...patch }).length

  // 地區選項由資料推導：實際出現過的國家，依份數多到少、同數依名稱
  const regionCounts = new Map<string, number>()
  for (const item of list) {
    if (item.country) regionCounts.set(item.country, (regionCounts.get(item.country) || 0) + 1)
  }
  const regions = [...regionCounts.keys()].sort(
    (a, b) => (regionCounts.get(b) || 0) - (regionCounts.get(a) || 0) || a.localeCompare(b, 'zh-Hant')
  )

  return {
    region: [
      { id: 'all', label: '全部地區', count: countWith({ region: 'all' }) },
      ...regions.map((region) => ({
        id: region,
        label: region,
        count: countWith({ region })
      }))
    ],
    days: [
      { id: 'all', label: '不限', count: countWith({ days: 'all' }) },
      { id: 1, label: '1天', count: countWith({ days: 1 }) },
      { id: 2, label: '2天', count: countWith({ days: 2 }) },
      { id: 3, label: '3天', count: countWith({ days: 3 }) },
      { id: 4, label: '4天', count: countWith({ days: 4 }) },
      { id: '5+', label: '5天以上', count: countWith({ days: '5+' }) }
    ],
    kind: [
      { id: 'all', label: '全部類型', count: countWith({ kind: 'all' }) },
      { id: 'daytrip', label: '一日遊', count: countWith({ kind: 'daytrip' }) },
      { id: 'pass', label: 'Pass 路線', count: countWith({ kind: 'pass' }) }
    ],
    scene: ITINERARY_SCENES.map((s) => ({ id: s.id, label: s.label, count: countWith({ scene: s.id }) }))
  }
}

export function hasActiveItineraryFilters(filters: ItineraryFilters): boolean {
  return filters.region !== 'all' || filters.days !== 'all' || filters.kind !== 'all' || (filters.scene ?? 'all') !== 'all'
}
