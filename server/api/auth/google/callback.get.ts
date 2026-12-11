import { defineEventHandler, deleteCookie, getCookie, getQuery, sendRedirect } from 'h3'
import {
  getAuthOrigin,
  getGoogleAuthEnv,
  OAUTH_STATE_COOKIE_NAME,
  sanitizeReturnTo,
  setSessionCookie,
  signSessionToken,
} from '~/server/utils/authSession'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const code = typeof query.code === 'string' ? query.code : ''
  const returnedState = typeof query.state === 'string' ? query.state : ''
  const oauthError = typeof query.error === 'string' ? query.error : ''

  let savedState = ''
  let returnTo = '/'
  const rawStateCookie = getCookie(event, OAUTH_STATE_COOKIE_NAME)
  deleteCookie(event, OAUTH_STATE_COOKIE_NAME, { path: '/' })

  if (rawStateCookie) {
    try {
      const parsed = JSON.parse(rawStateCookie) as { state?: string; returnTo?: string }
      savedState = parsed.state || ''
      returnTo = sanitizeReturnTo(parsed.returnTo)
    } catch {
      // 忽略損壞的 state cookie
    }
  }

  const redirectWithError = (reason: string) => {
    const sep = returnTo.includes('?') ? '&' : '?'
    return sendRedirect(event, `${returnTo}${sep}auth=${reason}`, 302)
  }

  if (oauthError) {
    return redirectWithError('cancelled')
  }

  if (!code || !returnedState || !savedState || returnedState !== savedState) {
    return redirectWithError('state_mismatch')
  }

  const { clientId, clientSecret, sessionSecret, configured } = getGoogleAuthEnv(event)
  if (!configured) {
    return redirectWithError('not_configured')
  }

  const redirectUri = `${getAuthOrigin(event)}/api/auth/google/callback`

  try {
    // 1. 以授權碼向 Google 交換 access_token
    const tokenRes = await $fetch<{ access_token?: string }>(
      'https://oauth2.googleapis.com/token',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }).toString(),
      },
    )

    if (!tokenRes?.access_token) {
      return redirectWithError('token_failed')
    }

    // 2. 取得使用者基本資訊（sub, email, name, picture）
    const profile = await $fetch<{
      sub?: string
      email?: string
      name?: string
      picture?: string
    }>('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: {
        Authorization: `Bearer ${tokenRes.access_token}`,
      },
    })

    if (!profile?.sub || !profile?.email) {
      return redirectWithError('profile_failed')
    }

    // 3. 簽發 HttpOnly HMAC-SHA256 Session Cookie
    const sessionToken = await signSessionToken(
      {
        sub: profile.sub,
        email: profile.email,
        name: profile.name || profile.email.split('@')[0],
        picture: profile.picture,
      },
      sessionSecret,
    )
    setSessionCookie(event, sessionToken)

    return sendRedirect(event, returnTo, 302)
  } catch {
    return redirectWithError('oauth_failed')
  }
})
