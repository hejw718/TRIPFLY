import { defineEventHandler, setHeader } from 'h3'

/**
 * 後台頁面與後台 API 強制安全標頭：
 * - 禁止搜尋引擎收錄（noindex, nofollow）
 * - 禁止被其他網站以 iframe 嵌入（DENY + frame-ancestors 'none'）
 * - 禁止瀏覽器與代理快取敏感資料（no-store）
 */
export default defineEventHandler((event) => {
  const path = event.path || ''
  if (path === '/admin' || path.startsWith('/admin/') || path.startsWith('/api/admin/')) {
    setHeader(event, 'X-Robots-Tag', 'noindex, nofollow, noarchive')
    setHeader(event, 'X-Frame-Options', 'DENY')
    setHeader(event, 'Content-Security-Policy', "frame-ancestors 'none'")
    setHeader(event, 'Cache-Control', 'no-store, no-cache, must-revalidate, private')
    setHeader(event, 'Pragma', 'no-cache')
  }
})
