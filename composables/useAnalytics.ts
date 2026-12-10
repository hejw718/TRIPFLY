// 輕量事件追蹤工具：對接 GA4，支援追蹤「複製行程」、「點擊分享連結」、「點擊票券導購」事件
export function useAnalytics() {
  function trackEvent(eventName: string, params: Record<string, string | number | boolean> = {}) {
    if (import.meta.client) {
      const win = window as unknown as { gtag?: (...args: unknown[]) => void }
      if (typeof win.gtag === 'function') {
        win.gtag('event', eventName, params)
      }
    }
  }

  return { trackEvent }
}
