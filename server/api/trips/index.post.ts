import type { PlannerState } from '~/types/travel'
import { checkSimpleRateLimit } from '~/server/utils/contentModeration'
import { createCloudTrip, validateAndSanitizePlan } from '~/server/utils/tripStore'

export default defineEventHandler(async (event) => {
  const allowed = await checkSimpleRateLimit(event, 'create-cloud-trip', 15, 10 * 60 * 1000)
  if (!allowed) {
    throw createError({
      statusCode: 429,
      statusMessage: '建立雲端行程次數過於頻繁，請稍候再試。',
    })
  }

  const body = await readBody<{ plan?: PlannerState }>(event)
  if (!body?.plan) {
    throw createError({
      statusCode: 400,
      statusMessage: '請提供有效的行程資料再建立雲端分享。',
    })
  }

  const checked = validateAndSanitizePlan(body.plan)
  if (!checked.ok || !checked.sanitized) {
    throw createError({
      statusCode: 400,
      statusMessage: checked.reason || '行程資料格式不正確。',
    })
  }

  const { record, storageMode } = await createCloudTrip(checked.sanitized, event)
  return {
    id: record.id,
    editKey: record.editKey,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    storageMode,
  }
})
