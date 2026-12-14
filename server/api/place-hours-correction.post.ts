// 使用者修正營業時間：先進待確認清單，不直接覆蓋全站快取。
// 同地點累積 2 個不同 IP 回報相同時間 → 自動覆蓋快取並標記 community 驗證，
// 之後 AI 重查不會蓋掉。IP 頻率限制：每 IP 每小時 10 次。
import { formatHoursText, placeHoursKey, type PlaceHoursRecord } from './place-hours.post'
import { enforceRateLimit } from '~/server/utils/rateLimit'

interface Correction {
  openHours: string
  ips: string[]
  firstAt: string
  lastAt: string
}

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'place-hours-correction', 20, 10 * 60 * 1000)
  const body = await readBody<{
    name?: string
    lat?: number
    lng?: number
    open?: string
    close?: string
    closedDays?: string[]
    is24h?: boolean
    closedPermanently?: boolean
  }>(event).catch(() => null)
  const name = String(body?.name || '').trim().slice(0, 80)
  const openHours = body ? formatHoursText(body) : ''
  if (!name || !openHours) return { ok: false, status: 'invalid' }

  const cfEnv = (event?.context as any)?.cloudflare?.env || {}
  const kv = cfEnv.TRIPS_KV
  if (!kv) return { ok: true, status: 'local-only' }

  const ip =
    getHeader(event, 'cf-connecting-ip') ||
    getHeader(event, 'x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'

  // IP 頻率限制
  const rateKey = `place-hours-rate:v1:${ip}:${new Date().toISOString().slice(0, 13)}`
  try {
    const count = Number((await kv.get(rateKey)) || 0)
    if (count >= 10) return { ok: false, status: 'rate-limited' }
    await kv.put(rateKey, String(count + 1), { expirationTtl: 3700 })
  } catch { /* 限流失敗不擋 */ }

  const cacheKey = placeHoursKey(name, body?.lat, body?.lng)
  const pendingKey = `place-hours-pending:v1:${cacheKey.replace(/^place-hours:v\d+:/, '')}`

  let pending: Correction[] = []
  try {
    pending = ((await kv.get(pendingKey, 'json')) as Correction[] | null) || []
  } catch { pending = [] }

  const now = new Date().toISOString()
  let entry = pending.find((c) => c.openHours === openHours)
  if (!entry) {
    entry = { openHours, ips: [], firstAt: now, lastAt: now }
    pending.push(entry)
  }
  if (!entry.ips.includes(ip)) entry.ips.push(ip)
  entry.lastAt = now

  if (entry.ips.length >= 2) {
    const record: PlaceHoursRecord = { openHours, source: 'community', updatedAt: now }
    await kv.put(cacheKey, JSON.stringify(record)).catch(() => {})
    await kv.delete(pendingKey).catch(() => {})
    return { ok: true, status: 'verified' }
  }

  await kv.put(pendingKey, JSON.stringify(pending)).catch(() => {})
  return { ok: true, status: 'pending' }
})
