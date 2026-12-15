import { createError, defineEventHandler } from 'h3'
import { getSessionUser, setUserTickets } from '~/server/utils/authSession'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'

// 存個人票券到自己帳號（不進共享行程，同行的人看不到）
export default defineEventHandler(async (event) => {
  const user = await getSessionUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: '請先登入。' })
  const body = await readBodyOrEmpty<{ tripId?: string; tickets?: Record<string, { source?: string; link?: string }> }>(event)
  const tripId = String(body.tripId || '').slice(0, 80)
  if (!tripId) throw createError({ statusCode: 400, statusMessage: '缺少行程編號。' })
  await setUserTickets(event, user.sub, tripId, body.tickets || {})
  return { ok: true }
})
