import type { H3Event } from 'h3'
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

interface CloudflareKVNamespaceLike {
  get: (key: string, type?: 'text' | 'json') => Promise<unknown>
  put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>
}

const STORAGE_PREFIX = 'cloud-trip:'
// 雲端行程保留 180 天，避免過期資料無限累積（每次更新都會刷新 TTL）
const KV_TTL_SECONDS = 60 * 60 * 24 * 180

function randomToken(length: number): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789'
  let out = ''
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)]
  }
  return out
}

function getCloudflareKv(event?: H3Event): CloudflareKVNamespaceLike | null {
  const env = (event?.context as { cloudflare?: { env?: Record<string, unknown> } } | undefined)
    ?.cloudflare?.env
  const kv = env?.TRIPS_KV as CloudflareKVNamespaceLike | undefined
  if (kv && typeof kv.get === 'function' && typeof kv.put === 'function') {
    return kv
  }
  return null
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
  let id = randomToken(6)
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = await readRawRecord(id, event)
    if (!existing.record) break
    id = randomToken(6)
  }

  const now = new Date().toISOString()
  const record: CloudTripRecord = {
    id,
    editKey: randomToken(12),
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
