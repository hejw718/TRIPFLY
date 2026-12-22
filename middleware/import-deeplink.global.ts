// 深連結 /?import=1（海巡回覆、分享用）：在伺服器端直接轉到「全新」空白行程並打開貼上檢查。
// - 不先畫首頁再跳（不會閃一下首頁）
// - 一律開新 id，不重用任何既有草稿：回訪使用者點連結，匯入不能蓋到自己的行程
// - utm 參數帶過去，GA 還是量得到海巡來源
export default defineNuxtRouteMiddleware((to) => {
  if (to.path !== '/' || to.query.import !== '1') return
  const query: Record<string, string> = { import: 'own' }
  for (const [k, v] of Object.entries(to.query)) {
    if (k.startsWith('utm_') && typeof v === 'string') query[k] = v
  }
  const id = `trip-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
  return navigateTo({ path: `/planner/${id}`, query }, { redirectCode: 302 })
})
