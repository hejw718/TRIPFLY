// 自訂目的地的 AI 景點（/api/city-places 產生，id 為 ai-<目的地>-<序號>）存在 state.customPlaces。
// 規劃器用這裡的函式判斷「目前目的地有沒有 AI 景點」、取出推薦清單、以及抓到新清單時怎麼合併。
import type { Place } from '~/types/travel'

/** 與 server/api/city-places.post.ts 的 normalizeKey 相同，id 才對得上 */
function normalizeKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[\s・·\-_]+/g, '')
}

export function aiPlaceIdPrefix(destination: string): string {
  return `ai-${normalizeKey(destination.trim().slice(0, 40))}-`
}

export function isAiPlaceId(id: string): boolean {
  return id.startsWith('ai-')
}

/** 這個目的地的 AI 景點 */
export function aiPlacesFor(customPlaces: Place[] | undefined, destination: string): Place[] {
  const text = destination.trim()
  if (!text) return []
  const prefix = aiPlaceIdPrefix(text)
  return (customPlaces || []).filter((p) => p.id.startsWith(prefix))
}

/**
 * 抓到新目的地的 AI 景點後合併進 customPlaces：
 * - 別的目的地的 AI 景點，沒排進任何一天的拿掉（換目的地後推薦清單不混雜）；有排進行程的保留，站點才不會壞掉。
 * - 非 AI 的自訂地點（搜尋加入、住宿、機場等）一律保留。
 * - 新清單中已存在的 id 不重複加入。
 */
export function mergeAiPlaces(
  customPlaces: Place[] | undefined,
  destination: string,
  fetched: Place[],
  usedIds: Set<string>
): Place[] {
  const prefix = aiPlaceIdPrefix(destination)
  const kept = (customPlaces || []).filter(
    (p) => !isAiPlaceId(p.id) || p.id.startsWith(prefix) || usedIds.has(p.id)
  )
  const existing = new Set(kept.map((p) => p.id))
  return [...kept, ...fetched.filter((p) => !existing.has(p.id))]
}
