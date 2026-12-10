import { getAllPublicItineraries } from '~/server/utils/communityStore'

// 取得所有公開行程（包含旅人公開分享 ＋ 站方精選）
export default defineEventHandler(async () => {
  return await getAllPublicItineraries()
})
