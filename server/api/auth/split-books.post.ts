import { getSessionUser } from '~/server/utils/authSession'
import { enforceRateLimit } from '~/server/utils/rateLimit'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'
import { requireSplitEditor, saveUserSplitBook } from '~/server/utils/splitBookStore'

// 把帳本記進「我的帳本」／認領自己是哪位成員：要登入，也要帳本金鑰（沒有連結的人加不進來）
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const user = await getSessionUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: '尚未登入' })
  enforceRateLimit(event, 'split-mine', 60, 60 * 1000)
  const body = await readBodyOrEmpty<{ id?: unknown; editKey?: unknown; memberId?: unknown }>(event)
  const id = String(body.id || '').trim().toLowerCase()
  const editKey = String(body.editKey || '').trim()
  const record = await requireSplitEditor(event, id, editKey)
  let memberId: string | undefined
  if (typeof body.memberId === 'string') {
    memberId = body.memberId.trim()
    if (memberId && !record.book.members.some((m) => m.id === memberId)) {
      throw createError({ statusCode: 400, statusMessage: '這本帳裡沒有這個人，重新整理再選一次。' })
    }
  }
  const books = await saveUserSplitBook(user.sub, { id: record.id, editKey: record.editKey, title: record.book.title, memberId }, event)
  return { books }
})
