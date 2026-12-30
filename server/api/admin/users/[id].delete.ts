import { requireAdminAuth } from '~/server/utils/adminAuth'
import { deleteAdminUser } from '~/server/utils/adminUsersStore'

export default defineEventHandler(async (event) => {
  const actor = await requireAdminAuth(event, { requireAdminRole: true })
  const id = String(getRouterParam(event, 'id') || '').trim()
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: '缺少帳號編號。' })
  }
  await deleteAdminUser(event, id, actor.id)
  return { ok: true }
})
