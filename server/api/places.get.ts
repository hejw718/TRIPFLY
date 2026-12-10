import { PLACES } from '~/data/places'
import type { CityId } from '~/types/travel'

// 標準化地點查詢 API（MVP 讀取本地快取庫，日後可無痛切換至 PostgreSQL / Google Places 快取）
export default defineEventHandler((event) => {
  const query = getQuery(event)
  const city = typeof query.city === 'string' ? (query.city as CityId) : undefined
  const keyword = typeof query.q === 'string' ? query.q.trim() : ''

  let result = PLACES
  if (city) {
    result = result.filter((p) => p.cityId === city)
  }
  if (keyword) {
    result = result.filter(
      (p) =>
        p.name.includes(keyword) ||
        p.category.includes(keyword) ||
        p.tags.some((t) => t.includes(keyword))
    )
  }

  return {
    total: result.length,
    items: result
  }
})
