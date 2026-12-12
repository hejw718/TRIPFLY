import { createError, defineEventHandler, getQuery } from 'h3'
import { getSessionUser, getUserTickets } from '~/server/utils/authSession'

// 讀自己帳號存的個人票券（購買來源／憑證連結），未登入回 401
export default defineEventHandler(async (event) => {
  const user = await getSessionUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: '請先登入。' })
  const tripId = String(getQuery(event).tripId || '').slice(0, 80)
  if (!tripId) throw createError({ statusCode: 400, statusMessage: '缺少行程編號。' })
  return { tickets: await getUserTickets(event, user.sub, tripId) }
})
