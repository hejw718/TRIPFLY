import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import type { PublicItinerary } from '~/types/travel'

// 旅人公開投稿行程的 Nitro Storage 鍵值（相容 Cloudflare Pages / Edge，日後可一行掛接 Cloudflare KV）
const STORAGE_KEY = 'community-itineraries'

export async function readCommunityItineraries(): Promise<PublicItinerary[]> {
  try {
    const storage = useStorage('data')
    const list = await storage.getItem<PublicItinerary[]>(STORAGE_KEY)
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export async function saveCommunityItinerary(entry: PublicItinerary): Promise<PublicItinerary> {
  const storage = useStorage('data')
  const existing = await readCommunityItineraries()
  // 最新分享的行程排在最前面
  const updated = [entry, ...existing.filter((item) => item.slug !== entry.slug)]
  await storage.setItem(STORAGE_KEY, updated)
  return entry
}

export async function getAllPublicItineraries(): Promise<PublicItinerary[]> {
  const community = await readCommunityItineraries()
  return [...community, ...PUBLIC_ITINERARIES]
}

export async function findPublicItineraryBySlug(slug: string): Promise<PublicItinerary | undefined> {
  const all = await getAllPublicItineraries()
  return all.find((item) => item.slug === slug)
}
