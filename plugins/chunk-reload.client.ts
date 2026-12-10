// 防呆機制：當網站剛完成新部署、舊分頁嘗試載入已過期的動態 JS chunk 時，自動安全重整一次取得最新版本
export default defineNuxtPlugin((nuxtApp) => {
  const RELOAD_GUARD_KEY = 'tripfly_chunk_reload_at'

  function safeReloadOnce() {
    if (!import.meta.client) return
    const last = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0')
    // 10 秒內最多自動重整一次，避免異常時無限重整
    if (Date.now() - last < 10000) return
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()))
    window.location.reload()
  }

  // Nuxt 內建動態 chunk 錯誤鉤子
  nuxtApp.hook('app:chunkError', () => {
    safeReloadOnce()
  })

  // Vite 動態模組預載失敗事件
  if (import.meta.client) {
    window.addEventListener('vite:preloadError', (event) => {
      event.preventDefault()
      safeReloadOnce()
    })
  }
})
