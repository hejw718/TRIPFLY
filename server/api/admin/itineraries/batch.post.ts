import { requireAdminAuth } from '~/server/utils/adminAuth'
import {
  deleteCommunityItinerary,
  updateCommunityItinerary
} from '~/server/utils/communityStore'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'

export default defineEventHandler(async (event) => {
  await requireAdminAuth(event)
  const body = await readBodyOrEmpty<{
    action?: 'publish' | 'hide' | 'delete'
    slugs?: string[]
  }>(event)

  const action = body.action
  const slugs = Array.isArray(body.slugs)
    ? body.slugs.map((s) => String(s || '').trim()).filter(Boolean)
    : []

  if (!action || !['publish', 'hide', 'delete'].includes(action) || slugs.length === 0) {
    throw createError({ statusCode: 400, statusMessage: '請先勾選至少一筆行程再執行批次操作。' })
  }

  let affected = 0
  for (const slug of slugs) {
    if (action === 'delete') {
      const ok = await deleteCommunityItinerary(slug, event)
      if (ok) affected += 1
    } else {
      const updated = await updateCommunityItinerary(
        slug,
        { hidden: action === 'hide' },
        event
      )
      if (updated) affected += 1
    }
  }

  return { ok: true, action, affected }
})
