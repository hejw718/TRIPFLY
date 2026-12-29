import { requireAdmin } from '~/server/utils/adminModeration'
import { readPoolSubmissions } from '~/server/utils/poolSubmissionsStore'

// 管理後台：讀取所有景點餐廳投稿（待審核優先，其餘依最新時間排）
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const list = await readPoolSubmissions(event)
  const rank = { pending: 0, approved: 1, rejected: 2 } as const
  const sorted = [...list].sort(
    (a, b) => rank[a.status] - rank[b.status] || b.createdAt.localeCompare(a.createdAt)
  )
  return { items: sorted }
})
