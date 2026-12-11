// 站點分類標籤：只顯示真的有資訊的分類（美食、咖啡廳、溫泉…）。
// 「景點」「交通樞紐」「住宿區域」是系統內部分類，對旅客沒有資訊量，不顯示。
const HIDDEN_CATEGORIES = new Set(['景點', '交通樞紐', '住宿區域', '自訂景點', '自訂站點'])

export function displayCategoryLabel(category?: string | null): string {
  const c = (category || '').trim()
  if (!c || HIDDEN_CATEGORIES.has(c)) return ''
  return c
}
