// 防呆機制：當網站剛完成新部署、舊分頁嘗試載入已過期的動態 JS chunk 時，
// 直接整頁導向使用者原本想去的頁面（而不是原地 reload 把人留在原頁，或 iOS Safari 靜默無反應）。
export default defineNuxtPlugin((nuxtApp) => {
  if (!import.meta.client) return

  const RELOAD_GUARD_KEY = 'tripfly_chunk_reload_at'
  let pendingTargetPath = ''

  const CHUNK_ERROR_RE = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Unable to preload CSS|Loading chunk \d+ failed/i

  function safeNavigateOrReload(targetPath?: string) {
    try {
      const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0')
      // 10 秒內最多自動跳轉／重整一次，避免異常時無限循環
      if (Date.now() - last < 10000) return
      sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()))
    } catch {
      // 無痕或 storage 不可用時仍允許跳轉
    }
    const dest = targetPath || pendingTargetPath
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
    if (dest && dest !== current) {
      window.location.assign(dest)
    } else {
      window.location.reload()
    }
  }

  const router = useRouter()
  router.beforeEach((to) => {
    pendingTargetPath = to.fullPath
  })
  router.afterEach(() => {
    pendingTargetPath = ''
  })
  router.onError((err, to) => {
    const msg = String((err as any)?.message || err || '')
    if (CHUNK_ERROR_RE.test(msg)) {
      safeNavigateOrReload(to?.fullPath)
    }
  })

  // Nuxt 內建動態 chunk 錯誤鉤子
  nuxtApp.hook('app:chunkError', () => {
    safeNavigateOrReload()
  })

  // Vite 動態模組預載失敗事件
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault()
    safeNavigateOrReload()
  })
})
