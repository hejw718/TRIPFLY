import { getSessionUser } from '~/server/utils/authSession'
import { removeUserSplitBook } from '~/server/utils/splitBookStore'

// 從我的帳本移除（帳本本身還在，有連結的人照樣能用）
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const user = await getSessionUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: '尚未登入' })
  const id = String(getRouterParam(event, 'id') || '').trim().toLowerCase()
  return { books: await removeUserSplitBook(user.sub, id, event) }
})
