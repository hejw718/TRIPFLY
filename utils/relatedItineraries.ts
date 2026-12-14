/**
 * 攻略頁「更多行程攻略」：同城市優先，再來同國家，其他照原本順序補；限制數量，不把整個清單倒出來。
 */
export function pickRelatedItineraries<T extends { slug: string; cityId: string; country: string }>(
  all: T[],
  current: { slug: string; cityId: string; country: string },
  limit = 3,
): T[] {
  const rank = (item: T) => (item.cityId === current.cityId ? 0 : item.country === current.country ? 1 : 2)
  return all
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.slug !== current.slug)
    .sort((a, b) => rank(a.item) - rank(b.item) || a.index - b.index)
    .slice(0, limit)
    .map(({ item }) => item)
}
