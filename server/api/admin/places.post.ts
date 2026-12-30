import { PLACE_FIELDS } from '~/config/adminSchema'
import { requireAdminAuth } from '~/server/utils/adminAuth'
import {
  createSubmissionId,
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
  const body = await readBodyOrEmpty<Record<string, unknown>>(event)

  const { valid, errors } = validateAdminSchema(PLACE_FIELDS, body)
  if (!valid) {
    const firstMsg = Object.values(errors)[0] || '欄位格式有誤，請檢查後再送出。'
    throw createError({ statusCode: 400, statusMessage: firstMsg, data: { errors } })
  }

  const citySlug = String(body.citySlug || '').trim()
  const cities = poolCities(allPoolPlaces())
  const city = cities.find((c) => c.slug === citySlug)
  if (!city) {
    throw createError({ statusCode: 400, statusMessage: '所選城市無效，請重新選擇。' })
  }

  const now = new Date().toISOString()
  const item: PoolSubmission = {
    id: createSubmissionId(),
    citySlug: city.slug,
    cityName: city.cityName,
    name: pickDefaultLocaleText(body.name).trim(),
    kind: String(body.kind) as PoolSubmissionKind,
    station: String(body.station || '').trim() || undefined,
    mapUrl: String(body.mapUrl || '').trim() || undefined,
    reason: pickDefaultLocaleText(body.reason).trim(),
    authorName: String(body.authorName || '').trim() || undefined,
    photoDataUrl: String(body.photoDataUrl || '').trim() || undefined,
    status: (String(body.status || 'approved') as PoolSubmissionStatus),
    createdAt: now,
    updatedAt: now,
    reviewedAt: now,
    reviewedBy: actor.email
  }

  const list = await readPoolSubmissions(event)
  await writePoolSubmissions(event, [item, ...list])

  return { ok: true, item }
})
