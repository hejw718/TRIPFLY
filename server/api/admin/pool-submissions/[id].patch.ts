import { requireAdmin } from '~/server/utils/adminModeration'
import {
  readPoolSubmissions,
  writePoolSubmissions,
  type PoolSubmissionStatus
} from '~/server/utils/poolSubmissionsStore'

// 管理後台：核准／退回／刪除景點餐廳投稿
export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const id = String(getRouterParam(event, 'id') || '').trim()
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: '缺少投稿 ID。' })
  }

  const body = await readBody<{ status?: PoolSubmissionStatus; delete?: boolean }>(event).catch(() => null)
  const list = await readPoolSubmissions(event)
  const idx = list.findIndex((item) => item.id === id)
  if (idx === -1) {
    throw createError({ statusCode: 404, statusMessage: '找不到這筆投稿。' })
  }

  if (body?.delete) {
    const next = list.filter((item) => item.id !== id)
    await writePoolSubmissions(event, next)
    return { ok: true, deleted: true }
  }

  const status = body?.status
  if (status !== 'approved' && status !== 'rejected' && status !== 'pending') {
    throw createError({ statusCode: 400, statusMessage: '無效的審核狀態。' })
  }

  const updated = {
    ...list[idx],
    status,
    reviewedAt: new Date().toISOString(),
    reviewedBy: admin.email || admin.name || 'admin'
  }
  const next = [...list]
  next[idx] = updated
  await writePoolSubmissions(event, next)
  return { ok: true, item: updated }
})
