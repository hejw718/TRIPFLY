// Google Tag Manager (GTM) & GA4 用戶端延後載入與 SPA 路由換頁追蹤（不阻塞首屏渲染）
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig()
  const measurementId = String(config.public.gaMeasurementId || '').trim()
  const gtmId = String(config.public.gtmId || '').trim()

  const win = window as unknown as {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
  }

  win.dataLayer = win.dataLayer || []

  function loadTrackingScripts() {
    if (gtmId) {
      win.dataLayer?.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' })
      const gtmScript = document.createElement('script')
      gtmScript.async = true
      gtmScript.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`
      document.head.appendChild(gtmScript)
    }

    if (measurementId) {
      win.gtag = function gtag(...args: unknown[]) {
        win.dataLayer?.push(args)
      }
      const gaScript = document.createElement('script')
      gaScript.async = true
      gaScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
      document.head.appendChild(gaScript)
      win.gtag('js', new Date())
      win.gtag('config', measurementId, { send_page_view: true })
    }
  }

  // 延後至瀏覽器空閒或首屏渲染後載入追蹤腳本，大幅改善首屏速度
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(loadTrackingScripts, { timeout: 2000 })
  } else {
    setTimeout(loadTrackingScripts, 1200)
  }

  // Nuxt SPA 換頁時同步推入 GTM dataLayer 與 GA4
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
