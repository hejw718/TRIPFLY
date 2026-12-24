import { createError, defineEventHandler } from 'h3'
import {
  getSessionUser,
  upsertUserTripRecord,
  type UserTripRecord,
} from '~/server/utils/authSession'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'

export default defineEventHandler(async (event) => {
  const user = await getSessionUser(event)
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: '尚未登入' })
  }

  const body = await readBodyOrEmpty<Partial<UserTripRecord>>(event)
  const id = String(body.id || '').trim()
  if (!id || !/^[a-z0-9_-]{4,40}$/i.test(id)) {
    throw createError({ statusCode: 400, statusMessage: '無效的行程 ID' })
  }

  const record: UserTripRecord = {
    id,
    editKey: typeof body.editKey === 'string' && body.editKey.trim() ? body.editKey.trim().slice(0, 64) : undefined,
    title: String(body.title || '未命名行程').trim().slice(0, 80),
    cityId: String(body.cityId || 'busan').trim().slice(0, 32),
    daysCount: Math.max(1, Math.min(30, Number(body.daysCount) || 1)),
    stopsCount: Math.max(0, Math.min(300, Number(body.stopsCount) || 0)),
    startDate: typeof body.startDate === 'string' ? body.startDate.trim().slice(0, 16) : undefined,
    substantive: body.substantive === true ? true : undefined,
    // 編輯時間以行程本身為準（前端帶 state.updatedAt）；沒帶或不合理才用現在
    updatedAt: (() => {
      const t = typeof body.updatedAt === 'string' ? Date.parse(body.updatedAt) : NaN
      return Number.isFinite(t) && t <= Date.now() + 60_000 ? new Date(t).toISOString() : new Date().toISOString()
    })(),
  }

  // restore：使用者用共編連結重新打開等明確動作，才把移除過的行程加回帳號
  const { trips, skipped } = await upsertUserTripRecord(event, user.sub, record, {
    restore: (body as { restore?: unknown }).restore === true,
  })
  return { ok: true, trips, skipped: skipped || undefined }
})
