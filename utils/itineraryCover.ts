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
  hokkaidoOtaru: '/covers/itinerary/hokkaido-otaru.webp',
  defaultSamoyed: '/covers/itinerary/default-samoyed.webp'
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
    Partial<Pick<PublicItinerary, 'title' | 'cityName' | 'customDestination' | 'country' | 'days'>>
): string | null {
  const stopNames = (trip.days || [])
    .flatMap((d) => d.stops.map((s) => s.name || s.placeId || ''))
    .join(' ')
  const text = `${trip.title || ''} ${trip.customDestination || ''} ${trip.cityName || ''} ${trip.slug || ''}`
  const fullText = `${text} ${stopNames}`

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
    // 依實際行程站點與標題決定：有膠囊列車／甘川洞優先膠囊海景，有松島纜車／夕陽優先夕陽纜車
    const hasCapsuleOrGamcheon = /膠囊|甘川|青沙浦|blueline|capsule|gamcheon/i.test(fullText)
    const hasSongdoOrSunset = /松島|纜車|夕陽|海灘|廣安里|無人機|songdo|cable/i.test(fullText)
    if (hasSongdoOrSunset && !hasCapsuleOrGamcheon) return KAWAII_COVERS.busanSunset
    if (hasCapsuleOrGamcheon && !hasSongdoOrSunset) return KAWAII_COVERS.busanCapsule
    return /夕陽|松島|纜車|24H|BIG\s*5|特種兵|快閃/i.test(text)
      ? KAWAII_COVERS.busanSunset
      : KAWAII_COVERS.busanCapsule
  }
  if (/京阪神|京都|大阪|神戶|奈良|嵐山|環球|比叡山|kansai|kyoto|osaka|kobe/i.test(text)) {
    return KAWAII_COVERS.kansaiKyoto
  }
  if (/東京|淺草|澀谷|新宿|上野|迪士尼|富士山|河口湖|鎌倉|橫濱|tokyo/i.test(text)) {
    // 標題沒寫但實際行程站點排了迪士尼或富士山／河口湖，也自動配迪士尼富士山封面
    return /迪士尼|樂園|富士山|河口湖|大石公園|disney|fuji|kawaguchiko/i.test(fullText)
      ? KAWAII_COVERS.tokyoDisneyFuji
      : KAWAII_COVERS.tokyoAsakusa
  }

  // 若標題與自訂目的地都沒有具體地名，再看 cityId 主城市
  const baseCity = String(trip.cityId || '').split('-')[0]
  if (baseCity === 'tokyo') {
    return /迪士尼|樂園|富士山|河口湖|disney|fuji/i.test(fullText)
      ? KAWAII_COVERS.tokyoDisneyFuji
      : KAWAII_COVERS.tokyoAsakusa
  }
  if (baseCity === 'busan') {
    return /松島|纜車|夕陽|songdo/i.test(fullText) && !/膠囊|甘川/i.test(fullText)
      ? KAWAII_COVERS.busanSunset
      : KAWAII_COVERS.busanCapsule
  }
  if (baseCity === 'kansai') return KAWAII_COVERS.kansaiKyoto
  if (baseCity === 'seoul') return KAWAII_COVERS.seoulCity
  if (baseCity === 'okinawa') return KAWAII_COVERS.okinawaOcean
  if (baseCity === 'shikoku') return KAWAII_COVERS.shikokuDogo
  if (baseCity === 'hokkaido') return KAWAII_COVERS.hokkaidoOtaru
  return null
}

export function getItineraryCover(
  trip: Pick<PublicItinerary, 'slug' | 'cityId'> &
    Partial<Pick<PublicItinerary, 'title' | 'cityName' | 'customDestination' | 'country' | 'coverImageUrl' | 'days'>>
): string {
  // 2026-12-30：全面統一為 Q 版滿版插畫封面；已知行程對照表優先（覆蓋過去後台存的舊實景圖）
  if (ITINERARY_COVERS[trip.slug]) return ITINERARY_COVERS[trip.slug]
  // 後台自訂新 Q 版封面（若未來管理員指定 /covers/itinerary/）優先
  if (trip.coverImageUrl && trip.coverImageUrl.includes('/covers/itinerary/')) {
    return trip.coverImageUrl
  }
  const kawaii = pickKawaiiCoverByContext(trip)
  if (kawaii) return kawaii
  // 還沒畫專屬地區圖的新城市／自訂國家行程，統一用薩摩耶旅行預設封面，維持全站同畫風
  return KAWAII_COVERS.defaultSamoyed
}
