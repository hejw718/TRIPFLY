import { getAuthenticatedAdmin } from '~/server/utils/adminAuth'

export default defineEventHandler(async (event) => {
  const user = await getAuthenticatedAdmin(event)
  return { user }
})
