// Google Tag Manager (GTM) & GA4 用戶端 SPA 路由換頁追蹤
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig()
  const measurementId = String(config.public.gaMeasurementId || '').trim()
  const gtmId = String(config.public.gtmId || '').trim()

  const win = window as unknown as {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }

  win.dataLayer = win.dataLayer || []

  // 若另行設定了獨立 GA4 ID（未由 GTM 代管），才額外載入 gtag.js
  if (measurementId) {
    win.gtag = function gtag(...args: unknown[]) {
      win.dataLayer?.push(args)
    }

    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
    document.head.appendChild(script)

    win.gtag('js', new Date())
    win.gtag('config', measurementId, {
      send_page_view: true
    })
  }

  // Nuxt SPA 換頁時同步推入 GTM dataLayer 與 GA4，確保每次切換頁面都有完整紀錄
  const router = useRouter()
  router.afterEach((to) => {
    if (gtmId) {
      win.dataLayer?.push({
        event: 'page_view',
        page_path: to.fullPath,
        page_location: window.location.href,
        page_title: document.title
      })
    }
    if (measurementId && typeof win.gtag === 'function') {
      win.gtag('event', 'page_view', {
        page_path: to.fullPath,
        page_location: window.location.href,
        page_title: document.title
      })
    }
  })
})
