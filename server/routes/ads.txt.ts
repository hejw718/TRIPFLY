// 自動產生 Google AdSense 審核必備的 /ads.txt（只要設定 NUXT_PUBLIC_ADSENSE_CLIENT_ID 即自動輸出）
export default defineEventHandler((event) => {
  const config = useRuntimeConfig()
  const rawClient = String(config.public.adsenseClientId || '').trim()

  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  setResponseHeader(event, 'Cache-Control', 'public, max-age=86400')

  if (!rawClient) {
    return '# 尚未設定 Google AdSense 發布商 ID（請設定環境變數 NUXT_PUBLIC_ADSENSE_CLIENT_ID）\n'
  }

  // AdSense ads.txt 格式使用 pub-xxxxxxxxxxxxxxxx（去掉 ca- 前綴）
  const pubId = rawClient.replace(/^ca-/, '')
  return `google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`
})
