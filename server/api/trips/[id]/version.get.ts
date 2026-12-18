import { getCloudTrip } from '~/server/utils/tripStore'

// 只回版本號：規劃頁定期問「旅伴有沒有改過」，沒變就不用整份行程傳回來
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const id = getRouterParam(event, 'id') || ''
  const trip = id ? await getCloudTrip(id, event) : null
  if (!trip) {
    throw createError({ statusCode: 404, statusMessage: '找不到這份雲端行程。' })
  }
  return { version: trip.version, updatedAt: trip.updatedAt }
})
