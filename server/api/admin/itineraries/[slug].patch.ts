import { requireAdmin, isNicknameBlocked } from '~/server/utils/adminModeration'
import { readCommunityItineraries, updateCommunityItinerary } from '~/server/utils/communityStore'
import { checkNicknameModeration } from '~/server/utils/contentModeration'
import { hasEditorialFaqs, sanitizeEditorialPatch } from '~/utils/editorialItinerary'

// 管理員改暱稱、隱藏／顯示，以及站方上稿設定（站方上稿、Pass 路線、說明、常見問題）
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const slug = getRouterParam(event, 'slug') || ''
  const { patch, error } = sanitizeEditorialPatch(await readBody(event))
  if (error) throw createError({ statusCode: 400, statusMessage: error })

  const current = (await readCommunityItineraries(event)).find((item) => item.slug === slug)
  if (!current) {
    throw createError({ statusCode: 404, statusMessage: '找不到這篇公開行程，可能已經下架了。' })
  }
  const willBeEditorial = patch.editorial ?? Boolean(current.editorial)

  if (patch.authorName !== undefined) {
    const check = checkNicknameModeration(patch.authorName, { allowReserved: willBeEditorial })
    if (!check.ok) {
      throw createError({
        statusCode: 400,
        statusMessage: willBeEditorial
          ? check.reason || '暱稱不合適。'
          : `${check.reason || '暱稱不合適。'}（要用站方名稱，請先勾「站方上稿」）`,
      })
    }
    if (await isNicknameBlocked(event, patch.authorName)) {
      throw createError({ statusCode: 400, statusMessage: '這個暱稱在封鎖名單裡，請先解除封鎖或換一個。' })
    }
  }
  // 取消站方上稿時，站方名稱不能留著冒充站方
  if (patch.editorial === false) {
    const name = patch.authorName ?? current.authorName ?? ''
    if (!checkNicknameModeration(name).ok) {
      throw createError({
        statusCode: 400,
        statusMessage: '取消站方上稿前，請先把作者名稱改成一般暱稱。',
      })
    }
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
    editorial: Boolean(updated.editorial),
    routeKind: updated.routeKind || null,
    authorBio: updated.authorBio || '',
    faqs: hasEditorialFaqs(updated.faqs) ? updated.faqs : [],
    coverImageUrl: updated.coverImageUrl || '',
  }
})
