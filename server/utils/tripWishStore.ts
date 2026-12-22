// 許願池存在雲端行程旁的獨立 key（不放在 plan 裡）：旅伴同時丟、同時 +1
// 不會被整份行程同步互蓋；要共編金鑰才讀寫得到，公開頁、唯讀手冊拿不到。
import type { H3Event } from 'h3'
import { getCloudflareKv } from '~/server/utils/cloudflareKv'
import { verifyCloudTripEditKey } from '~/server/utils/tripStore'
import type { TripWish } from '~/types/travel'
import { TRIP_EDIT_KEY_HEADER } from '~/utils/privateNotes'
import { sanitizeWishes } from '~/utils/tripWishes'

const PREFIX = 'cloud-trip-wishes:'
// 跟雲端行程一樣留 180 天，每次寫入刷新
const TTL_SECONDS = 60 * 60 * 24 * 180

export async function readTripWishes(id: string, event?: H3Event): Promise<TripWish[]> {
  const key = PREFIX + id
  const kv = getCloudflareKv(event)
  const raw = kv ? await kv.get(key, 'json') : await useStorage('data').getItem(key)
  return sanitizeWishes((raw as { wishes?: unknown } | null)?.wishes)
}

export async function writeTripWishes(id: string, wishes: TripWish[], event?: H3Event): Promise<void> {
  const key = PREFIX + id
  const value = { wishes: sanitizeWishes(wishes), updatedAt: new Date().toISOString() }
  const kv = getCloudflareKv(event)
  if (kv) await kv.put(key, JSON.stringify(value), { expirationTtl: TTL_SECONDS })
  else await useStorage('data').setItem(key, value)
}

/** 驗共編金鑰：行程不存在 404、金鑰不對 403；通過回傳乾淨的行程 id */
export async function requireTripEditor(event: H3Event): Promise<string> {
  const id = String(getRouterParam(event, 'id') || '').trim().toLowerCase()
  if (!id) throw createError({ statusCode: 400, statusMessage: '缺少行程代碼。' })
  const editKey = String(getRequestHeader(event, TRIP_EDIT_KEY_HEADER) || '').trim()
  if (!editKey) throw createError({ statusCode: 403, statusMessage: '要用共編連結打開才能看許願池。' })
  const trip = await verifyCloudTripEditKey(id, editKey, event)
  if (!trip) throw createError({ statusCode: 403, statusMessage: '共編金鑰無效，或行程已不存在。' })
  return id
}
