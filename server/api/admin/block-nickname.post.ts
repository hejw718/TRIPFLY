import {
  requireAdmin,
  blockNickname,
  normalizeNickname,
} from '~/server/utils/adminModeration'
import { deleteCommunityByNickname } from '~/server/utils/communityStore'

// 封鎖暱稱：之後不能再用這個暱稱發布；預設一併下架該暱稱已發布的行程
export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const body = await readBody<{ nickname?: string; removeExisting?: boolean }>(event)
  const nickname = String(body?.nickname || '').trim()
  if (!nickname) {
    throw createError({ statusCode: 400, statusMessage: '請提供要封鎖的暱稱。' })
  }
  const blockedNicknames = await blockNickname(event, nickname, admin.email)
  const removedCount =
    body?.removeExisting === false
      ? 0
      : await deleteCommunityByNickname(normalizeNickname(nickname), normalizeNickname, event)
  return { ok: true, nickname, removedCount, blockedNicknames }
})
