import { enforceRateLimit } from '~/server/utils/rateLimit'
import { createSplitBook } from '~/server/utils/splitBookStore'
import { newSplitBookWithMembers } from '~/utils/splitBill'

// 開一本新的分帳本（不用行程）：回傳代碼＋金鑰，前端組成分享連結
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  enforceRateLimit(event, 'split-create', 10, 60 * 1000)
  const body = (await readBody<Record<string, unknown>>(event).catch(() => null)) || {}
  const record = await createSplitBook(newSplitBookWithMembers(body), event)
  return { id: record.id, editKey: record.editKey, book: record.book }
})
