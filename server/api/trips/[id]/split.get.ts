import { enforceRateLimit } from '~/server/utils/rateLimit'
import { readTripSplitLink } from '~/server/utils/splitBookStore'
import { requireTripEditor } from '~/server/utils/tripWishStore'

// 行程掛的分帳本：只給拿得出行程共編金鑰的人（擁有者與共編旅伴）
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  enforceRateLimit(event, 'trip-split-read', 120, 60 * 1000)
  const id = await requireTripEditor(event)
  return { link: await readTripSplitLink(id, event) }
})
