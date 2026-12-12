import type { PublicItinerary } from '~/types/travel'

/**
 * 行程攻略篩選的三個獨立維度（首頁與 /itinerary 共用）：
 * - 來源：全部 / 精選攻略（站方）/ 旅人分享（社群投稿）
 * - 地區：全部地區 / 資料裡實際出現的國家
 * - 天數：不限 / 1天 / 2天 / 3天 / 4天 / 5天以上
 * 三者以 AND 組合，不再把「旅人分享」混進地區裡。
 */
export type ItinerarySourceFilter = 'all' | 'featured' | 'community'
export type ItineraryDaysFilter = 'all' | 1 | 2 | 3 | 4 | '5+'

export interface ItineraryFilters {
  source: ItinerarySourceFilter
  /** 'all' 或國家名（如「韓國」） */
  region: string
  days: ItineraryDaysFilter
}

export const DEFAULT_ITINERARY_FILTERS: ItineraryFilters = {
  source: 'all',
  region: 'all',
  days: 'all'
}

export interface FilterOption<T extends string | number> {
  id: T
  label: string
  /** 套用其他維度篩選後，選這個選項會剩幾份 */
  count: number
}

function matchesSource(item: PublicItinerary, source: ItinerarySourceFilter): boolean {
  if (source === 'community') return Boolean(item.isCommunity)
  if (source === 'featured') return !item.isCommunity
  return true
}

function matchesRegion(item: PublicItinerary, region: string): boolean {
  return region === 'all' || item.country === region
}

function matchesDays(item: PublicItinerary, days: ItineraryDaysFilter): boolean {
  if (days === 'all') return true
  if (days === '5+') return item.daysCount >= 5
  return item.daysCount === days
}

export function filterItineraries(
  list: PublicItinerary[],
  filters: ItineraryFilters
): PublicItinerary[] {
  return list.filter(
    (item) =>
      matchesSource(item, filters.source) &&
      matchesRegion(item, filters.region) &&
      matchesDays(item, filters.days)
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
  source: FilterOption<ItinerarySourceFilter>[]
  region: FilterOption<string>[]
  days: FilterOption<ItineraryDaysFilter>[]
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
    source: [
      { id: 'all', label: '全部', count: countWith({ source: 'all' }) },
      { id: 'featured', label: '編輯分享', count: countWith({ source: 'featured' }) },
      { id: 'community', label: '旅人分享', count: countWith({ source: 'community' }) }
    ],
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
    ]
  }
}

export function hasActiveItineraryFilters(filters: ItineraryFilters): boolean {
  return filters.source !== 'all' || filters.region !== 'all' || filters.days !== 'all'
}
