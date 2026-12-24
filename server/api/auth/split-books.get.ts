import { getSessionUser } from '~/server/utils/authSession'
import { listUserSplitBooks, withSplitBookSummaries } from '~/server/utils/splitBookStore'

// 我的帳本（要登入）；?summary=1 連每本的狀態一起給（分帳首頁的列表用，其他地方只要清單）
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const user = await getSessionUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: '尚未登入' })
  const books = await listUserSplitBooks(user.sub, event)
  return { books: getQuery(event).summary ? await withSplitBookSummaries(books, event) : books }
})
