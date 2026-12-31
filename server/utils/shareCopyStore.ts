import type { H3Event } from 'h3'
import { getCloudflareKv } from '~/server/utils/cloudflareKv'
import { secureRandomToken, stripPersonalTicketFields } from '~/server/utils/tripStore'
import type { PlannerState } from '~/types/travel'
import { withoutPrivateNotes } from '~/utils/privateNotes'
import { sanitizeShareCopyDiff, type ShareCopyDiffSummary } from '~/utils/shareCopyDiff'

export interface ShareCopyRecord {
  id: string
  createdAt: string
  expiresAt: string
  plan: PlannerState
  /** 整理者給對方的一句話（選填） */
  note?: string
  /** 原本 vs 調整後路線差異摘要（選填） */
  diff?: ShareCopyDiffSummary
}

export type ShareCopyLookupResult =
  | { status: 'ok'; record: ShareCopyRecord; storageMode: 'cloudflare-kv' | 'memory' }
  | { status: 'expired' }

const STORAGE_PREFIX = 'share-copy:'
/** 預設保留 30 天（Cloudflare KV 到期自動清除，免人工清理） */
export const SHARE_COPY_TTL_SECONDS = 60 * 60 * 24 * 30
const MAX_PLAN_BYTES = 120 * 1024
const MAX_DAYS_ALLOWED = 21

const memoryStore = new Map<string, string>()

/**
 * 清理要放進限時複製快照的行程：
 * 1. 移除私人備註、訂房金額／聯絡人、個人票券購買來源與憑證連結
 * 2. 移除原稿雲端綁定與公開 slug（避免複製者蓋回原稿）
 * 3. 深拷貝確保後續原稿修改不影響已發出的快照
 */
export function sanitizeShareCopyPlan(raw: PlannerState): PlannerState {
  const cloned = JSON.parse(JSON.stringify(raw)) as PlannerState & {
    cloudTripId?: string
    cloudEditKey?: string
    publishedSlug?: string
  }
  const clean = stripPersonalTicketFields(withoutPrivateNotes(cloned) as PlannerState) as PlannerState & {
    cloudTripId?: string
    cloudEditKey?: string
    publishedSlug?: string
  }
  delete clean.cloudTripId
  delete clean.cloudEditKey
  delete clean.publishedSlug
  delete clean.privateNotes
  return clean
}

export function validateShareCopyPlan(plan: unknown): { ok: true; plan: PlannerState } | { ok: false; message: string } {
  if (!plan || typeof plan !== 'object') {
    return { ok: false, message: '缺少有效的行程內容' }
  }
  const candidate = plan as PlannerState
  if (!Array.isArray(candidate.days) || candidate.days.length === 0) {
    return { ok: false, message: '行程至少需要 1 天才能分享' }
  }
  if (candidate.days.length > MAX_DAYS_ALLOWED) {
    return { ok: false, message: `行程天數超過上限（最多 ${MAX_DAYS_ALLOWED} 天）` }
  }
  const totalStops = candidate.days.reduce((sum, d) => sum + (Array.isArray(d?.placeIds) ? d.placeIds.length : 0), 0)
  if (totalStops === 0) {
    return { ok: false, message: '請先排入至少 1 個景點或餐廳再分享' }
  }
  const bytes = new TextEncoder().encode(JSON.stringify(candidate)).byteLength
  if (bytes > MAX_PLAN_BYTES) {
    return { ok: false, message: '行程內容過大，無法建立分享快照' }
  }
  return { ok: true, plan: candidate }
}

export async function createShareCopySnapshot(
  rawPlan: PlannerState,
  event?: H3Event,
  options?: { ttlSeconds?: number; nowMs?: number; note?: string; diff?: ShareCopyDiffSummary }
): Promise<{ id: string; createdAt: string; expiresAt: string; storageMode: 'cloudflare-kv' | 'memory' }> {
  const nowMs = options?.nowMs ?? Date.now()
  const ttlSeconds = Math.max(60, Math.round(options?.ttlSeconds ?? SHARE_COPY_TTL_SECONDS))
  const id = secureRandomToken(8)
  const createdAt = new Date(nowMs).toISOString()
  const expiresAt = new Date(nowMs + ttlSeconds * 1000).toISOString()
  const cleanNote = typeof options?.note === 'string' ? options.note.trim().slice(0, 200) : ''
  const cleanDiff = sanitizeShareCopyDiff(options?.diff)
  const record: ShareCopyRecord = {
    id,
    createdAt,
    expiresAt,
    plan: sanitizeShareCopyPlan(rawPlan),
    ...(cleanNote ? { note: cleanNote } : {}),
    ...(cleanDiff ? { diff: cleanDiff } : {})
  }
  const serialized = JSON.stringify(record)
  const key = `${STORAGE_PREFIX}${id}`
  const kv = event ? getCloudflareKv(event, 'TRIPS_KV') : null
  if (kv) {
    await kv.put(key, serialized, { expirationTtl: ttlSeconds })
    return { id, createdAt, expiresAt, storageMode: 'cloudflare-kv' }
  }
  memoryStore.set(key, serialized)
  return { id, createdAt, expiresAt, storageMode: 'memory' }
}

export async function getShareCopySnapshot(
  id: string,
  event?: H3Event,
  nowMs: number = Date.now()
): Promise<ShareCopyLookupResult> {
  const cleanId = String(id || '').trim()
  if (!/^[a-z0-9]{6,16}$/i.test(cleanId)) {
    return { status: 'expired' }
  }
  const key = `${STORAGE_PREFIX}${cleanId}`
  const kv = event ? getCloudflareKv(event, 'TRIPS_KV') : null
  let raw: string | null = null
  let storageMode: 'cloudflare-kv' | 'memory' = 'memory'
  if (kv) {
    raw = await kv.get(key)
    storageMode = 'cloudflare-kv'
  } else {
    raw = memoryStore.get(key) ?? null
  }
  if (!raw) return { status: 'expired' }
  try {
    const parsed = JSON.parse(raw) as ShareCopyRecord
    const expMs = Date.parse(parsed.expiresAt)
    if (!Number.isFinite(expMs) || expMs <= nowMs) {
      if (!kv) memoryStore.delete(key)
      return { status: 'expired' }
    }
    return {
      status: 'ok',
      storageMode,
      record: {
        ...parsed,
        // 讀取時再消毒一次，雙重防線不外洩私人欄位
        plan: sanitizeShareCopyPlan(parsed.plan)
      }
    }
  } catch {
    return { status: 'expired' }
  }
}
