import { PLACES } from '~/data/places'
import { getRecommendedPoolPlaces } from '~/data/recommendedPlaces'
import type { Place } from '~/types/travel'

export type PoolKind = 'all' | 'spot' | 'restaurant'

/** 池子頁的站點：內建城市與推薦池統一成 poolSlug（路由）＋ poolCityName（顯示名），
 *  不把「橫濱」這種城市名塞進 cityId 假裝是內建 CityId。 */
export type PoolPlace = Omit<Place, 'cityId'> & {
  poolSlug: string
  poolCityName: string
}

export interface PoolCity {
  slug: string
  cityName: string
  country: string
  total: number
  restaurants: number
  /** 有標查證日期的站數（SEO 文案與誠實標示用，不假裝全部查過） */
  checked: number
  /** 最近一次查證日期，sitemap lastmod 用 */
  latestCheckedAt: string
}

const BUILTIN_LABELS: Record<string, string> = {
  busan: '釜山',
  seoul: '首爾',
  kansai: '京阪神',
  tokyo: '東京',
  okinawa: '沖繩',
  shikoku: '四國',
  jeju: '濟州島',
  hokkaido: '北海道'
}

/** 內建城市池＋推薦池（名古屋、橫濱、福岡等自訂目的地池），id 重複以內建為準 */
export function allPoolPlaces(): PoolPlace[] {
  const builtin: PoolPlace[] = PLACES.map((p) => ({
    ...p,
    poolSlug: p.cityId,
    poolCityName: BUILTIN_LABELS[p.cityId] || p.cityName
  }))
  const builtinIds = new Set(builtin.map((p) => p.id))
  return [...builtin, ...getRecommendedPoolPlaces().filter((p) => !builtinIds.has(p.id))]
}

export function isPoolRestaurant(place: PoolPlace): boolean {
  return place.category === '知名餐廳'
}

/** 城市清單依站數由多到少（以前是資料插入順序，等於隨機） */
export function poolCities(places: PoolPlace[]): PoolCity[] {
  const map = new Map<string, PoolCity>()
  for (const p of places) {
    const entry = map.get(p.poolSlug) || {
      slug: p.poolSlug,
      cityName: p.poolCityName,
      country: p.country,
      total: 0,
      restaurants: 0,
      checked: 0,
      latestCheckedAt: ''
    }
    entry.total += 1
    if (isPoolRestaurant(p)) entry.restaurants += 1
    if (p.checkedAt) {
      entry.checked += 1
      if (p.checkedAt > entry.latestCheckedAt) entry.latestCheckedAt = p.checkedAt
    }
    map.set(p.poolSlug, entry)
  }
  return [...map.values()].sort(
    (a, b) => b.total - a.total || a.cityName.localeCompare(b.cityName, 'zh-Hant')
  )
}

export function filterPool(
  places: PoolPlace[],
  opts: { slug: string; kind: PoolKind; query: string; newestFirst?: boolean }
): PoolPlace[] {
  const q = opts.query.trim().toLowerCase()
  const rows = places.filter((p) => {
    if (p.poolSlug !== opts.slug) return false
    if (opts.kind === 'restaurant' && !isPoolRestaurant(p)) return false
    if (opts.kind === 'spot' && isPoolRestaurant(p)) return false
    if (!q) return true
    // 卡片上看得到的都要搜得到：車站、城市名也進搜尋範圍
    const hay = [
      p.name,
      p.localName || '',
      p.summary,
      p.tips || '',
      p.category,
      p.nearestStation || '',
      p.cityName,
      ...p.tags
    ]
      .join(' ')
      .toLowerCase()
    return hay.includes(q)
  })
  if (opts.newestFirst) {
    return [...rows].sort((a, b) => (b.checkedAt || '').localeCompare(a.checkedAt || ''))
  }
  return rows
}

/** 舊網址 ?city=橫濱／?city=tokyo 轉新 slug；找不到回 null */
export function resolvePoolSlug(places: PoolPlace[], raw: string): string | null {
  const q = raw.trim()
  if (!q) return null
  const hit = places.find(
    (p) => p.poolSlug === q || p.poolCityName === q || p.cityName === q
  )
  return hit?.poolSlug || null
}
