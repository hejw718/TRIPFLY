import { getCloudTrip } from '~/server/utils/tripStore'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({
      statusCode: 400,
      statusMessage: '缺少行程代碼。',
    })
  }

  const trip = await getCloudTrip(id, event)
  if (!trip) {
    throw createError({
      statusCode: 404,
      statusMessage: '找不到這份雲端行程，請確認分享連結是否正確。',
    })
  }

  return trip
})
