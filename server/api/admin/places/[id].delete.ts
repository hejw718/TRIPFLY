import { requireAdminAuth } from '~/server/utils/adminAuth'
import { readPoolSubmissions, writePoolSubmissions } from '~/server/utils/poolSubmissionsStore'

export default defineEventHandler(async (event) => {
  await requireAdminAuth(event)
  const id = String(getRouterParam(event, 'id') || '').trim()
  const list = await readPoolSubmissions(event)
  const next = list.filter((item) => item.id !== id)
  if (next.length === list.length) {
    throw createError({ statusCode: 404, statusMessage: '找不到指定的地點資料。' })
  }
  await writePoolSubmissions(event, next)
  return { ok: true }
})
