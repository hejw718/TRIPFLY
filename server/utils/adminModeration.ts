import type { H3Event } from 'h3'
import { getCloudflareKv, isCloudflareRuntime } from '~/server/utils/cloudflareKv'
import type { SessionUser } from '~/server/utils/authSession'

/**
 * 站方最高權限（管理員）與暱稱封鎖名單。
 * 管理員以登入 email 判斷：預設站主信箱，另可用環境變數
 * ADMIN_EMAILS（逗號分隔）追加，不用改程式就能加人。
 */
const DEFAULT_ADMIN_EMAILS = ['b26483651@gmail.com']
const BLOCKED_KEY = 'blocked-nicknames'

export function isAdminUser(event: H3Event, user: SessionUser | null): boolean {
  if (!user?.email) return false
  const cfEnv = (event?.context as any)?.cloudflare?.env || {}
  const extra = String(cfEnv.ADMIN_EMAILS || process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
  const allowed = new Set([...DEFAULT_ADMIN_EMAILS, ...extra])
  return allowed.has(user.email.trim().toLowerCase())
}

export async function requireAdmin(event: H3Event): Promise<SessionUser> {
  const { getSessionUser } = await import('~/server/utils/authSession')
  const user = await getSessionUser(event)
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: '請先登入。' })
  }
  if (!isAdminUser(event, user)) {
    throw createError({ statusCode: 403, statusMessage: '這個帳號沒有管理權限。' })
  }
  return user
}

/** 暱稱比對正規化：全半形、大小寫、空白與符號差異都視為同一暱稱 */
export function normalizeNickname(name: string): string {
  return String(name || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\-_.*·•,，。!！?？/\\|'"`~@#$%^&()+=[\]{}<>:;：；]/g, '')
}

export interface BlockedNickname {
  nickname: string
  normalized: string
  blockedAt: string
  blockedBy: string
}

async function writeBlocked(event: H3Event, list: BlockedNickname[]): Promise<void> {
  const kv = getCloudflareKv(event)
  if (!kv && isCloudflareRuntime(event)) {
    throw createError({
      statusCode: 503,
      statusMessage: '封鎖名單暫時無法儲存：伺服器尚未綁定 TRIPS_KV，請聯絡站方。',
    })
  }
  if (kv) await kv.put(BLOCKED_KEY, JSON.stringify(list))
  else await useStorage('data').setItem(BLOCKED_KEY, list)
}

export async function readBlockedNicknames(event?: H3Event): Promise<BlockedNickname[]> {
  const kv = getCloudflareKv(event)
  if (kv) {
    const list = await kv.get(BLOCKED_KEY, 'json')
    return Array.isArray(list) ? (list as BlockedNickname[]) : []
  }
  try {
    const list = await useStorage('data').getItem<BlockedNickname[]>(BLOCKED_KEY)
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export async function isNicknameBlocked(event: H3Event, nickname: string): Promise<boolean> {
  const normalized = normalizeNickname(nickname)
  if (!normalized) return false
  const list = await readBlockedNicknames(event)
  return list.some((item) => item.normalized === normalized)
}

export async function blockNickname(
  event: H3Event,
  nickname: string,
  blockedBy: string,
): Promise<BlockedNickname[]> {
  const clean = String(nickname || '').replace(/\s+/g, ' ').trim().slice(0, 20)
  const normalized = normalizeNickname(clean)
  if (!normalized) {
    throw createError({ statusCode: 400, statusMessage: '請提供要封鎖的暱稱。' })
  }
  const existing = await readBlockedNicknames(event)
  const next = [
    { nickname: clean, normalized, blockedAt: new Date().toISOString(), blockedBy },
    ...existing.filter((item) => item.normalized !== normalized),
  ]
  await writeBlocked(event, next)
  return next
}

export async function unblockNickname(
  event: H3Event,
  nickname: string,
): Promise<BlockedNickname[]> {
  const normalized = normalizeNickname(nickname)
  const existing = await readBlockedNicknames(event)
  const next = existing.filter((item) => item.normalized !== normalized)
  await writeBlocked(event, next)
  return next
}
