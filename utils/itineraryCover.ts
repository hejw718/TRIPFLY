import { CITY_COVER_IMAGES as CITY_COVER_FALLBACK, getCityCover, getDestinationCover } from '~/utils/cityCover'
import type { PublicItinerary } from '~/types/travel'

// 每篇精選行程自己的封面：同城市不同篇不能共用同一張，
// 四國要用道後溫泉本館，不能拿霓虹巷弄充數。
// Wikimedia Commons 穩定檔名（Special:FilePath 轉址），不用會過期的簽名連結。
const ITINERARY_COVERS: Record<string, string> = {
  // 作者本人照片（2026-12-17 釜山一日來回拍的麵包超人聖誕裝置）
  'community-busan-1d-mxneguss': 'https://tripfly.pages.dev/covers/community-busan-1d.jpg',
  'busan-3-days-ocean-chill':
    'https://commons.wikimedia.org/wiki/Special:FilePath/Gwangalli_Beach_and_Gwangan_Bridge_Busan.jpg?width=1200',
  'kansai-4-days-usj-kobe':
    'https://commons.wikimedia.org/wiki/Special:FilePath/NeonSignsDotonbori.jpg?width=1200',
  'tokyo-3-days-weekend-sprint':
    'https://commons.wikimedia.org/wiki/Special:FilePath/Senso-ji_Kaminarimon_1.jpg?width=1200',
  'shikoku-3-days-family':
    'https://commons.wikimedia.org/wiki/Special:FilePath/Dogo_onsen_honkan_long_exposure.jpg?width=1200'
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
