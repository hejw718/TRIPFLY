import type { Place } from '~/types/travel'

export type PoolKind = 'all' | 'spot' | 'restaurant'

export interface PoolCity {
  cityId: string
  cityName: string
  country: string
  total: number
  restaurants: number
}

export function isPoolRestaurant(place: Place): boolean {
  return place.category === '知名餐廳'
}

export function poolCities(places: Place[]): PoolCity[] {
  const map = new Map<string, PoolCity>()
  for (const p of places) {
    const entry = map.get(p.cityId) || {
      cityId: p.cityId,
      cityName: p.cityName,
      country: p.country,
      total: 0,
      restaurants: 0
    }
    entry.total += 1
    if (isPoolRestaurant(p)) entry.restaurants += 1
    map.set(p.cityId, entry)
  }
  return [...map.values()]
}

export function filterPool(
  places: Place[],
  opts: { cityId: string; kind: PoolKind; query: string; newestFirst?: boolean }
): Place[] {
  const q = opts.query.trim().toLowerCase()
  const rows = places.filter((p) => {
    if (p.cityId !== opts.cityId) return false
    if (opts.kind === 'restaurant' && !isPoolRestaurant(p)) return false
    if (opts.kind === 'spot' && isPoolRestaurant(p)) return false
    if (!q) return true
    const hay = [p.name, p.localName || '', p.summary, p.tips || '', p.category, ...p.tags]
      .join(' ')
      .toLowerCase()
    return hay.includes(q)
  })
  if (opts.newestFirst) {
    return [...rows].sort((a, b) => (b.checkedAt || '').localeCompare(a.checkedAt || ''))
  }
  return rows
}
