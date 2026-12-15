import { createError, defineEventHandler } from 'h3'
import { getSessionUser, setUserNickname } from '~/server/utils/authSession'
import { checkPublicTextModeration } from '~/server/utils/contentModeration'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'

// 設定／修改公開分享用的暱稱（存帳號，之後發布自動帶入）
export default defineEventHandler(async (event) => {
  const user = await getSessionUser(event)
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: '請先登入，再設定暱稱。' })
  }
  const body = await readBodyOrEmpty<{ nickname?: string }>(event)
  const nickname = String(body.nickname || '').replace(/\s+/g, ' ').trim()
  if (!nickname) {
    throw createError({ statusCode: 400, statusMessage: '請填暱稱，公開頁會顯示這個名字。' })
  }
  const moderation = checkPublicTextModeration([
    { label: '暱稱', value: nickname, maxLength: 20 },
  ])
  if (!moderation.ok) {
    throw createError({ statusCode: 400, statusMessage: moderation.reason || '暱稱包含不適當字詞，請換一個。' })
  }
  const saved = await setUserNickname(event, user.sub, nickname)
  return { ok: true, nickname: saved }
})
