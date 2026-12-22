import { createError, defineEventHandler, getRouterParam } from 'h3'
import { getSessionUser } from '~/server/utils/authSession'
import { isAdminUser } from '~/server/utils/adminModeration'
import {
  deleteCommunityItinerary,
  readCommunityItineraries,
  rememberUnpublishedCarry,
} from '~/server/utils/communityStore'

// 下架公開分享的行程：發布者本人，或站方管理員（最高權限，任何一篇都可以）
export default defineEventHandler(async (event) => {
  const user = await getSessionUser(event)
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: '請先登入，才能下架你公開分享的行程。' })
  }
  const slug = getRouterParam(event, 'slug') || ''
  const list = await readCommunityItineraries(event)
  const item = list.find((i) => i.slug === slug)
  if (!item) {
    throw createError({ statusCode: 404, statusMessage: '找不到這篇公開行程，可能已經下架了。' })
  }
  if (!isAdminUser(event, user) && (!item.ownerUserId || item.ownerUserId !== user.sub)) {
    throw createError({ statusCode: 403, statusMessage: '這篇不是你發布的，不能下架。' })
  }
  // 站方設定（Pass 路線、站方上稿…）先記下來，同一份行程重新公開時還原
  await rememberUnpublishedCarry(item, event)
  const deleted = await deleteCommunityItinerary(slug, event)
  if (!deleted) {
    throw createError({ statusCode: 503, statusMessage: '下架失敗，請稍後再試一次。' })
  }
  return { ok: true, slug }
})
