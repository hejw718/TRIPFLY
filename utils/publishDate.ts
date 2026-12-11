import type { PublicItinerary } from '~/types/travel'

/**
 * 公開日期（旅人投稿）。
 * 新投稿由 server 在刊登當下寫入 publishedAt（ISO 時間）。
 * 舊的社群投稿沒有 publishedAt，但刊登當下寫入的 updatedAt 就是投稿日期
 * （社群行程刊登後不會再被編輯），所以 community- 開頭的 slug 可用它回推；
 * 站方精選種子資料的 updatedAt 是編輯更新日，不是公開日，不拿來冒充。
 * 兩者都沒有時回傳 undefined，畫面就不顯示公開日期，不捏造日期。
 */
export function itineraryPublishDate(
  item: Pick<PublicItinerary, 'slug' | 'publishedAt' | 'updatedAt'>
): string | undefined {
  if (item.publishedAt) return item.publishedAt
  if (item.slug.startsWith('community-') && item.updatedAt) return item.updatedAt
  return undefined
}

/** 首頁「最新」排序用時間：公開日優先，沒有公開日的用最後更新日。 */
export function itinerarySortTime(
  item: Pick<PublicItinerary, 'slug' | 'publishedAt' | 'updatedAt'>
): number {
  const raw = itineraryPublishDate(item) || item.updatedAt
  const time = raw ? Date.parse(raw) : NaN
  return Number.isNaN(time) ? 0 : time
}

/** 顯示用公開日期，如 2026/12/11；沒有公開日期回傳空字串。 */
export function formatPublishDate(
  item: Pick<PublicItinerary, 'slug' | 'publishedAt' | 'updatedAt'>
): string {
  const raw = itineraryPublishDate(item)
  if (!raw) return ''
  const dateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (dateOnly) {
    return `${dateOnly[1]}/${Number(dateOnly[2])}/${Number(dateOnly[3])}`
  }
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric'
  }).format(date)
}
