/**
 * 依作者署名解析外部社群連結（Threads）。
 * - `@handle` 連到該旅人的 Threads 個人頁
 * - 站方署名「直直走小隊」／「直直走」連到官方 @smoothwaytw
 */
export function resolveAuthorThreadsUrl(authorName?: string | null): string | null {
  const clean = (authorName || '').trim()
  if (!clean || clean === '直直走小隊' || clean === '直直走') {
    return 'https://www.threads.net/@smoothwaytw'
  }
  if (/^@[a-zA-Z0-9._]{1,30}$/.test(clean)) {
    return `https://www.threads.net/${clean}`
  }
  return null
}

/**
 * 取得作者頭像圓圈內的單字首碼（若為 @handle 則略過 @ 並大寫）。
 */
export function resolveAuthorInitial(authorName?: string | null): string {
  const clean = (authorName || '直直走').trim()
  const body = clean.startsWith('@') ? clean.slice(1) : clean
  return (body.slice(0, 1) || '走').toUpperCase()
}
