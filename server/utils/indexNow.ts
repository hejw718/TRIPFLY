// IndexNow：新行程公開／更新時主動通知 Bing 等搜尋引擎來抓，
// 不用等爬蟲自己發現。key 本來就是公開的（放在網站根目錄
// /<key>.txt 證明網站所有權），不是密鑰，不需要任何帳號或 secret。
// 注意：Google 不支援 IndexNow，Google 還是要靠 Search Console 提交 sitemap。
export const INDEXNOW_KEY = '8b3398cf89eea20418f7fcc4c9a9e599'

export async function pingIndexNow(siteUrl: string, urls: string[]): Promise<void> {
  try {
    const base = siteUrl.replace(/\/+$/, '')
    const host = new URL(base).host
    const urlList = [...new Set(urls)].filter((u) => u.startsWith(`${base}/`) || u === `${base}/`)
    if (urlList.length === 0) return
    await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host,
        key: INDEXNOW_KEY,
        keyLocation: `${base}/${INDEXNOW_KEY}.txt`,
        urlList
      }),
      signal: AbortSignal.timeout(5000)
    })
  } catch {
    // 通知失敗不影響投稿本身，搜尋引擎之後仍會從 sitemap 抓到
  }
}
