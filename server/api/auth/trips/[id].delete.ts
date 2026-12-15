import { createError, defineEventHandler, getQuery, getRouterParam } from 'h3'
import { getSessionUser, removeUserTripRecord } from '~/server/utils/authSession'

export default defineEventHandler(async (event) => {
  const user = await getSessionUser(event)
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: '尚未登入' })
  }
  const tripId = String(getRouterParam(event, 'id') || '').trim()
  if (!tripId) {
    throw createError({ statusCode: 400, statusMessage: '缺少行程 ID' })
  }
  // remember=1：使用者主動「從我的行程移除」，記下來避免別台裝置自動同步加回；空白草稿清理不帶
  const remember = getQuery(event).remember === '1'
  const trips = await removeUserTripRecord(event, user.sub, tripId, { remember })
  return { ok: true, trips }
})
