// 全站註冊 Service Worker（含出門手冊版型，直接開手冊連結也能離線）
// 開發環境跳過以免快取干擾熱重載
export default defineNuxtPlugin(() => {
  if (import.meta.dev || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
})
