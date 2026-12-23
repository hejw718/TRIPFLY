import { CITY_COVER_IMAGES as CITY_COVER_FALLBACK, getCityCover, getDestinationCover } from '~/utils/cityCover'
import type { PublicItinerary } from '~/types/travel'

// 每篇精選行程自己的封面：同城市不同篇不能共用同一張，
// 四國要用道後溫泉本館，不能拿霓虹巷弄充數。
// Wikimedia Commons 穩定檔名（Special:FilePath 轉址），不用會過期的簽名連結。
const ITINERARY_COVERS: Record<string, string> = {
  // 作者本人照片（2026-12-17 釜山一日來回拍的麵包超人聖誕裝置）
  'community-busan-1d-mxneguss': 'https://tripfly.pages.dev/covers/community-busan-1d.jpg',
  // 2026-12-22 逐篇挑圖：每篇用自己主景點的圖，不再同城市共用通用圖
  'community-busan-2d-mxykz5pp': 'https://commons.wikimedia.org/wiki/Special:FilePath/Songdo_Cloud_Trails_Skywalk_Songdo_Beach_Busan_(45749115681).jpg?width=1200',
  'community-kyushu-7d-mxknhknt': 'https://commons.wikimedia.org/wiki/Special:FilePath/Kumamoto_Castle_02n3200.jpg?width=1200',
  'okinawa-4-days-family': 'https://commons.wikimedia.org/wiki/Special:FilePath/Okinawa_Churaumi_Aquarium.jpg?width=1200',
  // 2026-12-23：主打聖水洞／林蔭道／弘大逛街，不用景福宮
  'seoul-4-days-girls-shopping': 'https://commons.wikimedia.org/wiki/Special:FilePath/Hongdae,_Seoul-_Part_II_-_Hongdae2237.jpg?width=1200',
  // 2026-12-23：主打淺草、澀谷新宿，夜間晴空塔太暗、跟主題對不上
  'tokyo-5-days-first-time': 'https://commons.wikimedia.org/wiki/Special:FilePath/Senso-ji_Temple_@_Asakusa_(13824517393).jpg?width=1200',
  'busan-3-days-ocean-chill': 'https://commons.wikimedia.org/wiki/Special:FilePath/Gwangalli_Beach_and_Gwangan_Bridge_Busan.jpg?width=1200',
  'kansai-4-days-usj-kobe': 'https://commons.wikimedia.org/wiki/Special:FilePath/Arashiyama_Bamboo_Grove.jpg?width=1200',
  'tokyo-3-days-weekend-sprint': 'https://commons.wikimedia.org/wiki/Special:FilePath/Shibuya_Crossing_at_night.jpg?width=1200',
  'shikoku-3-days-family': 'https://commons.wikimedia.org/wiki/Special:FilePath/Dogo_onsen_honkan_long_exposure.jpg?width=1200',
  'kansai-5-days-classic': 'https://commons.wikimedia.org/wiki/Special:FilePath/Fushimi_Inari_Taisha_Senbon_Torii.jpg?width=1200',
  // 2026-12-23 補：比叡山不能用京都八坂塔充數；釜山 Pass 兩篇用松島雲端步道／廣安大橋
  'community-kansai-1d-mxym1x8u': 'https://commons.wikimedia.org/wiki/Special:FilePath/Enryakuji_Konponchudo02s5s3200.jpg?width=1200',
  'community-busan-1d-mxzgb006': 'https://commons.wikimedia.org/wiki/Special:FilePath/Songdo_Cloud_Trails_Skywalk_Songdo_Beach_Busan_(30809004917).jpg?width=1200',
  'community-busan-2d-mxzg27b8': 'https://commons.wikimedia.org/wiki/Special:FilePath/Gwangalli_Beach_and_Gwangan_Bridge_Busan.jpg?width=1200'
}

export function getItineraryCover(
  trip: Pick<PublicItinerary, 'slug' | 'cityId'> & Partial<Pick<PublicItinerary, 'cityName' | 'customDestination' | 'country' | 'coverImageUrl'>>
): string {
  // 後台自訂封面優先（只有管理員 API 寫得進來，只收 https）
  if (trip.coverImageUrl) return trip.coverImageUrl
  if (ITINERARY_COVERS[trip.slug]) return ITINERARY_COVERS[trip.slug]
  const label = `${trip.customDestination || ''} ${trip.cityName || ''}`
  if (trip.customDestination || !CITY_COVER_FALLBACK[trip.cityId]) {
    return getDestinationCover(label, trip.cityId)
  }
  return getCityCover(trip.cityId)
}
