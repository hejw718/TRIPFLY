import type { H3Event } from 'h3'
import { getCloudflareKv, isCloudflareRuntime } from '~/server/utils/cloudflareKv'
import type { PublicItinerary } from '~/types/travel'
import { applyEditorialPatch, type EditorialPatch } from '~/utils/editorialItinerary'

/**
 * 社群投稿的 KV／Nitro storage 存取層：還沒綁 TRIPS_DB 時走這裡。
 * 整份陣列存在同一把 key，所以每次寫都是讀出整份再寫回——沒有條件寫入，
 * 同時發布會互相蓋掉。這份只維持現狀讓舊站不壞，新功能一律走 D1。
 */
const STORAGE_KEY = 'community-itineraries'

export function createCommunityKvBackend(event?: H3Event) {
  const kv = getCloudflareKv(event)

  const readList = async (): Promise<PublicItinerary[]> => {
    if (kv) {
      const list = await kv.get(STORAGE_KEY, 'json')
      return Array.isArray(list) ? (list as PublicItinerary[]) : []
    }
    try {
      const list = await useStorage('data').getItem<PublicItinerary[]>(STORAGE_KEY)
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  }

  const writeList = async (list: PublicItinerary[]): Promise<void> => {
    if (!kv && isCloudflareRuntime(event)) {
      throw createError({
        statusCode: 503,
        statusMessage:
          '公開投稿暫時無法儲存：伺服器尚未綁定 TRIPS_DB／TRIPS_KV，請聯絡站方檢查 Cloudflare Pages 的 binding。'
      })
    }
    if (kv) await kv.put(STORAGE_KEY, JSON.stringify(list))
    else await useStorage('data').setItem(STORAGE_KEY, list)
  }

  const visible = async () => (await readList()).filter((item) => !item.hidden)

  return {
    mode: (kv ? 'cloudflare-kv' : 'nitro-storage') as 'cloudflare-kv' | 'nitro-storage',

    list: readList,

    listVisible: visible,

    findBySlug: async (slug: string) => (await visible()).find((item) => item.slug === slug),

    findByAlias: async (slug: string) =>
      (await visible()).find((item) => item.slugAliases?.includes(slug)),

    save: async (entry: PublicItinerary): Promise<void> => {
      const existing = await readList()
      // 最新分享的排最前面；改了 slug 或同一來源行程的舊篇要一起拿掉，不然列表出現兩次
      const aliases = new Set(entry.slugAliases || [])
      await writeList([
        entry,
        ...existing.filter(
          (item) =>
            item.slug !== entry.slug &&
            !aliases.has(item.slug) &&
            !(entry.sourcePlannerId && item.sourcePlannerId === entry.sourcePlannerId)
        )
      ])
      // KV 最終一致，寫完讀回可能還是舊值；這裡只能確認寫入沒丟例外
      const readBack = await readList()
      if (!readBack.some((item) => item.slug === entry.slug)) {
        throw createError({ statusCode: 503, statusMessage: '公開投稿儲存失敗，請稍後再試一次。' })
      }
    },

    remove: async (slug: string): Promise<boolean> => {
      const existing = await readList()
      if (!existing.some((item) => item.slug === slug)) return false
      await writeList(existing.filter((item) => item.slug !== slug))
      return !(await readList()).some((item) => item.slug === slug)
    },

    update: async (slug: string, patch: EditorialPatch): Promise<PublicItinerary | null> => {
      const existing = await readList()
      const idx = existing.findIndex((item) => item.slug === slug)
      if (idx < 0) return null
      const updated = applyEditorialPatch(existing[idx], patch)
      const next = [...existing]
      next[idx] = updated
      await writeList(next)
      return (await readList()).find((item) => item.slug === slug) || null
    },

    removeByAuthor: async (
      normalizedNickname: string,
      normalize: (name: string) => string
    ): Promise<number> => {
      const existing = await readList()
      const kept = existing.filter(
        (item) => normalize(item.authorName || '') !== normalizedNickname
      )
      const removed = existing.length - kept.length
      if (removed > 0) await writeList(kept)
      return removed
    }
  }
}
