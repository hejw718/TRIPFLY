// Google Tag Manager (GTM) & GA4 用戶端延後載入與 SPA 路由換頁追蹤（不阻塞首屏渲染）
// Consent Mode v2（不跳同意彈窗）：
// - 廣告相關（ad_storage / ad_user_data / ad_personalization）全域預設 denied，
//   網站目前沒有開啟展示廣告，也不做個人化廣告。
// - 分析（analytics_storage）：台灣等主要客群地區 granted，看加總統計；
//   歐洲經濟區＋英國＋瑞士訪客預設 denied，自動降級、不存分析 cookie。
//   若全域 denied 又沒有彈窗讓人同意，GA 只剩無 cookie 的模糊訊號、
//   幾乎看不到可用數據，所以用地區分級而不是全域關掉。
import { expandShortUtmInUrl } from '~/utils/shortUtm'

const CONSENT_DENIED_REGIONS = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR',
  'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK',
  'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH'
]

export default defineNuxtPlugin(() => {
  // 在 GTM / GA4 載入前，把超短來源參數（?r=th、?r=th_busan）靜默展開成標準 UTM
  try {
    const expanded = expandShortUtmInUrl(window.location.href)
    if (expanded) {
      window.history.replaceState(window.history.state, '', expanded)
    }
  } catch {}

  const config = useRuntimeConfig()
  const measurementId = String(config.public.gaMeasurementId || '').trim()
  const gtmId = String(config.public.gtmId || '').trim()

  const win = window as unknown as {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
  }

  win.dataLayer = win.dataLayer || []
  // gtag stub 必須在 GTM 載入前就定義好，consent default 才會被 GTM 讀到。
  // 用官方 arguments 物件推入：gtag.js 只認 arguments 形式的指令，
  // 推一般陣列會被當成普通 dataLayer 資料、自訂事件全部被丟掉。
  win.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    win.dataLayer?.push(arguments)
  } as (...args: unknown[]) => void
  win.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
    functionality_storage: 'granted',
    security_storage: 'granted',
    wait_for_update: 500
  })
  win.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    region: CONSENT_DENIED_REGIONS,
    wait_for_update: 500
  })

  // js/config 立刻排入佇列（腳本本身仍延後載入）：gtag.js 依佇列順序處理，
  // 排在 config 之前的 event 會被丟掉。使用者在 idle 載入前就點建立行程時，
  // 事件若先進佇列就永遠進不了 GA，所以 config 必須先於任何事件。
  if (measurementId) {
    win.gtag('js', new Date())
    // page_view 由 GTM 容器送（一直有在進 GA）；gtag 直送只負責自訂事件，
    // send_page_view 開著會跟 GTM 重複計。沒有 GTM 時才由 gtag 送 page_view。
    win.gtag('config', measurementId, { send_page_view: !gtmId })
  }

  function loadTrackingScripts() {
    if (gtmId) {
      win.dataLayer?.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' })
      const gtmScript = document.createElement('script')
      gtmScript.async = true
      gtmScript.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`
      document.head.appendChild(gtmScript)
    }

    if (measurementId) {
      const gaScript = document.createElement('script')
      gaScript.async = true
      gaScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
      document.head.appendChild(gaScript)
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
    if (!gtmId && measurementId && typeof win.gtag === 'function') {
      win.gtag('event', 'page_view', {
        page_path: to.fullPath,
        page_location: window.location.href,
        page_title: document.title
      })
    }
  })
})
