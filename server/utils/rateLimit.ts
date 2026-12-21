// 限流（兩層）：
// 1. enforceRateLimit：每個執行個體記憶體裡依 IP 計數，擋同一人短時間大量請求。
//    不寫 KV、不花錢；Cloudflare 會開多個執行個體，所以只是第一道、不是精確上限。
// 2. reserveAiQuota：真的要呼叫 Gemini（快取沒命中）時才用 KV 記「每 IP 每小時」與「全站每天」次數，
//    跨執行個體有效。KV 寫入有額度，所以只在這一步寫；KV 出錯時放行，不誤傷使用者。
import type { H3Event } from 'h3'
import { createError, getHeader, setResponseHeader } from 'h3'

export function clientIp(event: H3Event): string {
  return (
    getHeader(event, 'cf-connecting-ip') ||
    getHeader(event, 'x-forwarded-for')?.split(',')[0]?.trim() ||
    'local'
  )
}

/** 固定時間窗計數器（純邏輯，可測）。超過上限回 ok:false 與還要等幾秒。 */
export function createWindowCounter(maxKeys = 5000) {
  const windows = new Map<string, { count: number; resetAt: number }>()
  return {
    hit(key: string, max: number, windowMs: number, now = Date.now()): { ok: boolean; retryAfterSec: number } {
      let w = windows.get(key)
      if (!w || now >= w.resetAt) {
        // 記憶體保護：太多 key 時先清掉過期的，還是太多就整個清空
        if (windows.size >= maxKeys) {
          for (const [k, v] of windows) if (now >= v.resetAt) windows.delete(k)
          if (windows.size >= maxKeys) windows.clear()
        }
        w = { count: 0, resetAt: now + windowMs }
        windows.set(key, w)
      }
      if (w.count >= max) {
        return { ok: false, retryAfterSec: Math.max(1, Math.ceil((w.resetAt - now) / 1000)) }
      }
      w.count++
      return { ok: true, retryAfterSec: 0 }
    },
    size: () => windows.size
  }
}

const memoryCounter = createWindowCounter()

/** 不拋錯版本：回傳是否放行 */
export function checkRateLimit(event: H3Event, bucket: string, max: number, windowMs: number): boolean {
  return memoryCounter.hit(`${bucket}:${clientIp(event)}`, max, windowMs).ok
}

/** 超過就回 429（含 Retry-After），呼叫端前端都有 catch，會降級處理 */
export function enforceRateLimit(event: H3Event, bucket: string, max: number, windowMs: number): void {
  const r = memoryCounter.hit(`${bucket}:${clientIp(event)}`, max, windowMs)
  if (r.ok) return
  setResponseHeader(event, 'Retry-After', r.retryAfterSec)
  throw createError({ statusCode: 429, statusMessage: '請求太頻繁，請稍後再試。' })
}

// ── Gemini 額度（KV）──
export const AI_HOURLY_LIMIT_PER_IP: Record<string, number> = {
  'city-places': 10,
  'destination-profile': 20,
  'parse-booking': 10,
  'parse-route-text': 10,
  'place-hours': 100
}
export const AI_DAILY_LIMIT_DEFAULT = 1000

interface KvLike {
  get(key: string): Promise<string | null>
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>
}

/** 計數鍵：每 IP 每小時一個、全站每天一個（UTC），過期由 KV 自動刪 */
export function aiQuotaKeys(bucket: string, ip: string, now = new Date()) {
  const iso = now.toISOString()
  return {
    ipKey: `ratelimit:ai:${bucket}:${ip}:${iso.slice(0, 13)}`,
    dayKey: `ratelimit:ai:all:${iso.slice(0, 10)}`
  }
}

/**
 * 呼叫 Gemini 前先登記一次。超過每 IP 每小時或全站每天上限回 false（呼叫端回空結果，不呼叫 Gemini）。
 * 沒有 KV（本機）或 KV 出錯時放行。
 */
export async function reserveAiQuotaWith(
  kv: KvLike | null | undefined,
  bucket: string,
  ip: string,
  dailyLimit: number,
  now = new Date()
): Promise<boolean> {
  if (!kv) return true
  const hourly = AI_HOURLY_LIMIT_PER_IP[bucket] ?? 20
  const { ipKey, dayKey } = aiQuotaKeys(bucket, ip, now)
  try {
    const [ipRaw, dayRaw] = await Promise.all([kv.get(ipKey), kv.get(dayKey)])
    const ipCount = Number(ipRaw) || 0
    const dayCount = Number(dayRaw) || 0
    if (ipCount >= hourly || dayCount >= dailyLimit) return false
    await Promise.all([
      kv.put(ipKey, String(ipCount + 1), { expirationTtl: 2 * 3600 }),
      kv.put(dayKey, String(dayCount + 1), { expirationTtl: 2 * 86400 })
    ])
  } catch {
    // KV 讀寫失敗（含同 key 每秒寫入上限）放行
  }
  return true
}

export async function reserveAiQuota(event: H3Event, bucket: string): Promise<boolean> {
  const cfEnv = (event?.context as any)?.cloudflare?.env || {}
  const dailyLimit = Number(cfEnv.GEMINI_DAILY_LIMIT) || AI_DAILY_LIMIT_DEFAULT
  return reserveAiQuotaWith(cfEnv.TRIPS_KV, bucket, clientIp(event), dailyLimit)
}
