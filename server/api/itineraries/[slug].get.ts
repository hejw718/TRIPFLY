import { findPublicItineraryBySlug, stripOwnerUserId } from '~/server/utils/communityStore'

// 依 slug 取得單篇公開行程（同時支援站方精選與旅人投稿）
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const slug = getRouterParam(event, 'slug') || ''
  const item = await findPublicItineraryBySlug(slug, event)
  if (!item) {
    throw createError({ statusCode: 404, statusMessage: '找不到對應的公開行程' })
  }
  return stripOwnerUserId(item)
})
