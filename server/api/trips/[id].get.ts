import { getCloudTrip } from '~/server/utils/tripStore'
import { TRIP_EDIT_KEY_HEADER } from '~/utils/privateNotes'

// 共編金鑰放在標頭（不放網址，免得進瀏覽紀錄、伺服器 log、Referer）：
// 金鑰正確才回私人備註，不對或沒給就當一般讀者（唯讀手冊、公開頁 SSR 都走這條）。

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({
      statusCode: 400,
      statusMessage: '缺少行程代碼。',
    })
  }

  const editKey = getRequestHeader(event, TRIP_EDIT_KEY_HEADER) || ''
  const trip = await getCloudTrip(id, event, editKey)
  if (!trip) {
    throw createError({
      statusCode: 404,
      statusMessage: '找不到這份雲端行程，請確認分享連結是否正確。',
    })
  }

  // 同一個網址依金鑰回不同內容：不讓瀏覽器或 CDN 把含私人備註的回應快取給別人
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'Vary', TRIP_EDIT_KEY_HEADER)
  const { canEdit: _canEdit, ...payload } = trip
  return payload
})
