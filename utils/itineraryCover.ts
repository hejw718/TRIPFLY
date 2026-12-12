import { CITY_COVER_IMAGES as CITY_COVER_FALLBACK, getCityCover } from '~/utils/cityCover'
import type { PublicItinerary } from '~/types/travel'

// 每篇精選行程自己的封面：同城市不同篇不能共用同一張，
// 四國要用道後溫泉本館，不能拿霓虹巷弄充數。
// Wikimedia Commons 穩定檔名（Special:FilePath 轉址），不用會過期的簽名連結。
const ITINERARY_COVERS: Record<string, string> = {
  'busan-3-days-ocean-chill':
    'https://commons.wikimedia.org/wiki/Special:FilePath/Gwangalli_Beach_and_Gwangan_Bridge_Busan.jpg?width=1200',
  'kansai-4-days-usj-kobe':
    'https://commons.wikimedia.org/wiki/Special:FilePath/NeonSignsDotonbori.jpg?width=1200',
  'tokyo-3-days-weekend-sprint':
    'https://commons.wikimedia.org/wiki/Special:FilePath/Senso-ji_Kaminarimon_1.jpg?width=1200',
  'shikoku-3-days-family':
    'https://commons.wikimedia.org/wiki/Special:FilePath/Dogo_onsen_honkan_long_exposure.jpg?width=1200'
}

// 自訂目的地（cityId 不準）依名稱關鍵字挑封面，沒有的用通用旅行圖，
// 旅人行程跟編輯行程一樣永遠有封面，不出現空白卡。
const DESTINATION_COVERS: [RegExp, string][] = [
  [/釜山|busan/i, CITY_COVER_FALLBACK.busan],
  [/首爾|seoul/i, CITY_COVER_FALLBACK.seoul],
  [/沖繩|okinawa/i, CITY_COVER_FALLBACK.okinawa],
  [/四國|高松|松山|道後|shikoku/i, CITY_COVER_FALLBACK.shikoku],
  [/京都|大阪|神戶|關西|kyoto|osaka|kobe|kansai/i, CITY_COVER_FALLBACK.kansai],
  [/東京|tokyo/i, CITY_COVER_FALLBACK.tokyo],
  [/九州|福岡|熊本|長崎|fukuoka|kumamoto|nagasaki|kyushu/i,
    'https://commons.wikimedia.org/wiki/Special:FilePath/Fukuoka_Tower_and_Momochi_Seaside_Park.jpg?width=1200'],
  [/台灣|台北|台中|台南|高雄|taiwan|taipei/i,
    'https://commons.wikimedia.org/wiki/Special:FilePath/Taipei_101_from_Xiangshan.jpg?width=1200'],
  [/紐西蘭|new zealand/i,
    'https://commons.wikimedia.org/wiki/Special:FilePath/Lake_Tekapo_2020.jpg?width=1200']
]

export function getItineraryCover(
  trip: Pick<PublicItinerary, 'slug' | 'cityId'> & Partial<Pick<PublicItinerary, 'cityName' | 'customDestination' | 'country'>>
): string {
  if (ITINERARY_COVERS[trip.slug]) return ITINERARY_COVERS[trip.slug]
  const label = `${trip.customDestination || ''} ${trip.cityName || ''}`
  if (trip.customDestination || !CITY_COVER_FALLBACK[trip.cityId]) {
    const hit = DESTINATION_COVERS.find(([re]) => re.test(label))
    if (hit) return hit[1]
    if (trip.customDestination) return CITY_COVER_FALLBACK.tokyo
  }
  return getCityCover(trip.cityId)
}

// 圖片載入失敗時的最後備援：品牌色漸層＋目的地字，不留破圖或空白。
export function coverPlaceholder(label: string): string {
  const text = (label || '走順路').slice(0, 8)
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='500'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#1E3240'/><stop offset='1' stop-color='#4A6B5D'/></linearGradient></defs><rect width='800' height='500' fill='url(#g)'/><text x='50%' y='52%' font-size='56' fill='#F4F7F9' text-anchor='middle' font-family='sans-serif' font-weight='700'>${text}</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
