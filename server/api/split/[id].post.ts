import { enforceRateLimit } from '~/server/utils/rateLimit'
import { requireSplitEditor, splitKeyFrom, writeSplitBook } from '~/server/utils/splitBookStore'
import { applySplitAction } from '~/utils/splitBill'

// 分帳本動作（加人、記帳、改匯率…）：每次讀最新、套動作、寫回，整份回傳讓畫面直接換掉
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  enforceRateLimit(event, 'split-write', 60, 60 * 1000)
  const record = await requireSplitEditor(event, String(getRouterParam(event, 'id') || ''), splitKeyFrom(event))
  const body = await readBody(event).catch(() => null)
  const result = applySplitAction(record.book, body)
  if (!result.ok) throw createError({ statusCode: result.status, statusMessage: result.message })
  await writeSplitBook(record.id, record.editKey, result.book, event)
  return { book: result.book }
})
