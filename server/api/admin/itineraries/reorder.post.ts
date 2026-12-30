import { requireAdminAuth } from '~/server/utils/adminAuth'
import { saveItineraryOrder } from '~/server/utils/communityStore'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'

export default defineEventHandler(async (event) => {
  await requireAdminAuth(event)
  const body = await readBodyOrEmpty<{ slugs?: string[] }>(event)
  const slugs = Array.isArray(body.slugs)
    ? body.slugs.map((s) => String(s || '').trim()).filter(Boolean)
    : []
  if (slugs.length === 0) {
    throw createError({ statusCode: 400, statusMessage: '排序資料不可為空。' })
  }
  await saveItineraryOrder(slugs, event)
  return { ok: true, count: slugs.length }
})
