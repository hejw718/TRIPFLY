// 輕量事件追蹤：同時推 GTM dataLayer 與 GA4 gtag（SSR 安全、無 GTM 時 no-op）。
// 舊事件另外鏡射成漏斗事件名（對照表見 utils/analyticsEvents.ts）。
import { funnelMirror, type AnalyticsParams } from '~/utils/analyticsEvents'

export function useAnalytics() {
  function send(eventName: string, params: AnalyticsParams) {
    const win = window as unknown as {
      dataLayer?: Array<Record<string, unknown>>
      gtag?: (...args: unknown[]) => void
    }
    win.dataLayer = win.dataLayer || []
    win.dataLayer.push({ event: eventName, ...params })
    if (typeof win.gtag === 'function') {
      win.gtag('event', eventName, params)
    }
  }

  function trackEvent(eventName: string, params: AnalyticsParams = {}) {
    if (!import.meta.client) return
    try {
      send(eventName, params)
      const mirrored = funnelMirror(eventName, params)
      if (mirrored) send(mirrored[0], mirrored[1])
    } catch {
      // 追蹤失敗不能影響操作
    }
  }

  return { trackEvent }
}
