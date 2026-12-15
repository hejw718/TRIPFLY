import { readCommunityItineraries } from '~/server/utils/communityStore'
import { findPublishedForPlanner } from '~/utils/publishItinerary'
import { verifyCloudTripEditKey } from '~/server/utils/tripStore'

// 這份雲端行程已公開的那篇（slug、暱稱）：要拿得出共編金鑰才回，
// 公開 API 不給來源 id，外人查不到哪篇是哪份行程發的。用 POST 免得金鑰出現在網址與紀錄裡。
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  const body = await readBody<{ plannerId?: string; editKey?: string }>(event)
  const plannerId = String(body?.plannerId || '').trim().slice(0, 80)
  const editKey = String(body?.editKey || '').trim()
  if (!plannerId || !editKey || !(await verifyCloudTripEditKey(plannerId, editKey, event))) {
    return { published: null }
  }
  const list = await readCommunityItineraries(event)
  return { published: findPublishedForPlanner(list, plannerId) }
})
