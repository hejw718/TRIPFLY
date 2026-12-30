import type { H3Event } from 'h3'
import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { getCloudflareD1 } from '~/server/utils/cloudflareD1'
import { getCloudflareKv } from '~/server/utils/cloudflareKv'
import { createCommunityD1Backend } from '~/server/utils/communityStoreD1'
import { createCommunityKvBackend } from '~/server/utils/communityStoreKv'
import type { PublicItinerary } from '~/types/travel'
import { carryEditorialFields, type EditorialPatch } from '~/utils/editorialItinerary'

/**
 * 旅人公開投稿儲存的對外入口：綁了 D1（TRIPS_DB）就走 D1，沒綁照舊走 KV／Nitro storage，
 * 所以後台還沒建資料庫也不會壞掉。兩套實作各自一個檔，這裡只負責挑一套與組合站方精選。
 */

export type CommunityStorageMode = 'cloudflare-d1' | 'cloudflare-kv' | 'nitro-storage'

interface CommunityBackend {
  mode: CommunityStorageMode
  list: () => Promise<PublicItinerary[]>
  listVisible: () => Promise<PublicItinerary[]>
  findBySlug: (slug: string) => Promise<PublicItinerary | undefined>
  findByAlias: (slug: string) => Promise<PublicItinerary | undefined>
  save: (entry: PublicItinerary) => Promise<void>
  remove: (slug: string) => Promise<boolean>
  update: (slug: string, patch: EditorialPatch) => Promise<PublicItinerary | null>
  removeByAuthor: (
    normalizedNickname: string,
    normalize: (name: string) => string
  ) => Promise<number>
}

function pickBackend(event?: H3Event): CommunityBackend {
  const db = getCloudflareD1(event)
  return db ? createCommunityD1Backend(db) : createCommunityKvBackend(event)
}

const ORDER_KV_KEY = 'admin:itineraries:order:v1'
let memoryOrder: string[] = []

async function readItineraryOrder(event?: H3Event): Promise<string[]> {
  const kv = getCloudflareKv(event)
  if (kv) {
    const raw = await kv.get(ORDER_KV_KEY, 'json')
    return Array.isArray(raw) ? (raw as string[]) : []
  }
  return [...memoryOrder]
}

export async function saveItineraryOrder(slugs: string[], event?: H3Event): Promise<void> {
  const clean = slugs.map((s) => String(s || '').trim()).filter(Boolean)
  const kv = getCloudflareKv(event)
  if (kv) await kv.put(ORDER_KV_KEY, JSON.stringify(clean))
  else memoryOrder = clean
}

function sortByOrder(items: PublicItinerary[], order: string[]): PublicItinerary[] {
  if (!order.length) return items
  const rank = new Map(order.map((slug, idx) => [slug, idx]))
  return [...items].sort((a, b) => {
    const ra = rank.has(a.slug) ? rank.get(a.slug)! : Number.MAX_SAFE_INTEGER
    const rb = rank.has(b.slug) ? rank.get(b.slug)! : Number.MAX_SAFE_INTEGER
    return ra - rb
  })
}

// 已查證官方時刻表的雲端站方行程補齊（僅在該欄位空白時補上，不覆蓋作者新填的時間）
// 2026-12-30 查證來源：JAL 官方時刻表（JL802/JL809）、STARLUX 官方時刻表（JX901）
const KNOWN_COMMUNITY_FLIGHT_PATCHES: Record<
  string,
  Partial<NonNullable<PublicItinerary['flight']>>
> = {
  'community-tokyo-6d-my8mqoot': {
    outboundAirline: '日本航空 JAL',
    outboundDepartTime: '10:55',
    returnArrivalTime: '21:10'
  },
  'community-busan-4d-mxzuqybs': {
    returnArrivalTime: '14:00'
  }
}

function hydrateKnownFlightTimes(item: PublicItinerary): PublicItinerary {
  const patch = KNOWN_COMMUNITY_FLIGHT_PATCHES[item.slug]
  if (!patch || !item.flight) return item
  const f = item.flight
  return {
    ...item,
    flight: {
      ...f,
      outboundAirline: f.outboundAirline || patch.outboundAirline,
      outboundDepartTime: f.outboundDepartTime || patch.outboundDepartTime,
      returnArrivalTime: f.returnArrivalTime || patch.returnArrivalTime
    }
  }
}

export async function readCommunityItineraries(event?: H3Event): Promise<PublicItinerary[]> {
  const [list, order] = await Promise.all([
    pickBackend(event).list(),
    readItineraryOrder(event)
  ])
  return sortByOrder(list.map(hydrateKnownFlightTimes), order)
}

export async function saveCommunityItinerary(
  entry: PublicItinerary,
  event?: H3Event
): Promise<{ entry: PublicItinerary; storageMode: CommunityStorageMode }> {
  const backend = pickBackend(event)
  await backend.save(entry)
  return { entry, storageMode: backend.mode }
}

export async function getAllPublicItineraries(event?: H3Event): Promise<PublicItinerary[]> {
  // 管理員隱藏的投稿不進公開列表（資料保留，可再顯示回來）
  const [visible, order] = await Promise.all([
    pickBackend(event).listVisible(),
    readItineraryOrder(event)
  ])
  return [...sortByOrder(visible.map(hydrateKnownFlightTimes), order), ...PUBLIC_ITINERARIES]
}

export async function findPublicItineraryBySlug(
  slug: string,
  event?: H3Event
): Promise<PublicItinerary | undefined> {
  const backend = pickBackend(event)
  // 先認正式 slug（投稿優先於站方精選）；找不到再認舊 slug 別名，城市段更正前的連結不斷
  const found =
    (await backend.findBySlug(slug)) ||
    PUBLIC_ITINERARIES.find((item) => item.slug === slug) ||
    (await backend.findByAlias(slug)) ||
    PUBLIC_ITINERARIES.find((item) => item.slugAliases?.includes(slug))
  return found ? hydrateKnownFlightTimes(found) : undefined
}

/** 下架一篇旅人投稿（權限檢查在 API 層做，這裡只刪資料） */
export async function deleteCommunityItinerary(slug: string, event?: H3Event): Promise<boolean> {
  return pickBackend(event).remove(slug)
}

/** 管理員改暱稱／隱藏／顯示／站方上稿欄位（權限與欄位檢查在 API 層） */
export async function updateCommunityItinerary(
  slug: string,
  patch: EditorialPatch,
  event?: H3Event
): Promise<PublicItinerary | null> {
  return pickBackend(event).update(slug, patch)
}

/** 封鎖暱稱時一併下架該暱稱的全部投稿，回傳下架篇數 */
export async function deleteCommunityByNickname(
  normalizedNickname: string,
  normalize: (name: string) => string,
  event?: H3Event
): Promise<number> {
  return pickBackend(event).removeByAuthor(normalizedNickname, normalize)
}

/**
 * 公開 API 回傳前拿掉發布者帳號 id（只留暱稱）與來源規劃器 id：
 * 來源 id 以前會被拿來覆蓋別人的訪客公開頁；公開頁本身用不到（「我發布的」另有登入 API）
 */
export function stripOwnerUserId<T extends PublicItinerary>(item: T): T {
  const { ownerUserId: _owner, sourcePlannerId: _source, ...rest } = item
  return rest as T
}

// ---- 下架後重新公開：保留後台設定 ----
// 下架是整篇刪掉；同一份行程重新公開會變成全新一篇，後台勾的 Pass 路線、站方上稿、
// 站方署名、說明、常見問題、封面就全沒了，網址也換掉。下架時先把這些記在來源行程 id 底下，
// 重新公開時還原（見 itineraries.post）。只記後台欄位，不記行程內容。
// 這是「一把 key 一小筆、有 TTL」的資料，沒有同時寫同一把 key 的問題，繼續放 KV。
export interface UnpublishedCarry extends ReturnType<typeof carryEditorialFields> {
  slug: string
  slugAliases?: string[]
  publishedAt?: string
  ownerUserId?: string
}

const carryKey = (plannerId: string) => `community-carry:${plannerId}`
const CARRY_TTL_SECONDS = 60 * 60 * 24 * 180

// 小筆資料：Cloudflare 上走 KV，本機／Node 走 Nitro storage
async function smallGet<T>(key: string, event?: H3Event): Promise<T | null> {
  const kv = getCloudflareKv(event)
  return ((kv ? await kv.get(key, 'json') : await useStorage('data').getItem(key)) as T | null) ?? null
}
async function smallPut(key: string, value: unknown, ttlSeconds: number, event?: H3Event): Promise<void> {
  const kv = getCloudflareKv(event)
  if (kv) await kv.put(key, JSON.stringify(value), { expirationTtl: ttlSeconds })
  else await useStorage('data').setItem(key, value as never)
}
async function smallRemove(key: string, event?: H3Event): Promise<void> {
  const kv = getCloudflareKv(event)
  // 真的 KV 有 delete；沒有就寫成 null 讓它 1 分鐘後過期（讀取時 null 視為沒有）
  if (kv) await (kv.delete ? kv.delete(key) : kv.put(key, 'null', { expirationTtl: 60 }))
  else await useStorage('data').removeItem(key)
}

export async function rememberUnpublishedCarry(item: PublicItinerary, event?: H3Event): Promise<void> {
  const fields = carryEditorialFields(item)
  if (!item.sourcePlannerId || (!Object.keys(fields).length && !item.slugAliases?.length)) return
  const value: UnpublishedCarry = { ...fields, slug: item.slug, slugAliases: item.slugAliases, publishedAt: item.publishedAt, ownerUserId: item.ownerUserId }
  // 記不起來就算了：下架本身不能因此失敗
  await smallPut(carryKey(item.sourcePlannerId), value, CARRY_TTL_SECONDS, event).catch(() => {})
}

export async function readUnpublishedCarry(plannerId: string, event?: H3Event): Promise<UnpublishedCarry | null> {
  if (!plannerId) return null
  const raw = await smallGet<UnpublishedCarry>(carryKey(plannerId), event).catch(() => null)
  return raw && typeof raw === 'object' && typeof raw.slug === 'string' ? raw : null
}

export async function clearUnpublishedCarry(plannerId: string, event?: H3Event): Promise<void> {
  await smallRemove(carryKey(plannerId), event).catch(() => {})
}
