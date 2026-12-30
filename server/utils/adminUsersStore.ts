import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import { getCloudflareKv } from '~/server/utils/cloudflareKv'

export type AdminRole = 'admin' | 'editor'

export interface AdminUserRecord {
  id: string
  email: string
  name: string
  role: AdminRole
  passwordHash: string
  passwordSalt: string
  tokenVersion: number
  createdAt: string
  updatedAt: string
}

export interface PublicAdminUser {
  id: string
  email: string
  name: string
  role: AdminRole
  createdAt: string
  updatedAt: string
}

const USERS_KV_KEY = 'admin:users:v1'
let memoryUsers: AdminUserRecord[] = []

export function __resetAdminUsersForTests(): void {
  memoryUsers = []
}

export function hashAdminPassword(password: string, salt?: string): { hash: string; salt: string } {
  const usedSalt = salt || randomBytes(16).toString('hex')
  const derived = scryptSync(password, usedSalt, 64).toString('hex')
  return { hash: derived, salt: usedSalt }
}

export function verifyAdminPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!password || !salt || !expectedHash) return false
  try {
    const derived = scryptSync(password, salt, 64)
    const expected = Buffer.from(expectedHash, 'hex')
    if (derived.length !== expected.length) return false
    return timingSafeEqual(derived, expected)
  } catch {
    return false
  }
}

export function toPublicAdminUser(u: AdminUserRecord): PublicAdminUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt
  }
}

async function readRawUsers(event?: H3Event): Promise<AdminUserRecord[]> {
  const kv = getCloudflareKv(event)
  if (kv) {
    const raw = await kv.get(USERS_KV_KEY, 'json')
    return Array.isArray(raw) ? (raw as AdminUserRecord[]) : []
  }
  return [...memoryUsers]
}

async function writeRawUsers(event: H3Event | undefined, list: AdminUserRecord[]): Promise<void> {
  const kv = getCloudflareKv(event)
  if (kv) {
    await kv.put(USERS_KV_KEY, JSON.stringify(list))
  } else {
    memoryUsers = [...list]
  }
}

/**
 * 若環境變數設定了 ADMIN_BOOTSTRAP_EMAIL 與 ADMIN_BOOTSTRAP_PASSWORD（至少 10 碼），
 * 且清單中尚無該帳號時自動建立首位管理員（不寫死密碼於程式碼中）。
 */
async function ensureBootstrapAdmin(event?: H3Event, list?: AdminUserRecord[]): Promise<AdminUserRecord[]> {
  const current = list ?? (await readRawUsers(event))
  const cfEnv = (event?.context as { cloudflare?: { env?: Record<string, string> } } | undefined)
    ?.cloudflare?.env
  const email = String(cfEnv?.ADMIN_BOOTSTRAP_EMAIL || process.env.ADMIN_BOOTSTRAP_EMAIL || '')
    .trim()
    .toLowerCase()
  const password = String(
    cfEnv?.ADMIN_BOOTSTRAP_PASSWORD || process.env.ADMIN_BOOTSTRAP_PASSWORD || ''
  )
  if (!email || password.length < 10) return current
  if (current.some((u) => u.email.toLowerCase() === email)) return current

  const { hash, salt } = hashAdminPassword(password)
  const now = new Date().toISOString()
  const next: AdminUserRecord[] = [
    ...current,
    {
      id: `adm_${randomBytes(6).toString('hex')}`,
      email,
      name: '系統管理員',
      role: 'admin',
      passwordHash: hash,
      passwordSalt: salt,
      tokenVersion: 1,
      createdAt: now,
      updatedAt: now
    }
  ]
  await writeRawUsers(event, next)
  return next
}

export async function listAdminUsers(event?: H3Event): Promise<AdminUserRecord[]> {
  const list = await readRawUsers(event)
  return ensureBootstrapAdmin(event, list)
}

export async function findAdminUserByEmail(
  event: H3Event | undefined,
  email: string
): Promise<AdminUserRecord | undefined> {
  const target = email.trim().toLowerCase()
  const list = await listAdminUsers(event)
  return list.find((u) => u.email.toLowerCase() === target)
}

export async function findAdminUserById(
  event: H3Event | undefined,
  id: string
): Promise<AdminUserRecord | undefined> {
  const list = await listAdminUsers(event)
  return list.find((u) => u.id === id)
}

export async function createAdminUser(
  event: H3Event | undefined,
  input: { email: string; name: string; role: AdminRole; password: string }
): Promise<AdminUserRecord> {
  const email = input.email.trim().toLowerCase()
  const list = await listAdminUsers(event)
  if (list.some((u) => u.email.toLowerCase() === email)) {
    throw createError({
      statusCode: 409,
      statusMessage: '此電子信箱已被使用，請改用其他信箱。'
    })
  }
  const { hash, salt } = hashAdminPassword(input.password)
  const now = new Date().toISOString()
  const record: AdminUserRecord = {
    id: `adm_${randomBytes(6).toString('hex')}`,
    email,
    name: input.name.trim(),
    role: input.role,
    passwordHash: hash,
    passwordSalt: salt,
    tokenVersion: 1,
    createdAt: now,
    updatedAt: now
  }
  await writeRawUsers(event, [...list, record])
  return record
}

export async function updateAdminUser(
  event: H3Event | undefined,
  id: string,
  patch: { name?: string; role?: AdminRole; password?: string; email?: string },
  actorId?: string
): Promise<AdminUserRecord> {
  const list = await listAdminUsers(event)
  const idx = list.findIndex((u) => u.id === id)
  if (idx === -1) {
    throw createError({ statusCode: 404, statusMessage: '找不到指定的帳號。' })
  }
  const existing = list[idx]!

  if (actorId && actorId === existing.id && patch.role && patch.role !== existing.role) {
    throw createError({
      statusCode: 400,
      statusMessage: '無法變更自己的權限角色，請由其他管理員操作。'
    })
  }

  let nextEmail = existing.email
  if (patch.email) {
    const cleaned = patch.email.trim().toLowerCase()
    if (cleaned !== existing.email && list.some((u) => u.email.toLowerCase() === cleaned)) {
      throw createError({
        statusCode: 409,
        statusMessage: '此電子信箱已被使用，請改用其他信箱。'
      })
    }
    nextEmail = cleaned
  }

  let passwordHash = existing.passwordHash
  let passwordSalt = existing.passwordSalt
  let tokenVersion = existing.tokenVersion
  if (patch.password) {
    const hashed = hashAdminPassword(patch.password)
    passwordHash = hashed.hash
    passwordSalt = hashed.salt
    // 變更密碼後遞增版本號，強制該帳號所有既有登入立即失效
    tokenVersion = existing.tokenVersion + 1
  }

  const updated: AdminUserRecord = {
    ...existing,
    email: nextEmail,
    name: patch.name !== undefined ? patch.name.trim() : existing.name,
    role: patch.role ?? existing.role,
    passwordHash,
    passwordSalt,
    tokenVersion,
    updatedAt: new Date().toISOString()
  }
  const next = [...list]
  next[idx] = updated
  await writeRawUsers(event, next)
  return updated
}

export async function deleteAdminUser(
  event: H3Event | undefined,
  id: string,
  actorId?: string
): Promise<void> {
  if (actorId && actorId === id) {
    throw createError({
      statusCode: 400,
      statusMessage: '無法刪除目前登入中的自己帳號。'
    })
  }
  const list = await listAdminUsers(event)
  const target = list.find((u) => u.id === id)
  if (!target) {
    throw createError({ statusCode: 404, statusMessage: '找不到指定的帳號。' })
  }
  const next = list.filter((u) => u.id !== id)
  await writeRawUsers(event, next)
}
