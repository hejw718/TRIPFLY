import { enforceRateLimit } from '~/server/utils/rateLimit'
import { readTripSplitLink } from '~/server/utils/splitBookStore'
import { readTripWishes, requireTripEditor } from '~/server/utils/tripWishStore'
import { wishNicknames } from '~/utils/tripWishes'

// 行程掛的分帳本：只給拿得出行程共編金鑰的人（擁有者與共編旅伴）
// 還沒開帳本時，順便給許願池留過的暱稱，開帳本時先帶進成員（可以改）
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  enforceRateLimit(event, 'trip-split-read', 120, 60 * 1000)
  const id = await requireTripEditor(event)
  const link = await readTripSplitLink(id, event)
  if (link) return { link }
  return { link: null, suggestedMembers: wishNicknames(await readTripWishes(id, event)) }
})
