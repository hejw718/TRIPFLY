import { findSharedPlan } from '~/server/utils/shareStore'

// 依短碼讀取旅伴唯讀分享行程
export default defineEventHandler(async (event) => {
  const code = getRouterParam(event, 'code') || ''
  const record = await findSharedPlan(code)
  if (!record) {
    throw createError({ statusCode: 404, statusMessage: '找不到此分享短網址或連結已失效' })
  }
  return record
})
