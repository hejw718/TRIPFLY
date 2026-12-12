import { requireAdmin, unblockNickname } from '~/server/utils/adminModeration'

// 解除封鎖暱稱
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const query = getQuery(event)
  const nickname = String(query.nickname || '').trim()
  if (!nickname) {
    throw createError({ statusCode: 400, statusMessage: '請提供要解除封鎖的暱稱。' })
  }
  const blockedNicknames = await unblockNickname(event, nickname)
  return { ok: true, nickname, blockedNicknames }
})
