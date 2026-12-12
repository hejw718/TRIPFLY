import { createError, defineEventHandler, readBody } from 'h3'
import { addPendingTripClaim } from '~/server/utils/authSession'
import { verifyCloudTripEditKey } from '~/server/utils/tripStore'

// 持有編輯金鑰＝行程所有者證明；指定 email 後，該帳號下次登入自動把行程綁進我的行程。
export default defineEventHandler(async (event) => {
  const body = (await readBody<{ id?: string; editKey?: string; email?: string }>(event).catch(() => ({}))) || {}
  const id = String(body.id || '').trim()
  const editKey = String(body.editKey || '').trim()
  const email = String(body.email || '').trim().toLowerCase()
  if (!/^[a-z0-9_-]{4,40}$/i.test(id) || !editKey || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createError({ statusCode: 400, statusMessage: '參數不正確' })
  }
  const trip = await verifyCloudTripEditKey(id, editKey, event)
  if (!trip) {
    throw createError({ statusCode: 403, statusMessage: '編輯金鑰不正確' })
  }
  const plan: any = trip.plan
  const days = Array.isArray(plan.days) ? plan.days : []
  await addPendingTripClaim(event, email, {
    id: trip.id,
    editKey,
    title: String(plan.title || '未命名行程').slice(0, 80),
    cityId: String(plan.cityId || 'busan').slice(0, 32),
    daysCount: Math.max(1, days.length),
    stopsCount: days.reduce((sum: number, day: any) => sum + (Array.isArray(day?.stops) ? day.stops.length : 0), 0),
    startDate: typeof plan.startDate === 'string' ? plan.startDate.slice(0, 16) : undefined,
    updatedAt: new Date().toISOString(),
  })
  return { ok: true, pending: true }
})
