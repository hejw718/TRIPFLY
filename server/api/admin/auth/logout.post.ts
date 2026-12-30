import { clearAdminSessionCookie } from '~/server/utils/adminAuth'
import { clearSessionCookie } from '~/server/utils/authSession'

export default defineEventHandler((event) => {
  clearAdminSessionCookie(event)
  try {
    clearSessionCookie(event)
  } catch {
    // 略過未設定 Google session 的情境
  }
  return { ok: true }
})
