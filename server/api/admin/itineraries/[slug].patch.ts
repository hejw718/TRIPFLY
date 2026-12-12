import { requireAdmin, isNicknameBlocked } from '~/server/utils/adminModeration'
import { updateCommunityItinerary } from '~/server/utils/communityStore'
import { checkNicknameModeration } from '~/server/utils/contentModeration'

// 管理員改暱稱（rename）或隱藏／顯示（hide）一篇投稿
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const slug = getRouterParam(event, 'slug') || ''
  const body = await readBody<{ authorName?: string; hidden?: boolean }>(event)
  const patch: { authorName?: string; hidden?: boolean } = {}

  if (typeof body?.authorName === 'string') {
    const authorName = body.authorName.replace(/\s+/g, ' ').trim().slice(0, 20)
    if (!authorName) {
      throw createError({ statusCode: 400, statusMessage: '暱稱不可空白。' })
    }
    const check = checkNicknameModeration(authorName)
    if (!check.ok) {
      throw createError({ statusCode: 400, statusMessage: check.reason || '暱稱不合適。' })
    }
    if (await isNicknameBlocked(event, authorName)) {
      throw createError({ statusCode: 400, statusMessage: '這個暱稱在封鎖名單裡，請先解除封鎖或換一個。' })
    }
    patch.authorName = authorName
  }
  if (typeof body?.hidden === 'boolean') patch.hidden = body.hidden
  if (!Object.keys(patch).length) {
    throw createError({ statusCode: 400, statusMessage: '沒有要修改的內容。' })
  }

  const updated = await updateCommunityItinerary(slug, patch, event)
  if (!updated) {
    throw createError({ statusCode: 404, statusMessage: '找不到這篇公開行程，可能已經下架了。' })
  }
  return {
    ok: true,
    slug,
    authorName: updated.authorName || '',
    hidden: Boolean(updated.hidden),
  }
})
