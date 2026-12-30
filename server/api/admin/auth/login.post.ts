import {
  checkLoginRateLimit,
  clearLoginFailures,
  extractClientIp,
  recordLoginFailure,
  setAdminSessionCookie
} from '~/server/utils/adminAuth'
import {
  findAdminUserByEmail,
  toPublicAdminUser,
  verifyAdminPassword
} from '~/server/utils/adminUsersStore'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'

export default defineEventHandler(async (event) => {
  const body = await readBodyOrEmpty<{
    email?: string
    password?: string
    rememberMe?: boolean
  }>(event)

  const email = String(body.email || '').trim().toLowerCase()
  const password = String(body.password || '')
  const rememberMe = Boolean(body.rememberMe)

  if (!email || !password) {
    throw createError({
      statusCode: 400,
      statusMessage: '請輸入電子信箱與密碼。'
    })
  }

  const ip = extractClientIp(event)
  const rateLimitMsg = checkLoginRateLimit(ip, email)
  if (rateLimitMsg) {
    throw createError({
      statusCode: 429,
      statusMessage: rateLimitMsg
    })
  }

  const user = await findAdminUserByEmail(event, email)
  const valid = user ? verifyAdminPassword(password, user.passwordSalt, user.passwordHash) : false

  if (!user || !valid) {
    recordLoginFailure(ip, email)
    throw createError({
      statusCode: 401,
      statusMessage: '電子信箱或密碼不正確，請重新確認後再試。'
    })
  }

  clearLoginFailures(ip, email)
  setAdminSessionCookie(event, user, rememberMe)

  return {
    ok: true,
    user: {
      ...toPublicAdminUser(user),
      authSource: 'password' as const
    }
  }
})
