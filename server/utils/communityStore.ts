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
  // 最新分享的行程排在最前面；公開投稿不設 TTL，永久保留
  const updated = [entry, ...existing.filter((item) => item.slug !== entry.slug)]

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
  return all.find((item) => item.slug === slug && !item.hidden)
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
  publishedAt?: string
  ownerUserId?: string
}

const carryKey = (plannerId: string) => `community-carry:${plannerId}`
const CARRY_TTL_SECONDS = 60 * 60 * 24 * 180

export async function rememberUnpublishedCarry(item: PublicItinerary, event?: H3Event): Promise<void> {
  const fields = carryEditorialFields(item)
  if (!item.sourcePlannerId || !Object.keys(fields).length) return
  const value: UnpublishedCarry = { ...fields, slug: item.slug, publishedAt: item.publishedAt, ownerUserId: item.ownerUserId }
  try {
    const kv = getCloudflareKv(event)
    if (kv) await kv.put(carryKey(item.sourcePlannerId), JSON.stringify(value), { expirationTtl: CARRY_TTL_SECONDS })
    else await useStorage('data').setItem(carryKey(item.sourcePlannerId), value)
  } catch {
    // 記不起來就算了：下架本身不能因此失敗
  }
}

export async function readUnpublishedCarry(plannerId: string, event?: H3Event): Promise<UnpublishedCarry | null> {
  if (!plannerId) return null
  try {
    const kv = getCloudflareKv(event)
    const raw = kv ? await kv.get(carryKey(plannerId), 'json') : await useStorage('data').getItem(carryKey(plannerId))
    return raw && typeof raw === 'object' && typeof (raw as UnpublishedCarry).slug === 'string' ? (raw as UnpublishedCarry) : null
  } catch {
    return null
  }
}

export async function clearUnpublishedCarry(plannerId: string, event?: H3Event): Promise<void> {
  try {
    const kv = getCloudflareKv(event)
    // 真的 KV 有 delete；沒有就寫成 null 讓它 1 分鐘後過期（讀取時 null 視為沒有）
    if (kv) await (kv.delete ? kv.delete(carryKey(plannerId)) : kv.put(carryKey(plannerId), 'null', { expirationTtl: 60 }))
    else await useStorage('data').removeItem(carryKey(plannerId))
  } catch {
    // 忽略
  }
}
