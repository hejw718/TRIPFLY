import { CITY_COVER_IMAGES as CITY_COVER_FALLBACK, getCityCover, getDestinationCover } from '~/utils/cityCover'
import type { PublicItinerary } from '~/types/travel'

// 2026-12-30：行程靈感全面改用「直直走 SmoothWay 專屬 Q 版粗圓線條滿版插畫」
// 放 public/covers/itinerary/*.webp（1200x675，每張 67–104 KB），統一全站文創手帳畫風。
const KAWAII_COVERS = {
  tokyoAsakusa: '/covers/itinerary/tokyo-asakusa.webp',
  tokyoDisneyFuji: '/covers/itinerary/tokyo-disney-fuji.webp',
  busanCapsule: '/covers/itinerary/busan-capsule.webp',
  busanSunset: '/covers/itinerary/busan-sunset.webp',
  kansaiKyoto: '/covers/itinerary/kansai-kyoto.webp',
  seoulCity: '/covers/itinerary/seoul-city.webp',
  okinawaOcean: '/covers/itinerary/okinawa-ocean.webp',
  shikokuDogo: '/covers/itinerary/shikoku-dogo.webp',
  kyushuFukuoka: '/covers/itinerary/kyushu-fukuoka.webp',
  hokkaidoOtaru: '/covers/itinerary/hokkaido-otaru.webp'
} as const

// 明確指定各篇已知行程封面，確保同城市多篇並排時錯開不同場景
const ITINERARY_COVERS: Record<string, string> = {
  // 東京：迪士尼／富士山用樂園富士山，其餘用淺草東京鐵塔
  'tokyo-5-days-first-time': KAWAII_COVERS.tokyoAsakusa,
  'tokyo-3-days-weekend-sprint': KAWAII_COVERS.tokyoAsakusa,
  'community-tokyo-6d-my8mqoot': KAWAII_COVERS.tokyoDisneyFuji,
  'community-tokyo-6d-my2eraid': KAWAII_COVERS.tokyoDisneyFuji,
  'community-tokyo-5d-my2hdyut': KAWAII_COVERS.tokyoAsakusa,
  // 釜山：膠囊列車／甘川洞 與 松島纜車夕陽 錯開
  'community-busan-5d-my0xydww': KAWAII_COVERS.busanCapsule,
  'community-busan-4d-mxzuqybs': KAWAII_COVERS.busanCapsule,
  'community-busan-2d-mxykz5pp': KAWAII_COVERS.busanCapsule,
  'community-busan-1d-mxzgb006': KAWAII_COVERS.busanSunset,
  'community-busan-2d-mxzg27b8': KAWAII_COVERS.busanSunset,
  'community-busan-1d-mxneguss': KAWAII_COVERS.busanSunset,
  'busan-1-day-express': KAWAII_COVERS.busanSunset,
  'busan-3-days-ocean-chill': KAWAII_COVERS.busanSunset,
  // 京阪神
  'kansai-5-days-classic': KAWAII_COVERS.kansaiKyoto,
  'kansai-4-days-usj-kobe': KAWAII_COVERS.kansaiKyoto,
  'community-kansai-1d-mxym1x8u': KAWAII_COVERS.kansaiKyoto,
  // 福岡／九州
  'community-fukuoka-5d-mxzze1ec': KAWAII_COVERS.kyushuFukuoka,
  'community-kyushu-7d-mxknhknt': KAWAII_COVERS.kyushuFukuoka,
  // 首爾／沖繩／四國
  'seoul-4-days-girls-shopping': KAWAII_COVERS.seoulCity,
  'okinawa-4-days-family': KAWAII_COVERS.okinawaOcean,
  'shikoku-3-days-family': KAWAII_COVERS.shikokuDogo
}

function pickKawaiiCoverByContext(
  trip: Pick<PublicItinerary, 'slug' | 'cityId'> &
    Partial<Pick<PublicItinerary, 'title' | 'cityName' | 'customDestination' | 'country'>>
): string | null {
  const text = `${trip.title || ''} ${trip.customDestination || ''} ${trip.cityName || ''} ${trip.slug || ''}`

  // 先依明確地名（避免舊自訂目的地 cityId 留在預設值）
  if (/福岡|博多|九州|熊本|由布院|別府|鹿兒島|長崎|佐世保|門司港|小倉|fukuoka|kyushu/i.test(text)) {
    return KAWAII_COVERS.kyushuFukuoka
  }
  if (/北海道|札幌|小樽|函館|旭川|富良野|美瑛|登別|洞爺|hokkaido|sapporo|otaru/i.test(text)) {
    return KAWAII_COVERS.hokkaidoOtaru
  }
  if (/沖繩|那霸|古宇利|石垣|宮古|okinawa/i.test(text)) {
    return KAWAII_COVERS.okinawaOcean
  }
  if (/四國|高松|松山|道後|高知|德島|shikoku/i.test(text)) {
    return KAWAII_COVERS.shikokuDogo
  }
  if (/首爾|聖水|弘大|明洞|江南|seoul/i.test(text)) {
    return KAWAII_COVERS.seoulCity
  }
  if (/釜山|海雲台|廣安|甘川|松島|busan/i.test(text)) {
    return /夕陽|松島|纜車|看海|慢活|24H|BIG\s*5|特種兵|快閃/i.test(text)
      ? KAWAII_COVERS.busanSunset
      : KAWAII_COVERS.busanCapsule
  }
  if (/京阪神|京都|大阪|神戶|奈良|嵐山|環球|比叡山|kansai|kyoto|osaka|kobe/i.test(text)) {
    return KAWAII_COVERS.kansaiKyoto
  }
  if (/東京|淺草|澀谷|新宿|上野|迪士尼|富士山|河口湖|鎌倉|橫濱|tokyo/i.test(text)) {
    return /迪士尼|樂園|富士山|河口湖|disney|fuji/i.test(text)
      ? KAWAII_COVERS.tokyoDisneyFuji
      : KAWAII_COVERS.tokyoAsakusa
  }

  // 若標題與自訂目的地都沒有具體地名，再看 cityId 主城市
  const baseCity = String(trip.cityId || '').split('-')[0]
  if (baseCity === 'tokyo') return KAWAII_COVERS.tokyoAsakusa
  if (baseCity === 'busan') return KAWAII_COVERS.busanCapsule
  if (baseCity === 'kansai') return KAWAII_COVERS.kansaiKyoto
  if (baseCity === 'seoul') return KAWAII_COVERS.seoulCity
  if (baseCity === 'okinawa') return KAWAII_COVERS.okinawaOcean
  if (baseCity === 'shikoku') return KAWAII_COVERS.shikokuDogo
  if (baseCity === 'hokkaido') return KAWAII_COVERS.hokkaidoOtaru
  return null
}

export function getItineraryCover(
  trip: Pick<PublicItinerary, 'slug' | 'cityId'> &
    Partial<Pick<PublicItinerary, 'title' | 'cityName' | 'customDestination' | 'country' | 'coverImageUrl'>>
): string {
  // 後台自訂封面優先（只有管理員 API 寫得進來，只收 https）
  if (trip.coverImageUrl) return trip.coverImageUrl
  if (ITINERARY_COVERS[trip.slug]) return ITINERARY_COVERS[trip.slug]
  const kawaii = pickKawaiiCoverByContext(trip)
  if (kawaii) return kawaii
  const label = `${trip.customDestination || ''} ${trip.cityName || ''}`
  if (trip.customDestination || !CITY_COVER_FALLBACK[trip.cityId]) {
    return getDestinationCover(label, trip.cityId)
  }
  return getCityCover(trip.cityId)
}
