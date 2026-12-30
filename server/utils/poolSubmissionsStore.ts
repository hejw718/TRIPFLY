import type { H3Event } from 'h3'
import { getCloudflareKv, isCloudflareRuntime } from '~/server/utils/cloudflareKv'

export type PoolSubmissionKind = 'meal' | 'snack' | 'spot'
export type PoolSubmissionStatus = 'pending' | 'approved' | 'rejected'

export interface PoolSubmission {
  id: string
  citySlug: string
  cityName: string
  name: string
  kind: PoolSubmissionKind
  station?: string
  mapUrl?: string
  reason: string
  authorName?: string
  photoDataUrl?: string
  status: PoolSubmissionStatus
  createdAt: string
  updatedAt?: string
  reviewedAt?: string
  reviewedBy?: string
}

const STORAGE_KEY = 'pool-submissions:v1'
const MAX_STORED = 500
let memorySubmissions: PoolSubmission[] | null = null

export function __resetPoolSubmissionsForTests(): void {
  memorySubmissions = []
}

export async function readPoolSubmissions(event?: H3Event): Promise<PoolSubmission[]> {
  const kv = getCloudflareKv(event)
  if (kv) {
    try {
      const list = await kv.get(STORAGE_KEY, 'json')
      return Array.isArray(list) ? (list as PoolSubmission[]) : []
    } catch {
      return []
    }
  }
  if (memorySubmissions !== null) return [...memorySubmissions]
  try {
    const list = await useStorage('data').getItem<PoolSubmission[]>(STORAGE_KEY)
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export async function writePoolSubmissions(event: H3Event | undefined, list: PoolSubmission[]): Promise<void> {
  const trimmed = list.slice(0, MAX_STORED)
  const kv = getCloudflareKv(event)
  if (!kv && event && isCloudflareRuntime(event)) {
    throw createError({
      statusCode: 503,
      statusMessage: '資料暫時無法儲存：伺服器尚未綁定 TRIPS_KV，請稍後再試。'
    })
  }
  if (kv) {
    await kv.put(STORAGE_KEY, JSON.stringify(trimmed))
    return
  }
  if (memorySubmissions !== null) {
    memorySubmissions = [...trimmed]
    return
  }
  try {
    await useStorage('data').setItem(STORAGE_KEY, trimmed)
  } catch {
    memorySubmissions = [...trimmed]
  }
}

export function createSubmissionId(): string {
  const rand = Math.random().toString(36).slice(2, 8)
  return `sub_${Date.now().toString(36)}_${rand}`
}
