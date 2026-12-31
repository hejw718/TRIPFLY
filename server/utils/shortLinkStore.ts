import type { H3Event } from 'h3'
import { getCloudflareKv } from '~/server/utils/cloudflareKv'
import { secureRandomToken } from '~/server/utils/tripStore'

export interface ShortLinkRecord {
  code: string
  /** 僅允許站內相對路徑（以 / 開頭，禁止開放重定向） */
  targetPath: string
  label: string
  utmSource: string
  utmMedium: string
  utmCampaign: string
  clicks: number
  createdAt: string
  lastClickedAt?: string
}

export interface CreateShortLinkInput {
  code?: string
  targetPath: string
  label?: string
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
}

const ITEM_PREFIX = 'short-link:'
const INDEX_KEY = 'short-links:codes'
const MAX_LINKS = 500
const CODE_RE = /^[a-z0-9][a-z0-9-]{1,31}$/

const memoryStore = new Map<string, string>()

async function kvGet(key: string, event?: H3Event): Promise<string | null> {
  const kv = event ? getCloudflareKv(event, 'TRIPS_KV') : null
  if (kv) return await kv.get(key)
  return memoryStore.get(key) ?? null
}

async function kvPut(key: string, value: string, event?: H3Event): Promise<void> {
  const kv = event ? getCloudflareKv(event, 'TRIPS_KV') : null
  if (kv) {
    await kv.put(key, value)
    return
  }
  memoryStore.set(key, value)
}

async function kvDelete(key: string, event?: H3Event): Promise<void> {
  const kv = event ? getCloudflareKv(event, 'TRIPS_KV') : null
  if (kv) {
    await kv.delete(key)
    return
  }
  memoryStore.delete(key)
}

/** 驗證並正規化站內目標路徑（支援貼完整 tripfly.pages.dev 網址，自動剝成相對路徑） */
export function normalizeInternalTargetPath(raw: string): string | null {
  const trimmed = String(raw || '').trim()
  if (!trimmed || trimmed.length > 500) return null

  let candidate = trimmed
  if (/^https?:\/\//i.test(candidate)) {
    try {
      const parsed = new URL(candidate)
      if (!/^(?:tripfly\.pages\.dev|localhost|127\.0\.0\.1)$/i.test(parsed.hostname)) {
        return null
      }
      candidate = `${parsed.pathname}${parsed.search}${parsed.hash}`
    } catch {
      return null
    }
  }

  // 禁止 //evil.com 與非 / 開頭的開放重定向
  if (!candidate.startsWith('/') || candidate.startsWith('//')) return null
  // 禁止連回自己形成無窮跳轉
  if (candidate === '/r' || candidate.startsWith('/r/')) return null
  return candidate
}

export function normalizeShortCode(raw?: string): string | null {
  const cleaned = String(raw || '').trim().toLowerCase()
  if (!cleaned) return secureRandomToken(5).toLowerCase()
  if (!CODE_RE.test(cleaned)) return null
  return cleaned
}

function cleanUtmField(raw: string | undefined, fallback: string, maxLen = 48): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^\w-]/g, '')
    .slice(0, maxLen)
  return cleaned || fallback
}

/** 依短網址設定組出帶完整標準 UTM 的站內跳轉路徑 */
export function buildShortLinkRedirectPath(record: ShortLinkRecord): string {
  const url = new URL(record.targetPath, 'https://tripfly.pages.dev')
  if (record.utmSource && !url.searchParams.has('utm_source')) {
    url.searchParams.set('utm_source', record.utmSource)
  }
  if (record.utmMedium && !url.searchParams.has('utm_medium')) {
    url.searchParams.set('utm_medium', record.utmMedium)
  }
  if (record.utmCampaign && !url.searchParams.has('utm_campaign')) {
    url.searchParams.set('utm_campaign', record.utmCampaign)
  }
  return `${url.pathname}${url.search}${url.hash}`
}

async function readCodeIndex(event?: H3Event): Promise<string[]> {
  const raw = await kvGet(INDEX_KEY, event)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((c): c is string => typeof c === 'string') : []
  } catch {
    return []
  }
}

export async function getShortLink(code: string, event?: H3Event): Promise<ShortLinkRecord | null> {
  const clean = String(code || '').trim().toLowerCase()
  if (!CODE_RE.test(clean)) return null
  const raw = await kvGet(`${ITEM_PREFIX}${clean}`, event)
  if (!raw) return null
  try {
    return JSON.parse(raw) as ShortLinkRecord
  } catch {
    return null
  }
}

export async function listShortLinks(event?: H3Event): Promise<ShortLinkRecord[]> {
  const codes = await readCodeIndex(event)
  if (!codes.length) return []
  const items = await Promise.all(codes.map((c) => getShortLink(c, event)))
  return items
    .filter((item): item is ShortLinkRecord => Boolean(item))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function upsertShortLink(
  input: CreateShortLinkInput,
  event?: H3Event
): Promise<{ ok: true; record: ShortLinkRecord } | { ok: false; message: string }> {
  const targetPath = normalizeInternalTargetPath(input.targetPath)
  if (!targetPath) {
    return { ok: false, message: '目標網址必須是站內路徑（例如 /pool/busan）或 tripfly.pages.dev 網址' }
  }
  const code = normalizeShortCode(input.code)
  if (!code) {
    return { ok: false, message: '短碼請用 2–32 碼小寫英文、數字或連字號（例如 busan-bbq）' }
  }

  const existing = await getShortLink(code, event)
  const codes = await readCodeIndex(event)
  if (!existing && codes.length >= MAX_LINKS) {
    return { ok: false, message: `短網址已達上限（${MAX_LINKS} 條），請先刪除舊連結` }
  }

  const record: ShortLinkRecord = {
    code,
    targetPath,
    label: String(input.label || '').trim().slice(0, 80),
    utmSource: cleanUtmField(input.utmSource, 'threads', 32),
    utmMedium: cleanUtmField(input.utmMedium, 'social', 32),
    utmCampaign: cleanUtmField(input.utmCampaign, '', 48),
    clicks: existing?.clicks ?? 0,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
    ...(existing?.lastClickedAt ? { lastClickedAt: existing.lastClickedAt } : {})
  }

  await kvPut(`${ITEM_PREFIX}${code}`, JSON.stringify(record), event)
  if (!codes.includes(code)) {
    await kvPut(INDEX_KEY, JSON.stringify([code, ...codes]), event)
  }
  return { ok: true, record }
}

export async function deleteShortLink(code: string, event?: H3Event): Promise<boolean> {
  const clean = String(code || '').trim().toLowerCase()
  if (!CODE_RE.test(clean)) return false
  await kvDelete(`${ITEM_PREFIX}${clean}`, event)
  const codes = await readCodeIndex(event)
  const next = codes.filter((c) => c !== clean)
  if (next.length !== codes.length) {
    await kvPut(INDEX_KEY, JSON.stringify(next), event)
  }
  return true
}

export async function recordShortLinkClick(code: string, event?: H3Event): Promise<void> {
  const item = await getShortLink(code, event)
  if (!item) return
  const updated: ShortLinkRecord = {
    ...item,
    clicks: (item.clicks || 0) + 1,
    lastClickedAt: new Date().toISOString()
  }
  await kvPut(`${ITEM_PREFIX}${item.code}`, JSON.stringify(updated), event)
}
