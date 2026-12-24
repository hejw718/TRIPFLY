// 分帳本：獨立的一份資料（不用先排行程），代碼＋共編金鑰跟雲端行程同一套產生方式。
// 金鑰放在分享連結的 #key=（瀏覽器不會送到伺服器紀錄）；讀寫都要帶金鑰標頭。
// 行程掛的分帳本存在行程旁的獨立 key（cloud-trip-split:<行程>），要行程共編金鑰才拿得到。
import type { H3Event } from 'h3'
import { getCloudflareKv } from '~/server/utils/cloudflareKv'
import { secureRandomToken } from '~/server/utils/tripStore'
import { SPLIT_KEY_HEADER } from '~/utils/splitLinks'
import { sanitizeSplitBook, type SplitBook } from '~/utils/splitBill'

const PREFIX = 'split-book:'
const TRIP_LINK_PREFIX = 'cloud-trip-split:'
// 跟雲端行程一樣留 180 天，每次寫入刷新
const TTL_SECONDS = 60 * 60 * 24 * 180

interface SplitRecord {
  id: string
  editKey: string
  book: SplitBook
}

async function readJson<T>(key: string, event?: H3Event): Promise<T | null> {
  const kv = getCloudflareKv(event)
  return ((kv ? await kv.get(key, 'json') : await useStorage('data').getItem(key)) as T | null) || null
}

async function writeJson(key: string, value: unknown, event?: H3Event): Promise<void> {
  const kv = getCloudflareKv(event)
  if (kv) await kv.put(key, JSON.stringify(value), { expirationTtl: TTL_SECONDS })
  else await useStorage("data").setItem(key, value as never)
}

export async function createSplitBook(book: SplitBook, event?: H3Event): Promise<SplitRecord> {
  let id = secureRandomToken(10)
  for (let i = 0; i < 5 && (await readJson(PREFIX + id, event)); i++) id = secureRandomToken(10)
  const record: SplitRecord = { id, editKey: secureRandomToken(20), book: sanitizeSplitBook(book) }
  await writeJson(PREFIX + id, record, event)
  return record
}

export async function writeSplitBook(id: string, editKey: string, book: SplitBook, event?: H3Event): Promise<void> {
  await writeJson(PREFIX + id, { id, editKey, book: sanitizeSplitBook(book) } satisfies SplitRecord, event)
}

/** 驗金鑰：帳本不存在 404、金鑰不對 403；通過回傳帳本紀錄 */
export async function requireSplitEditor(event: H3Event, id: string, editKey: string): Promise<SplitRecord> {
  const cleanId = id.trim().toLowerCase()
  if (!cleanId || !editKey) throw createError({ statusCode: 403, statusMessage: '要用分帳連結打開才能看這本帳。' })
  const record = await readJson<SplitRecord>(PREFIX + cleanId, event)
  if (!record) throw createError({ statusCode: 404, statusMessage: '找不到這本帳，可能已超過 180 天沒使用。' })
  if (record.editKey !== editKey.trim()) throw createError({ statusCode: 403, statusMessage: '分帳連結不對，請跟旅伴再要一次。' })
  return { ...record, book: sanitizeSplitBook(record.book) }
}

export function splitKeyFrom(event: H3Event): string {
  return String(getRequestHeader(event, SPLIT_KEY_HEADER) || '').trim()
}

/** 行程掛的分帳本（代碼＋金鑰）；沒掛回 null */
export async function readTripSplitLink(tripId: string, event?: H3Event): Promise<{ id: string; editKey: string } | null> {
  const raw = await readJson<{ id?: unknown; editKey?: unknown }>(TRIP_LINK_PREFIX + tripId, event)
  return raw && typeof raw.id === 'string' && typeof raw.editKey === 'string' ? { id: raw.id, editKey: raw.editKey } : null
}

export async function writeTripSplitLink(tripId: string, link: { id: string; editKey: string }, event?: H3Event): Promise<void> {
  await writeJson(TRIP_LINK_PREFIX + tripId, link, event)
}
