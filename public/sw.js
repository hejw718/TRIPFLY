// 輕量 PWA Service Worker（v5，快取名稱維持 v4 保留既有離線頁）：出門手冊離線可開
// - 頁面導覽（含 /trip/* 手冊）：網路優先，成功就更新快取，離線或伺服器 5xx 回快取
// - /_nuxt/ 雜湊資產、字體、圖示：快取優先（檔名含雜湊，部署後新檔名自然換新）
// - GET /api/trips/<id>：網路優先並快取，離線時手冊還拿得到行程資料
// - 永不快取：非 GET、跨網域、其他 API、網址帶 key/token 的請求、帶共編金鑰標頭的請求（回應含私人資料）
//   v4：清掉 v3 時期可能存下的帶金鑰回應
const CACHE_NAME = 'tripfly-v4'
const CORE_ASSETS = ['/manifest.json', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  )
  self.clients.claim()
})

function hasSecretParam(url) {
  return ['key', 'token', 'editKey'].some((p) => url.searchParams.has(p))
}

function putInCache(request, response) {
  if (response && response.ok && response.status === 200) {
    const clone = response.clone()
    caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
  }
  return response
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return

  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin || hasSecretParam(url)) return
  // 帶共編金鑰讀的行程含私人備註／訂房資料：不放進離線快取
  if (event.request.headers.has('x-trip-edit-key')) return

  // 行程資料 API：只快取單一行程讀取，離線手冊靠它＋localStorage
  if (/^\/api\/trips\/[^/]+$/.test(url.pathname)) {
    event.respondWith(
      fetch(event.request)
        .then((res) => putInCache(event.request, res))
        .catch(() => caches.match(event.request))
    )
    return
  }
  if (url.pathname.startsWith('/api/')) return

  // 雜湊資產與靜態檔：快取優先，背景更新（stale-while-revalidate）
  if (
    url.pathname.startsWith('/_nuxt/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/fonts/') ||
    /\.(?:js|css|woff2?|png|jpe?g|webp|svg|ico)$/.test(url.pathname)
  ) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const network = fetch(event.request)
          .then((res) => putInCache(event.request, res))
          .catch(() => cached)
        return cached || network
      })
    )
    return
  }

  // 頁面導覽：網路優先，離線或伺服器 5xx 回快取（忽略查詢字串找同一頁）。
  // 部署當下 Worker 偶爾回 500 時，舊快取頁＋同批雜湊資產還能開，不要直接丟錯誤頁。
  const cachedPage = async () =>
    (await caches.match(event.request)) ||
    (await caches.match(event.request, { ignoreSearch: true }))
  event.respondWith(
    fetch(event.request)
      .then(async (res) => {
        if (res.ok) return putInCache(event.request, res)
        if (res.status >= 500) return (await cachedPage()) || res
        return res
      })
      .catch(cachedPage)
  )
})
