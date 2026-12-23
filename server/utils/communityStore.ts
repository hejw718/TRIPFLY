import type { H3Event } from 'h3'
import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { getCloudflareKv, isCloudflareRuntime } from '~/server/utils/cloudflareKv'
import type { PublicItinerary } from '~/types/travel'
import { applyEditorialPatch, carryEditorialFields, type EditorialPatch } from '~/utils/editorialItinerary'

/**
 * 旅人公開投稿儲存。
 *
 * 正式站（Cloudflare Pages）必須存進 TRIPS_KV（與雲端共編行程同一個
 * KV namespace，binding 名稱 TRIPS_KV），別人開公開連結、首頁列表才看得到。
 * 之前只用 useStorage('data')：Cloudflare 上沒有掛 Nitro storage mount，
 * 它只是單一 isolate 的記憶體，投稿當下同一個瀏覽器看得到，換瀏覽器就 404。
 *
 * 本機開發 / Node 部署沒有 KV binding，退回 Nitro storage（.data 檔案）。
 * 若跑在 Cloudflare 卻沒綁 TRIPS_KV，投稿直接失敗並回報，不假裝成功。
 */
const STORAGE_KEY = 'community-itineraries'

export type CommunityStorageMode = 'cloudflare-kv' | 'nitro-storage'

export async function readCommunityItineraries(
  event?: H3Event
): Promise<PublicItinerary[]> {
  const kv = getCloudflareKv(event)
  if (kv) {
    const list = await kv.get(STORAGE_KEY, 'json')
    return Array.isArray(list) ? (list as PublicItinerary[]) : []
  }
  try {
    const storage = useStorage('data')
    const list = await storage.getItem<PublicItinerary[]>(STORAGE_KEY)
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export async function saveCommunityItinerary(
  entry: PublicItinerary,
  event?: H3Event
): Promise<{ entry: PublicItinerary; storageMode: CommunityStorageMode }> {
  const kv = getCloudflareKv(event)
  if (!kv && isCloudflareRuntime(event)) {
    throw createError({
      statusCode: 503,
      statusMessage:
        '公開投稿暫時無法儲存：伺服器尚未綁定 TRIPS_KV，請聯絡站方檢查 Cloudflare Pages 的 KV binding。'
    })
  }

  const existing = await readCommunityItineraries(event)
  // 最新分享的行程排在最前面；公開投稿不設 TTL，永久保留。
  // 重新公開改了 slug（城市段更正）時，舊 slug 那筆要一起拿掉，
  // 不然列表會出現同一篇兩次、舊篇還停在舊內容。
  const aliases = new Set(entry.slugAliases || [])
  const updated = [
    entry,
    ...existing.filter(
      (item) =>
        item.slug !== entry.slug &&
        !aliases.has(item.slug) &&
        !(entry.sourcePlannerId && item.sourcePlannerId === entry.sourcePlannerId)
    )
  ]

  if (kv) {
    await kv.put(STORAGE_KEY, JSON.stringify(updated))
  } else {
    const storage = useStorage('data')
    await storage.setItem(STORAGE_KEY, updated)
  }

  // 寫後讀回驗證：真的存進去了才回成功，避免假成功、換瀏覽器 404
  const readBack = await readCommunityItineraries(event)
  if (!readBack.some((item) => item.slug === entry.slug)) {
    throw createError({
      statusCode: 503,
      statusMessage: '公開投稿儲存失敗，請稍後再試一次。'
    })
  }

  return {
    entry,
    storageMode: kv ? 'cloudflare-kv' : 'nitro-storage'
  }
}

export async function getAllPublicItineraries(
  event?: H3Event
): Promise<PublicItinerary[]> {
  const community = await readCommunityItineraries(event)
  // 管理員隱藏的投稿不進公開列表（資料保留，可再顯示回來）
  return [...community.filter((item) => !item.hidden), ...PUBLIC_ITINERARIES]
}

export async function findPublicItineraryBySlug(
  slug: string,
  event?: H3Event
): Promise<PublicItinerary | undefined> {
  const all = await getAllPublicItineraries(event)
  // 先認正式 slug；找不到再認舊 slug 別名（城市段更正前的連結不斷）
  return (
    all.find((item) => item.slug === slug && !item.hidden) ||
    all.find((item) => !item.hidden && item.slugAliases?.includes(slug))
  )
}


/** 下架一篇旅人投稿（權限檢查在 API 層做，這裡只刪資料並寫後驗證） */
export async function deleteCommunityItinerary(
  slug: string,
  event?: H3Event
): Promise<boolean> {
  const existing = await readCommunityItineraries(event)
  if (!existing.some((item) => item.slug === slug)) return false
  const updated = existing.filter((item) => item.slug !== slug)
  const kv = getCloudflareKv(event)
  if (!kv && isCloudflareRuntime(event)) {
    throw createError({
      statusCode: 503,
      statusMessage: '下架暫時無法儲存：伺服器尚未綁定 TRIPS_KV，請聯絡站方。'
    })
  }
  if (kv) {
    await kv.put(STORAGE_KEY, JSON.stringify(updated))
  } else {
    await useStorage('data').setItem(STORAGE_KEY, updated)
  }
  const readBack = await readCommunityItineraries(event)
  return !readBack.some((item) => item.slug === slug)
}

/**
 * 公開 API 回傳前拿掉發布者帳號 id（只留暱稱）與來源規劃器 id：
 * 來源 id 以前會被拿來覆蓋別人的訪客公開頁；公開頁本身用不到（「我發布的」另有登入 API）
 */
export function stripOwnerUserId<T extends PublicItinerary>(item: T): T {
  const { ownerUserId: _owner, sourcePlannerId: _source, ...rest } = item
  return rest as T
}

async function writeCommunityList(list: PublicItinerary[], event?: H3Event): Promise<void> {
  const kv = getCloudflareKv(event)
  if (!kv && isCloudflareRuntime(event)) {
    throw createError({
      statusCode: 503,
      statusMessage: '暫時無法儲存：伺服器尚未綁定 TRIPS_KV，請聯絡站方。'
    })
  }
  if (kv) await kv.put(STORAGE_KEY, JSON.stringify(list))
  else await useStorage('data').setItem(STORAGE_KEY, list)
}

/** 管理員改暱稱／隱藏／顯示／站方上稿欄位（權限與欄位檢查在 API 層） */
export async function updateCommunityItinerary(
  slug: string,
  patch: EditorialPatch,
  event?: H3Event
): Promise<PublicItinerary | null> {
  const existing = await readCommunityItineraries(event)
  const idx = existing.findIndex((item) => item.slug === slug)
  if (idx < 0) return null
  const updated = applyEditorialPatch(existing[idx], patch)
  const next = [...existing]
  next[idx] = updated
  await writeCommunityList(next, event)
  const readBack = await readCommunityItineraries(event)
  return readBack.find((item) => item.slug === slug) || null
}

/** 封鎖暱稱時一併下架該暱稱的全部投稿，回傳下架篇數 */
export async function deleteCommunityByNickname(
  normalizedNickname: string,
  normalize: (name: string) => string,
  event?: H3Event
): Promise<number> {
  const existing = await readCommunityItineraries(event)
  const kept = existing.filter(
    (item) => normalize(item.authorName || '') !== normalizedNickname
  )
  const removed = existing.length - kept.length
  if (removed > 0) await writeCommunityList(kept, event)
  return removed
}

// ---- 下架後重新公開：保留後台設定 ----
// 下架是整篇刪掉；同一份行程重新公開會變成全新一篇，後台勾的 Pass 路線、站方上稿、
// 站方署名、說明、常見問題、封面就全沒了，網址也換掉。下架時先把這些記在來源行程 id 底下，
// 重新公開時還原（見 itineraries.post）。只記後台欄位，不記行程內容。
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
