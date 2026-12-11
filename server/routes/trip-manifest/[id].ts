// 每份出門手冊自己的 manifest：從手冊頁加入主畫面時，開啟的是這份手冊，不是首頁
export default defineEventHandler((event) => {
  const id = (getRouterParam(event, 'id') || '').replace(/\.json$/, '')
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
    throw createError({ statusCode: 400, statusMessage: '行程代碼格式不正確。' })
  }
  setResponseHeader(event, 'content-type', 'application/manifest+json; charset=utf-8')
  setResponseHeader(event, 'cache-control', 'public, max-age=86400')
  return {
    name: '走順路出門手冊',
    short_name: '走順路',
    description: '走順路 SmoothWay 出門手冊：加到桌面後全螢幕開啟，離線也能查看行程',
    start_url: `/trip/${id}`,
    scope: '/trip/',
    display: 'standalone',
    background_color: '#F4F7F9',
    theme_color: '#1E3240',
    lang: 'zh-Hant',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  }
})
