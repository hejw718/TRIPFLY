import type { PlannerState } from '~/types/travel'
import { createCloudTrip } from '~/server/utils/tripStore'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ plan?: PlannerState }>(event)
  if (!body?.plan || !Array.isArray(body.plan.days)) {
    throw createError({
      statusCode: 400,
      statusMessage: '請提供有效的行程資料再建立雲端分享。',
    })
  }

  const { record, storageMode } = await createCloudTrip(body.plan, event)
  return {
    id: record.id,
    editKey: record.editKey,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    storageMode,
  }
})
