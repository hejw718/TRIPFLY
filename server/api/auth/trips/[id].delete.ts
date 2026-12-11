import { createError, defineEventHandler, getRouterParam } from 'h3'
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
  const trips = await removeUserTripRecord(event, user.sub, tripId)
  return { ok: true, trips }
})
