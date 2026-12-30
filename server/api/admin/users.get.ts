import { requireAdminAuth } from '~/server/utils/adminAuth'
import { listAdminUsers, toPublicAdminUser } from '~/server/utils/adminUsersStore'

export default defineEventHandler(async (event) => {
  await requireAdminAuth(event, { requireAdminRole: true })
  const list = await listAdminUsers(event)
  return {
    users: list.map(toPublicAdminUser)
  }
})
