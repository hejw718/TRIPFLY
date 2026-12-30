import { PLACE_FIELDS } from '~/config/adminSchema'
import { requireAdminAuth } from '~/server/utils/adminAuth'
import {
  readPoolSubmissions,
  writePoolSubmissions,
  type PoolSubmission,
  type PoolSubmissionKind,
  type PoolSubmissionStatus
} from '~/server/utils/poolSubmissionsStore'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'
import { pickDefaultLocaleText, validateAdminSchema } from '~/utils/adminValidation'
import { allPoolPlaces, poolCities } from '~/utils/poolBrowse'

export default defineEventHandler(async (event) => {
  const actor = await requireAdminAuth(event)
  const id = String(getRouterParam(event, 'id') || '').trim()
  const body = await readBodyOrEmpty<Record<string, unknown>>(event)

  const list = await readPoolSubmissions(event)
  const idx = list.findIndex((item) => item.id === id)
  if (idx === -1) {
    throw createError({ statusCode: 404, statusMessage: '找不到指定的地點資料。' })
  }
  const existing = list[idx]!

  // 允許列表頁快速切換狀態（僅傳 status），或編輯頁完整送出表單
  const keys = Object.keys(body)
  if (keys.length === 1 && keys[0] === 'status') {
    const status = String(body.status || '') as PoolSubmissionStatus
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      throw createError({ statusCode: 400, statusMessage: '狀態選項無效，請重新選擇。' })
    }
    const now = new Date().toISOString()
    const updated: PoolSubmission = {
      ...existing,
      status,
      updatedAt: now,
      reviewedAt: now,
      reviewedBy: actor.email
    }
    const next = [...list]
    next[idx] = updated
    await writePoolSubmissions(event, next)
    return { ok: true, item: updated }
  }

  const { valid, errors } = validateAdminSchema(PLACE_FIELDS, body)
  if (!valid) {
    const firstMsg = Object.values(errors)[0] || '欄位格式有誤，請檢查後再儲存。'
    throw createError({ statusCode: 400, statusMessage: firstMsg, data: { errors } })
  }

  const citySlug = String(body.citySlug || existing.citySlug).trim()
  const city = poolCities(allPoolPlaces()).find((c) => c.slug === citySlug)
  if (!city) {
    throw createError({ statusCode: 400, statusMessage: '所選城市無效，請重新選擇。' })
  }

  const now = new Date().toISOString()
  const updated: PoolSubmission = {
    ...existing,
    citySlug: city.slug,
    cityName: city.cityName,
    name: pickDefaultLocaleText(body.name).trim(),
    kind: String(body.kind) as PoolSubmissionKind,
    station: String(body.station || '').trim() || undefined,
    mapUrl: String(body.mapUrl || '').trim() || undefined,
    reason: pickDefaultLocaleText(body.reason).trim(),
    authorName: String(body.authorName || '').trim() || undefined,
    photoDataUrl: String(body.photoDataUrl || '').trim() || undefined,
    status: String(body.status) as PoolSubmissionStatus,
    updatedAt: now,
    reviewedAt: now,
    reviewedBy: actor.email
  }

  const next = [...list]
  next[idx] = updated
  await writePoolSubmissions(event, next)
  return { ok: true, item: updated }
})
