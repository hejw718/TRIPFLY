import type { H3Event } from 'h3'
import { getCloudflareKv } from '~/server/utils/cloudflareKv'
import { sanitizeHttpUrl } from '~/server/utils/contentModeration'
import type { PlannerState } from '~/types/travel'

export interface CloudTripRecord {
  id: string
  editKey: string
  version: number
  createdAt: string
  updatedAt: string
  plan: PlannerState
}

export interface PublicCloudTripPayload {
  id: string
  version: number
  createdAt: string
  updatedAt: string
  plan: PlannerState
  storageMode: 'cloudflare-kv' | 'memory'
}

const STORAGE_PREFIX = 'cloud-trip:'
// 雲端行程保留 180 天，避免過期資料無限累積（每次更新都會刷新 TTL）
const KV_TTL_SECONDS = 60 * 60 * 24 * 180

// 單筆行程 JSON 上限 120 KB，防止惡意大封包灌爆 KV 配額
const MAX_PLAN_BYTES = 120 * 1024
const MAX_DAYS_ALLOWED = 21

// 使用 Web Crypto API 密碼學安全亂數，防止 ID 與共編金鑰被預測
function secureRandomToken(length: number): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789'
  const bytes = new Uint8Array(length)
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  let out = ''
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length]
  }
  return out
}

export function validateAndSanitizePlan(plan: PlannerState): {
  ok: boolean
  reason?: string
  sanitized?: PlannerState
} {
  if (!plan || !Array.isArray(plan.days)) {
    return { ok: false, reason: '行程資料格式不正確。' }
  }
  if (plan.days.length > MAX_DAYS_ALLOWED) {
    return { ok: false, reason: `單趟行程最多支援 ${MAX_DAYS_ALLOWED} 天。` }
  }
  const serialized = JSON.stringify(plan)
  if (serialized.length > MAX_PLAN_BYTES) {
    return { ok: false, reason: '行程資料過大（超過 120 KB 上限），請精簡後再同步。' }
  }

  // 清理所有外部票券網址，只允許 http:// 與 https://
  const sanitizedDays = plan.days.map((day) => {
    if (!day.tickets) return day
    const cleanedTickets: typeof day.tickets = {}
    for (const [k, ticket] of Object.entries(day.tickets)) {
      if (!ticket) continue
      cleanedTickets[Number(k)] = {
        ...ticket,
        ticketUrl: sanitizeHttpUrl(ticket.ticketUrl),
      }
    }
    return { ...day, tickets: cleanedTickets }
  })

  let cleanedOwnedLinks: Record<string, string> | undefined = plan.ownedPassLinks
  if (plan.ownedPassLinks) {
    cleanedOwnedLinks = {}
    for (const [k, rawUrl] of Object.entries(plan.ownedPassLinks)) {
      const safe = sanitizeHttpUrl(rawUrl)
      if (safe) cleanedOwnedLinks[k] = safe
    }
  }

  return {
    ok: true,
    sanitized: {
      ...plan,
      days: sanitizedDays,
      ownedPassLinks: cleanedOwnedLinks,
    },
  }
}

async function readRawRecord(
  id: string,
  event?: H3Event,
): Promise<{ record: CloudTripRecord | null; storageMode: 'cloudflare-kv' | 'memory' }> {
  const key = `${STORAGE_PREFIX}${id}`
  const kv = getCloudflareKv(event)
  if (kv) {
    const raw = await kv.get(key, 'json')
    return {
      record: (raw as CloudTripRecord | null) || null,
      storageMode: 'cloudflare-kv',
    }
  }
  const storage = useStorage('data')
  const raw = await storage.getItem<CloudTripRecord>(key)
  return {
    record: raw || null,
    storageMode: 'memory',
  }
}

async function writeRawRecord(
  record: CloudTripRecord,
  event?: H3Event,
): Promise<'cloudflare-kv' | 'memory'> {
  const key = `${STORAGE_PREFIX}${record.id}`
  const kv = getCloudflareKv(event)
  if (kv) {
    await kv.put(key, JSON.stringify(record), { expirationTtl: KV_TTL_SECONDS })
    return 'cloudflare-kv'
  }
  const storage = useStorage('data')
  await storage.setItem(key, record)
  return 'memory'
}

export async function createCloudTrip(
  plan: PlannerState,
  event?: H3Event,
): Promise<{ record: CloudTripRecord; storageMode: 'cloudflare-kv' | 'memory' }> {
  let id = secureRandomToken(10)
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = await readRawRecord(id, event)
    if (!existing.record) break
    id = secureRandomToken(10)
  }

  const now = new Date().toISOString()
  const record: CloudTripRecord = {
    id,
    editKey: secureRandomToken(20),
    version: 1,
    createdAt: now,
    updatedAt: now,
    plan: {
      ...plan,
      id,
    },
  }

  const storageMode = await writeRawRecord(record, event)
  return { record, storageMode }
}

export async function getCloudTrip(
  id: string,
  event?: H3Event,
): Promise<PublicCloudTripPayload | null> {
  const cleanId = id.trim().toLowerCase()
  if (!cleanId) return null
  const { record, storageMode } = await readRawRecord(cleanId, event)
  if (!record) return null
  return {
    id: record.id,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    plan: record.plan,
    storageMode,
  }
}

export type UpdateCloudTripResult =
  | {
      status: 'ok'
      trip: PublicCloudTripPayload
    }
  | {
      status: 'not_found'
    }
  | {
      status: 'forbidden'
    }
  | {
      status: 'conflict'
      latest: PublicCloudTripPayload
    }

export async function updateCloudTrip(
  id: string,
  editKey: string,
  expectedVersion: number | undefined,
  plan: PlannerState,
  event?: H3Event,
): Promise<UpdateCloudTripResult> {
  const cleanId = id.trim().toLowerCase()
  const { record, storageMode } = await readRawRecord(cleanId, event)
  if (!record) {
    return { status: 'not_found' }
  }
  if (!editKey || record.editKey !== editKey.trim()) {
    return { status: 'forbidden' }
  }
  if (typeof expectedVersion === 'number' && expectedVersion > 0 && record.version !== expectedVersion) {
    return {
      status: 'conflict',
      latest: {
        id: record.id,
        version: record.version,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        plan: record.plan,
        storageMode,
      },
    }
  }

  const nextRecord: CloudTripRecord = {
    ...record,
    version: record.version + 1,
    updatedAt: new Date().toISOString(),
    plan: {
      ...plan,
      id: record.id,
    },
  }
  const savedMode = await writeRawRecord(nextRecord, event)
  return {
    status: 'ok',
    trip: {
      id: nextRecord.id,
      version: nextRecord.version,
      createdAt: nextRecord.createdAt,
      updatedAt: nextRecord.updatedAt,
      plan: nextRecord.plan,
      storageMode: savedMode,
    },
  }
}

export async function verifyCloudTripEditKey(
  id: string,
  editKey: string,
  event?: H3Event,
): Promise<PublicCloudTripPayload | null> {
  const cleanId = id.trim().toLowerCase()
  if (!cleanId || !editKey) return null
  const { record, storageMode } = await readRawRecord(cleanId, event)
  if (!record || record.editKey !== editKey.trim()) return null
  return {
    id: record.id,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    plan: record.plan,
    storageMode,
  }
}
