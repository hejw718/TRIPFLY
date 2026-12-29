import { readPoolSubmissions } from '~/server/utils/poolSubmissionsStore'

// 公開讀取指定城市「已審核通過」的旅人投稿，供景點餐廳頁顯示
export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  const citySlug = String(q.city || '').trim().toLowerCase()
  const all = await readPoolSubmissions(event)
  const approved = all
    .filter((item) => item.status === 'approved' && (!citySlug || item.citySlug === citySlug))
    .slice(0, 100)
    .map((item) => ({
      id: item.id,
      citySlug: item.citySlug,
      cityName: item.cityName,
      name: item.name,
      kind: item.kind,
      station: item.station || '',
      mapUrl: item.mapUrl || '',
      reason: item.reason,
      authorName: item.authorName || '',
      photoDataUrl: item.photoDataUrl || '',
      createdAt: item.createdAt
    }))
  return { items: approved }
})
