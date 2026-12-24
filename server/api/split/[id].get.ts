import { enforceRateLimit } from '~/server/utils/rateLimit'
import { requireSplitEditor, splitKeyFrom } from '~/server/utils/splitBookStore'

// 讀分帳本：要帶分帳金鑰
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  enforceRateLimit(event, 'split-read', 120, 60 * 1000)
  const record = await requireSplitEditor(event, String(getRouterParam(event, 'id') || ''), splitKeyFrom(event))
  return { book: record.book }
})
