import type { H3Event } from 'h3'
import { getCookie, setCookie, deleteCookie, getRequestURL } from 'h3'
import { isSameAccountTripSummary } from '~/utils/accountTripSync'

export interface SessionUser {
  sub: string
  email: string
  name: string
  picture?: string
}

export interface UserTripRecord {
  id: string
  editKey?: string
  title: string
  cityId: string
  daysCount: number
  stopsCount: number
  startDate?: string
  updatedAt: string
  /** 有實質規劃內容（機票／住宿／自訂標題等）；純空白不進帳號同步，舊紀錄沒有此欄位 */
  substantive?: boolean
}

export const SESSION_COOKIE_NAME = 'tripfly_session'
export const OAUTH_STATE_COOKIE_NAME = 'tripfly_oauth_state'
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30 // 30 天

const memoryUserTrips = new Map<string, UserTripRecord[]>()
const memoryUserNicknames = new Map<string, string>()

export function getGoogleAuthEnv(event: H3Event): {
  clientId: string
  clientSecret: string
  sessionSecret: string
  configured: boolean
} {
  const config = useRuntimeConfig(event)
  const cfEnv = (event?.context as any)?.cloudflare?.env || {}

  const clientId = String(
    cfEnv.GOOGLE_CLIENT_ID ||
      cfEnv.NUXT_GOOGLE_CLIENT_ID ||
      config.googleClientId ||
      process.env.GOOGLE_CLIENT_ID ||
      '',
  ).trim()

  const clientSecret = String(
    cfEnv.GOOGLE_CLIENT_SECRET ||
      cfEnv.NUXT_GOOGLE_CLIENT_SECRET ||
      config.googleClientSecret ||
      process.env.GOOGLE_CLIENT_SECRET ||
      '',
  ).trim()

  const sessionSecret = String(
    cfEnv.AUTH_SESSION_SECRET ||
      cfEnv.NUXT_AUTH_SESSION_SECRET ||
      config.authSessionSecret ||
      process.env.AUTH_SESSION_SECRET ||
      (clientSecret ? `tripfly-session:${clientSecret}` : ''),
  ).trim()

  return {
    clientId,
    clientSecret,
    sessionSecret,
    configured: Boolean(clientId && clientSecret && sessionSecret),
  }
}

export function getAuthOrigin(event: H3Event): string {
  const url = getRequestURL(event)
  // Cloudflare Pages / 本機開發自動使用當前請求 origin（例如 https://tripfly.pages.dev 或 http://localhost:3000）
  return `${url.protocol}//${url.host}`
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/')
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4))
    const binary = atob(normalized + pad)
    const out = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i)
    }
    return out
  } catch {
    return null
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder()
  return crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

export async function signSessionToken(
  user: SessionUser,
  secret: string,
): Promise<string> {
  const enc = new TextEncoder()
  const payload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  }
  const payloadB64 = toBase64Url(enc.encode(JSON.stringify(payload)))
  const key = await importHmacKey(secret)
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(payloadB64))
  const sigB64 = toBase64Url(new Uint8Array(sigBuf))
  return `${payloadB64}.${sigB64}`
}

export async function verifySessionToken(
  token: string,
  secret: string,
): Promise<SessionUser | null> {
  if (!token || !secret || !token.includes('.')) return null
  const [payloadB64, sigB64] = token.split('.')
  if (!payloadB64 || !sigB64) return null

  const sigBytes = fromBase64Url(sigB64)
  if (!sigBytes) return null

  try {
    const enc = new TextEncoder()
    const key = await importHmacKey(secret)
    const ok = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes as BufferSource,
      enc.encode(payloadB64),
    )
    if (!ok) return null

    const payloadBytes = fromBase64Url(payloadB64)
    if (!payloadBytes) return null
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as SessionUser & {
      exp?: number
    }
    if (!parsed?.sub || !parsed?.email) return null
    if (typeof parsed.exp === 'number' && parsed.exp < Math.floor(Date.now() / 1000)) {
      return null
    }
    return {
      sub: parsed.sub,
      email: parsed.email,
      name: parsed.name || parsed.email.split('@')[0],
      picture: parsed.picture,
    }
  } catch {
    return null
  }
}

export async function getSessionUser(event: H3Event): Promise<SessionUser | null> {
  const { sessionSecret } = getGoogleAuthEnv(event)
  if (!sessionSecret) return null
  const token = getCookie(event, SESSION_COOKIE_NAME)
  if (!token) return null
  return verifySessionToken(token, sessionSecret)
}

export function setSessionCookie(event: H3Event, token: string): void {
  const isHttps = getRequestURL(event).protocol === 'https:'
  setCookie(event, SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  })
}

export function clearSessionCookie(event: H3Event): void {
  const isHttps = getRequestURL(event).protocol === 'https:'
  deleteCookie(event, SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    path: '/',
  })
}

export function generateRandomState(length = 24): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  let out = ''
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length]
  }
  return out
}

// 僅允許站內相對路徑作為登入後跳轉目標，防止 Open Redirect 漏洞
export function sanitizeReturnTo(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '/'
  const trimmed = raw.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/'
  }
  return trimmed.slice(0, 300)
}

// ── 帳號雲端行程清單（直接存入現有 TRIPS_KV，免額外資料庫） ──
function getUserTripsKvKey(sub: string): string {
  return `user_trips:v1:${sub}`
}

export async function getUserTripRecords(
  event: H3Event,
  userSub: string,
): Promise<UserTripRecord[]> {
  const kvKey = getUserTripsKvKey(userSub)
  try {
    const kv = (event?.context as any)?.cloudflare?.env?.TRIPS_KV
    if (kv && typeof kv.get === 'function') {
      const data = await kv.get(kvKey, 'json')
      if (Array.isArray(data)) return data as UserTripRecord[]
      return []
    }
  } catch {
    // 略過 KV 讀取失敗
  }
  return memoryUserTrips.get(kvKey) || []
}

async function saveUserTripRecords(
  event: H3Event,
  userSub: string,
  records: UserTripRecord[],
): Promise<void> {
  const kvKey = getUserTripsKvKey(userSub)
  const trimmed = records.slice(0, 50)
  try {
    const kv = (event?.context as any)?.cloudflare?.env?.TRIPS_KV
    if (kv && typeof kv.put === 'function') {
      await kv.put(kvKey, JSON.stringify(trimmed))
      return
    }
  } catch {
    // 略過 KV 寫入失敗
  }
  memoryUserTrips.set(kvKey, trimmed)
}

// ── 使用者主動「從我的行程移除」的紀錄 ──
// 移除只清帳號清單、雲端行程本身還在；別台裝置還留著本機副本，打開時的自動同步會把它加回帳號。
// 記下移除過的 id：自動同步遇到就略過；用共編連結重新打開、認領等明確動作（restore）才加回並清掉紀錄。
// 空白草稿的自動清理不記（之後補了內容還要能正常同步）。
export interface RemovedTripMark {
  id: string
  removedAt: string
}
const REMOVED_TRIP_TTL_MS = 180 * 24 * 60 * 60 * 1000 // 與雲端行程保存期一致
const memoryRemovedTrips = new Map<string, RemovedTripMark[]>()

function getRemovedTripsKvKey(sub: string): string {
  return `user_removed_trips:v1:${sub}`
}

export async function getRemovedTripMarks(event: H3Event, userSub: string, now = Date.now()): Promise<RemovedTripMark[]> {
  const kvKey = getRemovedTripsKvKey(userSub)
  let list: RemovedTripMark[] = []
  try {
    const kv = (event?.context as any)?.cloudflare?.env?.TRIPS_KV
    if (kv && typeof kv.get === 'function') {
      const data = await kv.get(kvKey, 'json')
      if (Array.isArray(data)) list = data as RemovedTripMark[]
    } else {
      list = memoryRemovedTrips.get(kvKey) || []
    }
  } catch {
    // 略過 KV 讀取失敗
  }
  return list.filter((m) => m && typeof m.id === 'string' && now - Date.parse(m.removedAt) < REMOVED_TRIP_TTL_MS)
}

async function saveRemovedTripMarks(event: H3Event, userSub: string, marks: RemovedTripMark[]): Promise<void> {
  const kvKey = getRemovedTripsKvKey(userSub)
  const trimmed = marks.slice(0, 200)
  try {
    const kv = (event?.context as any)?.cloudflare?.env?.TRIPS_KV
    if (kv && typeof kv.put === 'function') {
      await kv.put(kvKey, JSON.stringify(trimmed))
      return
    }
  } catch {
    // 略過 KV 寫入失敗
  }
  memoryRemovedTrips.set(kvKey, trimmed)
}

export async function upsertUserTripRecord(
  event: H3Event,
  userSub: string,
  record: UserTripRecord,
  options: { restore?: boolean } = {},
): Promise<{ trips: UserTripRecord[]; skipped: boolean }> {
  const list = await getUserTripRecords(event, userSub)
  const marks = await getRemovedTripMarks(event, userSub)
  if (marks.some((m) => m.id === record.id)) {
    // 使用者移除過：自動同步不加回；明確重新打開才加回並清掉紀錄
    if (!options.restore) return { trips: list, skipped: true }
    await saveRemovedTripMarks(event, userSub, marks.filter((m) => m.id !== record.id))
  }
  // 摘要完全沒變（只是開頁看一眼的自動同步）：不寫 KV、不重排、編輯時間不動
  if (!options.restore && isSameAccountTripSummary(list.find((item) => item.id === record.id), record)) {
    return { trips: list, skipped: false }
  }
  const filtered = list.filter((item) => item.id !== record.id)
  const next = [record, ...filtered].slice(0, 50)
  await saveUserTripRecords(event, userSub, next)
  return { trips: next, skipped: false }
}

export async function removeUserTripRecord(
  event: H3Event,
  userSub: string,
  tripId: string,
  options: { remember?: boolean; now?: number } = {},
): Promise<UserTripRecord[]> {
  const list = await getUserTripRecords(event, userSub)
  const next = list.filter((item) => item.id !== tripId)
  await saveUserTripRecords(event, userSub, next)
  if (options.remember) {
    const now = options.now ?? Date.now()
    const marks = await getRemovedTripMarks(event, userSub, now)
    await saveRemovedTripMarks(event, userSub, [
      { id: tripId, removedAt: new Date(now).toISOString() },
      ...marks.filter((m) => m.id !== tripId),
    ])
  }
  return next
}


// ── 帳號暱稱（公開分享署名用，不用 Google 帳號名字） ──
function getUserProfileKvKey(sub: string): string {
  return `user_profile:v1:${sub}`
}

export async function getUserNickname(event: H3Event, userSub: string): Promise<string> {
  const kvKey = getUserProfileKvKey(userSub)
  try {
    const kv = (event?.context as any)?.cloudflare?.env?.TRIPS_KV
    if (kv && typeof kv.get === 'function') {
      const data = await kv.get(kvKey, 'json')
      return typeof data?.nickname === 'string' ? data.nickname : ''
    }
  } catch {
    // 略過 KV 讀取失敗
  }
  return memoryUserNicknames.get(kvKey) || ''
}

export async function setUserNickname(
  event: H3Event,
  userSub: string,
  nickname: string,
): Promise<string> {
  const clean = nickname.replace(/\s+/g, ' ').trim().slice(0, 20)
  const kvKey = getUserProfileKvKey(userSub)
  try {
    const kv = (event?.context as any)?.cloudflare?.env?.TRIPS_KV
    if (kv && typeof kv.put === 'function') {
      await kv.put(kvKey, JSON.stringify({ nickname: clean, updatedAt: new Date().toISOString() }))
      return clean
    }
  } catch {
    // 略過 KV 寫入失敗
  }
  memoryUserNicknames.set(kvKey, clean)
  return clean
}

// ── 待領取行程：持有編輯金鑰者可指定 email，該帳號下次登入（/api/auth/me）自動綁入 ──
const memoryPendingClaims = new Map<string, UserTripRecord[]>()

function getPendingClaimsKvKey(email: string): string {
  return `pending_trip_claims:v1:${email.trim().toLowerCase()}`
}

export async function addPendingTripClaim(
  event: H3Event,
  email: string,
  record: UserTripRecord,
): Promise<void> {
  const kvKey = getPendingClaimsKvKey(email)
  const kv = (event?.context as any)?.cloudflare?.env?.TRIPS_KV
  let list: UserTripRecord[] = []
  if (kv && typeof kv.get === 'function') {
    const data = await kv.get(kvKey, 'json').catch(() => null)
    if (Array.isArray(data)) list = data as UserTripRecord[]
  } else {
    list = memoryPendingClaims.get(kvKey) || []
  }
  const next = [record, ...list.filter((item) => item.id !== record.id)].slice(0, 50)
  if (kv && typeof kv.put === 'function') {
    await kv.put(kvKey, JSON.stringify(next), { expirationTtl: 60 * 60 * 24 * 30 })
    return
  }
  memoryPendingClaims.set(kvKey, next)
}

export async function applyPendingTripClaims(
  event: H3Event,
  user: SessionUser,
): Promise<void> {
  const kvKey = getPendingClaimsKvKey(user.email)
  const kv = (event?.context as any)?.cloudflare?.env?.TRIPS_KV
  let list: UserTripRecord[] = []
  if (kv && typeof kv.get === 'function') {
    const data = await kv.get(kvKey, 'json').catch(() => null)
    if (Array.isArray(data)) list = data as UserTripRecord[]
  } else {
    list = memoryPendingClaims.get(kvKey) || []
  }
  if (!list.length) return
  // 認領是明確動作：就算以前移除過也加回
  for (const record of list) {
    await upsertUserTripRecord(event, user.sub, record, { restore: true })
  }
  if (kv && typeof kv.delete === 'function') {
    await kv.delete(kvKey).catch(() => {})
  } else {
    memoryPendingClaims.delete(kvKey)
  }
}

// ── 個人票券（購買來源／憑證連結）：存帳號，不進共享行程 ──
// 登入後換裝置、無痕登入都還在；同行的人登入自己的帳號貼自己的。
const memoryUserTickets = new Map<string, Record<string, { source?: string; link?: string }>>()

function getUserTicketsKvKey(sub: string, tripId: string): string {
  return `user_tickets:v1:${sub}:${tripId}`
}

export async function getUserTickets(
  event: H3Event,
  userSub: string,
  tripId: string,
): Promise<Record<string, { source?: string; link?: string }>> {
  const kvKey = getUserTicketsKvKey(userSub, tripId)
  try {
    const kv = (event?.context as any)?.cloudflare?.env?.TRIPS_KV
    if (kv && typeof kv.get === 'function') {
      const data = await kv.get(kvKey, 'json')
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {}
    }
  } catch {
    // 略過 KV 讀取失敗
  }
  return memoryUserTickets.get(kvKey) || {}
}

export async function setUserTickets(
  event: H3Event,
  userSub: string,
  tripId: string,
  tickets: Record<string, { source?: string; link?: string }>,
): Promise<void> {
  const kvKey = getUserTicketsKvKey(userSub, tripId)
  const clean: Record<string, { source?: string; link?: string }> = {}
  for (const [passId, item] of Object.entries(tickets || {}).slice(0, 50)) {
    const source = typeof item?.source === 'string' ? item.source.trim().slice(0, 40) : ''
    const rawLink = typeof item?.link === 'string' ? item.link.trim().slice(0, 500) : ''
    const link = /^https?:\/\//i.test(rawLink) ? rawLink : ''
    if (source || link) clean[String(passId).slice(0, 80)] = { source, link }
  }
  try {
    const kv = (event?.context as any)?.cloudflare?.env?.TRIPS_KV
    if (kv && typeof kv.put === 'function') {
      await kv.put(kvKey, JSON.stringify(clean))
      return
    }
  } catch {
    // 略過 KV 寫入失敗
  }
  memoryUserTickets.set(kvKey, clean)
}
