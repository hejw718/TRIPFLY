import { setHeader } from 'h3'
import { readSiteSettings } from '~/server/utils/adminSettingsStore'

/** 前台讀取目前網站設定（聯絡資訊、社群、全站 SEO），儲存後立即更新 */
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-cache')
  const settings = await readSiteSettings(event)
  return { settings }
})
