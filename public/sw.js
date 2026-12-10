// 輕量 PWA Service Worker（v2）：自動清除舊快取、跳過變動式 /_nuxt/ 與 /api/ 避免部署後新舊模組衝突
const CACHE_NAME = 'tripfly-v2'
const CORE_ASSETS = ['/manifest.json', '/icons/icon-192.png', '/icons/icon-512.png']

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

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return

  const url = new URL(event.request.url)
  // 跳過跨網域請求、API 與 Nuxt 雜湊編譯檔（/_nuxt/），確保每次部署永遠取得最新 JS 模組
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/_nuxt/') ||
    url.pathname.startsWith('/api/')
  ) {
    return
  }

  // 頁面導覽與靜態圖檔採網路優先（Network-First），且只快取成功的 200 回應
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.ok && res.status === 200) {
          const clone = res.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone))
        }
        return res
      })
      .catch(() => caches.match(event.request))
  )
})
