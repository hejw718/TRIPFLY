import { defineEventHandler, getQuery, getRequestURL, sendRedirect, setCookie } from 'h3'
import {
  generateRandomState,
  getAuthOrigin,
  getGoogleAuthEnv,
  OAUTH_STATE_COOKIE_NAME,
  sanitizeReturnTo,
} from '~/server/utils/authSession'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const returnTo = sanitizeReturnTo(typeof query.returnTo === 'string' ? query.returnTo : '/')
  const { clientId, configured } = getGoogleAuthEnv(event)

  if (!configured || !clientId) {
    const sep = returnTo.includes('?') ? '&' : '?'
    return sendRedirect(event, `${returnTo}${sep}auth=not_configured`, 302)
  }

  const state = generateRandomState(24)
  const isHttps = getRequestURL(event).protocol === 'https:'
  const cookiePayload = JSON.stringify({ state, returnTo })

  setCookie(event, OAUTH_STATE_COOKIE_NAME, cookiePayload, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    path: '/',
    maxAge: 600, // 10 分鐘有效
  })

  const redirectUri = `${getAuthOrigin(event)}/api/auth/google/callback`
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  authUrl.searchParams.set('client_id', clientId)
  authUrl.searchParams.set('redirect_uri', redirectUri)
  authUrl.searchParams.set('response_type', 'code')
  authUrl.searchParams.set('scope', 'openid email profile')
  authUrl.searchParams.set('state', state)
  authUrl.searchParams.set('prompt', 'select_account')

  return sendRedirect(event, authUrl.toString(), 302)
})
