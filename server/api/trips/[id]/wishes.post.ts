import { readTripWishes, requireTripEditor, writeTripWishes } from '~/server/utils/tripWishStore'
import { enforceRateLimit } from '~/server/utils/rateLimit'
import { applyWishAction, type WishAction } from '~/utils/tripWishes'

// 許願池動作：add（丟許願，重複的改成 +1）、vote／unvote、remove。
// 每次都讀最新、套動作、寫回，回傳整份清單讓畫面直接換掉（刪掉的不會復活）。
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  enforceRateLimit(event, 'trip-wishes-write', 40, 60 * 1000)
  const id = await requireTripEditor(event)
  const body = await readBody<WishAction>(event).catch(() => null)
  if (!body || !['add', 'vote', 'unvote', 'remove'].includes((body as { action?: string }).action || '')) {
    throw createError({ statusCode: 400, statusMessage: '不認得的動作。' })
  }
  const result = applyWishAction(await readTripWishes(id, event), body)
  if (!result.ok) throw createError({ statusCode: result.status, statusMessage: result.message })
  await writeTripWishes(id, result.wishes, event)
  return { wishes: result.wishes, wishId: result.wishId, merged: Boolean(result.merged) }
})
