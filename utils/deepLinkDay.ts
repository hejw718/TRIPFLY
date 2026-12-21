/**
 * 深連結 ?day=N 解析：手冊頁 /trip/<id>?day=2、公開頁 /itinerary/<slug>?day=2
 * 打開直接到該天。格式錯誤或超出範圍回 null，頁面照常開、不報錯。
 */
export function parseDayQuery(
  raw: unknown,
  validDayNumbers: readonly number[]
): number | null {
  const value = Array.isArray(raw) ? raw[0] : raw
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const text = String(value).trim()
  if (!/^\d+$/.test(text)) return null
  const day = Number(text)
  return validDayNumbers.includes(day) ? day : null
}

/**
 * 把 day 寫回 query，其餘參數（utm_* 等）原樣保留，不被吃掉。
 */
export function withDayQuery<T extends Record<string, unknown>>(
  query: T,
  day: number
): T & { day: string } {
  return { ...query, day: String(day) }
}
