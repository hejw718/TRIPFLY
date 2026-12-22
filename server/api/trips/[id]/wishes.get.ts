import { readTripWishes, requireTripEditor } from '~/server/utils/tripWishStore'
import { enforceRateLimit } from '~/server/utils/rateLimit'

// 許願池清單：只給拿得出共編金鑰的人（擁有者與共編旅伴）
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  enforceRateLimit(event, 'trip-wishes-read', 120, 60 * 1000)
  const id = await requireTripEditor(event)
  return { wishes: await readTripWishes(id, event) }
})
