// 輕量事件追蹤工具：同時對接 GTM dataLayer 與 GA4，追蹤「複製行程」、「分享連結」、「點擊預訂連結」等事件
export function useAnalytics() {
  function trackEvent(eventName: string, params: Record<string, string | number | boolean> = {}) {
    if (import.meta.client) {
      const win = window as unknown as {
        dataLayer?: Array<Record<string, unknown>>
        gtag?: (...args: unknown[]) => void
      }
      // 推入 GTM dataLayer，方便在 GTM 後台直接設定自訂事件觸發條件
      win.dataLayer = win.dataLayer || []
      win.dataLayer.push({
        event: eventName,
        ...params
      })
      if (typeof win.gtag === 'function') {
        win.gtag('event', eventName, params)
      }
    }
  }

  return { trackEvent }
}
