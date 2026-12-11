import type { H3Event } from 'h3'
import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { getCloudflareKv, isCloudflareRuntime } from '~/server/utils/cloudflareKv'
import type { PublicItinerary } from '~/types/travel'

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
  return [...community, ...PUBLIC_ITINERARIES]
}

export async function findPublicItineraryBySlug(
  slug: string,
  event?: H3Event
): Promise<PublicItinerary | undefined> {
  const all = await getAllPublicItineraries(event)
  return all.find((item) => item.slug === slug)
}
