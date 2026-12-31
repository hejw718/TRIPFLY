import { requireAdminAuth } from '~/server/utils/adminAuth'
import { listShortLinks } from '~/server/utils/shortLinkStore'

export default defineEventHandler(async (event) => {
  await requireAdminAuth(event)
  const items = await listShortLinks(event)
  return { items }
})
