import { enforceRateLimit } from '~/server/utils/rateLimit'
import { createSplitBook, readTripSplitLink, writeTripSplitLink } from '~/server/utils/splitBookStore'
import { requireTripEditor } from '~/server/utils/tripWishStore'
import { newSplitBookWithMembers } from '~/utils/splitBill'

// 幫行程開一本分帳本（已經有就回傳原本那本，不會開第二本）；body.members 是一開始就加入的人
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  enforceRateLimit(event, 'trip-split-create', 10, 60 * 1000)
  const id = await requireTripEditor(event)
  const existing = await readTripSplitLink(id, event)
  if (existing) return { link: existing }
  const body = (await readBody<Record<string, unknown>>(event).catch(() => null)) || {}
  const record = await createSplitBook(newSplitBookWithMembers(body), event)
  const link = { id: record.id, editKey: record.editKey }
  await writeTripSplitLink(id, link, event)
  return { link, book: record.book }
})
