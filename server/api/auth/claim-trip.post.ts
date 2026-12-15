import { createError, defineEventHandler } from 'h3'
import { addPendingTripClaim } from '~/server/utils/authSession'
import { buildClaimRecord } from '~/server/utils/tripClaim'
import { verifyCloudTripEditKey } from '~/server/utils/tripStore'
import { enforceRateLimit } from '~/server/utils/rateLimit'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'

// 持有編輯金鑰＝行程所有者證明；指定 email 後，該帳號下次登入自動把行程綁進我的行程。
export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'claim-trip', 10, 10 * 60 * 1000)
  const body = await readBodyOrEmpty<{ id?: string; editKey?: string; email?: string }>(event)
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
  await addPendingTripClaim(event, email, buildClaimRecord(trip.id, editKey, trip.plan))
  return { ok: true, pending: true }
})
