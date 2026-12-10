import type { PlannerState } from '~/types/travel'
import { updateCloudTrip } from '~/server/utils/tripStore'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({
      statusCode: 400,
      statusMessage: '缺少行程代碼。',
    })
  }

  const body = await readBody<{
    editKey?: string
    version?: number
    plan?: PlannerState
  }>(event)

  if (!body?.plan || !Array.isArray(body.plan.days)) {
    throw createError({
      statusCode: 400,
      statusMessage: '行程資料格式不正確。',
    })
  }

  const result = await updateCloudTrip(
    id,
    body.editKey || '',
    body.version,
    body.plan,
    event,
  )

  if (result.status === 'not_found') {
    throw createError({
      statusCode: 404,
      statusMessage: '找不到這份雲端行程。',
    })
  }
  if (result.status === 'forbidden') {
    throw createError({
      statusCode: 403,
      statusMessage: '共編金鑰無效，無法儲存變更。',
    })
  }
  if (result.status === 'conflict') {
    setResponseStatus(event, 409)
    return {
      conflict: true,
      message: '旅伴剛剛更新了這份行程，請先同步最新版本。',
      latest: result.latest,
    }
  }

  return {
    conflict: false,
    trip: result.trip,
  }
})
