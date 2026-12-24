import { getSessionUser } from '~/server/utils/authSession'
import { listUserSplitBooks } from '~/server/utils/splitBookStore'

// 我的帳本（要登入）
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const user = await getSessionUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: '尚未登入' })
  return { books: await listUserSplitBooks(user.sub, event) }
})
