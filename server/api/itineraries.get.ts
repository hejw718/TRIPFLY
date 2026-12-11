import { getAllPublicItineraries, stripOwnerUserId } from '~/server/utils/communityStore'

// 取得所有公開行程（包含旅人公開分享 ＋ 站方精選）
// 不快取：新投稿要馬上出現在首頁最新六個與 /itinerary 列表
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  return (await getAllPublicItineraries(event)).map(stripOwnerUserId)
})
