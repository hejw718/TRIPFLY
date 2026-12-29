/** 搜尋正規化：大小寫、全半形、空格都不敏感（Abebe Bakery / abebebakery / ABEBE  BAKERY 都找得到） */
export function normalizeSearchText(s: string): string {
  return s.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
}
export function matchesSearch(haystack: string, query: string): boolean {
  const hay = normalizeSearchText(haystack)
  const tokens = query.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean)
  if (!tokens.length) return true
  return tokens.every((t) => hay.includes(normalizeSearchText(t)))
}
