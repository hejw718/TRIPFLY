// Google Analytics 4 (GA4) 用戶端自動載入與 SPA 路由換頁追蹤
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig()
  const measurementId = String(config.public.gaMeasurementId || '').trim()

  if (!measurementId) return

  const win = window as unknown as {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }

  // 初始化 dataLayer 與 gtag 函式（與 useAnalytics.ts 共用）
  win.dataLayer = win.dataLayer || []
  win.gtag = function gtag(...args: unknown[]) {
    win.dataLayer?.push(args)
  }

  // 動態注入 gtag.js 腳本
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
  document.head.appendChild(script)

  win.gtag('js', new Date())
  win.gtag('config', measurementId, {
    send_page_view: true
  })

  // Nuxt SPA 路由切換時自動補送 page_view，確保每個行程頁與工作台瀏覽都有被記錄
  const router = useRouter()
  router.afterEach((to) => {
    if (typeof win.gtag === 'function') {
      win.gtag('event', 'page_view', {
        page_path: to.fullPath,
        page_location: window.location.href,
        page_title: document.title
      })
    }
  })
})
