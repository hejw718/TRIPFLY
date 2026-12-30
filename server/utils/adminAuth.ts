import { createHmac, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import { deleteCookie, getCookie, getRequestHeader, getRequestURL, setCookie } from 'h3'
import {
  findAdminUserById,
  type AdminRole,
  type AdminUserRecord
} from '~/server/utils/adminUsersStore'
import { isAdminUser } from '~/server/utils/adminModeration'
import { getSessionUser } from '~/server/utils/authSession'

export const ADMIN_SESSION_COOKIE = 'sw_admin_session'

const REMEMBER_MAX_AGE_SECONDS = 60 * 60 * 24 * 30 // 30 天
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12 // 未勾選保持登入：最長 12 小時

const LOGIN_WINDOW_MS = 15 * 60 * 1000 // 15 分鐘
const MAX_FAILS_PER_IP = 10
const MAX_FAILS_PER_ACCOUNT = 30

interface AdminSessionPayload {
  uid: string
  email: string
  name: string
  role: AdminRole
  tv: number
  exp: number
  rem: boolean
}

export interface AuthenticatedAdmin {
  id: string
  email: string
  name: string
  role: AdminRole
  authSource: 'password' | 'google'
}

interface FailBucket {
  timestamps: number[]
}

const ipFailBuckets = new Map<string, FailBucket>()
const accountFailBuckets = new Map<string, FailBucket>()

export function __resetLoginRateLimitsForTests(): void {
  ipFailBuckets.clear()
  accountFailBuckets.clear()
}

function getSigningSecret(event?: H3Event): string {
  const cfEnv = (event?.context as { cloudflare?: { env?: Record<string, string> } } | undefined)
    ?.cloudflare?.env
  const secret = String(
    cfEnv?.ADMIN_SESSION_SECRET ||
      cfEnv?.AUTH_SESSION_SECRET ||
      process.env.ADMIN_SESSION_SECRET ||
      process.env.AUTH_SESSION_SECRET ||
      'dev-only-admin-secret-change-in-production'
  ).trim()
  return secret
}

function signToken(payload: AdminSessionPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = createHmac('sha256', secret).update(body).digest('base64url')
  return `${body}.${sig}`
}

function verifyToken(token: string, secret: string): AdminSessionPayload | null {
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [body, sig] = parts
  if (!body || !sig) return null
  const expected = createHmac('sha256', secret).update(body).digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as AdminSessionPayload
    if (!parsed || typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number') return null
    if (Date.now() > parsed.exp) return null
    return parsed
  } catch {
    return null
  }
}

export function extractClientIp(event?: H3Event): string {
  if (!event) return 'unknown'
  const cfIp = getRequestHeader(event, 'cf-connecting-ip')
  if (cfIp) return cfIp.trim()
  const xff = getRequestHeader(event, 'x-forwarded-for')
  if (xff) return xff.split(',')[0]!.trim()
  return event.node?.req?.socket?.remoteAddress || 'unknown'
}

function pruneAndCount(map: Map<string, FailBucket>, key: string, now: number): number {
  const bucket = map.get(key)
  if (!bucket) return 0
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < LOGIN_WINDOW_MS)
  if (bucket.timestamps.length === 0) map.delete(key)
  return bucket.timestamps.length
}

export function checkLoginRateLimit(ip: string, email: string, now = Date.now()): string | null {
  const ipCount = pruneAndCount(ipFailBuckets, ip, now)
  if (ipCount >= MAX_FAILS_PER_IP) {
    return '此連線位址登入失敗次數過多，請於 15 分鐘後再試。'
  }
  const accKey = email.trim().toLowerCase()
  if (accKey) {
    const accCount = pruneAndCount(accountFailBuckets, accKey, now)
    if (accCount >= MAX_FAILS_PER_ACCOUNT) {
      return '此帳號登入失敗次數過多，請於 15 分鐘後再試。'
    }
  }
  return null
}

export function recordLoginFailure(ip: string, email: string, now = Date.now()): void {
  const ipBucket = ipFailBuckets.get(ip) || { timestamps: [] }
  ipBucket.timestamps = ipBucket.timestamps.filter((t) => now - t < LOGIN_WINDOW_MS)
  ipBucket.timestamps.push(now)
  ipFailBuckets.set(ip, ipBucket)

  const accKey = email.trim().toLowerCase()
  if (accKey) {
    const accBucket = accountFailBuckets.get(accKey) || { timestamps: [] }
    accBucket.timestamps = accBucket.timestamps.filter((t) => now - t < LOGIN_WINDOW_MS)
    accBucket.timestamps.push(now)
    accountFailBuckets.set(accKey, accBucket)
  }
}

export function clearLoginFailures(ip: string, email: string): void {
  ipFailBuckets.delete(ip)
  const accKey = email.trim().toLowerCase()
  if (accKey) accountFailBuckets.delete(accKey)
}

export function createAdminSessionToken(
  user: AdminUserRecord,
  rememberMe: boolean,
  event?: H3Event
): { token: string; maxAge?: number } {
  const ttlSeconds = rememberMe ? REMEMBER_MAX_AGE_SECONDS : SESSION_MAX_AGE_SECONDS
  const payload: AdminSessionPayload = {
    uid: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    tv: user.tokenVersion,
    exp: Date.now() + ttlSeconds * 1000,
    rem: rememberMe
  }
  const token = signToken(payload, getSigningSecret(event))
  return {
    token,
    maxAge: rememberMe ? REMEMBER_MAX_AGE_SECONDS : undefined
  }
}

export function setAdminSessionCookie(
  event: H3Event,
  user: AdminUserRecord,
  rememberMe: boolean
): void {
  const { token, maxAge } = createAdminSessionToken(user, rememberMe, event)
  let isSecure = true
  try {
    const url = getRequestURL(event)
    isSecure = url.protocol === 'https:' || process.env.NODE_ENV === 'production'
  } catch {
    isSecure = process.env.NODE_ENV === 'production'
  }
  setCookie(event, ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'lax',
    path: '/',
    ...(maxAge ? { maxAge } : {})
  })
}

export function clearAdminSessionCookie(event: H3Event): void {
  deleteCookie(event, ADMIN_SESSION_COOKIE, { path: '/' })
}

export async function verifyAdminSessionToken(
  token: string,
  event?: H3Event
): Promise<AuthenticatedAdmin | null> {
  const payload = verifyToken(token, getSigningSecret(event))
  if (!payload) return null
  const user = await findAdminUserById(event, payload.uid)
  if (!user) return null
  // 密碼修改後 tokenVersion 會增加，舊的登入立刻失效
  if (user.tokenVersion !== payload.tv) return null
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    authSource: 'password'
  }
}

/** 取得目前登入中的後台人員（同時支援帳密登入與既有 Google 管理員登入） */
export async function getAuthenticatedAdmin(event: H3Event): Promise<AuthenticatedAdmin | null> {
  const token = getCookie(event, ADMIN_SESSION_COOKIE)
  if (token) {
    const byPassword = await verifyAdminSessionToken(token, event)
    if (byPassword) return byPassword
  }

  // 保留既有 Google 管理員登入相容
  try {
    const googleUser = await getSessionUser(event)
    if (googleUser && isAdminUser(event, googleUser)) {
      return {
        id: `google:${googleUser.email.toLowerCase()}`,
        email: googleUser.email,
        name: googleUser.name || googleUser.email,
        role: 'admin',
        authSource: 'google'
      }
    }
  } catch {
    // 測試環境或無 Google 設定時略過
  }
  return null
}

/**
 * 伺服器端強制驗證後台登入與角色權限：
 * - 未登入一律回 401
 * - 權限不足（例如編輯人員存取僅限管理員的帳號管理 API）一律回 403
 */
export async function requireAdminAuth(
  event: H3Event,
  options?: { requireAdminRole?: boolean }
): Promise<AuthenticatedAdmin> {
  const user = await getAuthenticatedAdmin(event)
  if (!user) {
    throw createError({
      statusCode: 401,
      statusMessage: '尚未登入或登入已逾時，請重新登入後台。'
    })
  }
  if (options?.requireAdminRole && user.role !== 'admin') {
    throw createError({
      statusCode: 403,
      statusMessage: '您的權限不足，僅管理員可執行此操作。'
    })
  }
  return user
}
