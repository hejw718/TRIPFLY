import { requireAdminAuth } from '~/server/utils/adminAuth'
import { readSiteSettings } from '~/server/utils/adminSettingsStore'

export default defineEventHandler(async (event) => {
  await requireAdminAuth(event)
  const settings = await readSiteSettings(event)
  return { settings }
})
