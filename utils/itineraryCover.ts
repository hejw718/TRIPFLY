import type { PublicItinerary } from '~/types/travel'

// 2026-12-30：行程靈感全面改用「直直走 SmoothWay 專屬 Q 版粗圓線條滿版插畫」
// 放 public/covers/itinerary/*.webp（1200x675，輕量 WebP），統一全站文創手帳畫風。
const KAWAII_COVERS = {
  tokyoAsakusa: '/covers/itinerary/tokyo-asakusa.webp',
  tokyoDisneyFuji: '/covers/itinerary/tokyo-disney-fuji.webp',
  tokyoFujiLake: '/covers/itinerary/tokyo-fuji-lake.webp',
  busanCapsule: '/covers/itinerary/busan-capsule.webp',
  busanSunset: '/covers/itinerary/busan-sunset.webp',
  busanGamcheon: '/covers/itinerary/busan-gamcheon.webp',
  busanPrince: '/covers/itinerary/busan-prince.webp',
  busanNightDrone: '/covers/itinerary/busan-night-drone.webp',
  kansaiKyoto: '/covers/itinerary/kansai-kyoto.webp',
  kansaiOsakaKobe: '/covers/itinerary/kansai-osaka-kobe.webp',
  japanRopeway: '/covers/itinerary/japan-ropeway.webp',
  seoulCity: '/covers/itinerary/seoul-city.webp',
  okinawaOcean: '/covers/itinerary/okinawa-ocean.webp',
  shikokuDogo: '/covers/itinerary/shikoku-dogo.webp',
  kyushuFukuoka: '/covers/itinerary/kyushu-fukuoka.webp',
  hokkaidoOtaru: '/covers/itinerary/hokkaido-otaru.webp',
  defaultSamoyed: '/covers/itinerary/default-samoyed.webp',
  samoyedSpring: '/covers/itinerary/samoyed-spring.webp',
  samoyedSummer: '/covers/itinerary/samoyed-summer.webp',
  samoyedAutumn: '/covers/itinerary/samoyed-autumn.webp',
  samoyedWinter: '/covers/itinerary/samoyed-winter.webp'
} as const

// 明確指定各篇已知行程封面，確保符合行程亮點且同城市多篇並排時零撞圖
const ITINERARY_COVERS: Record<string, string> = {
  // 東京（3 張錯開：迪士尼、淺草、河口湖花海）
  'community-tokyo-6d-my8mqoot': KAWAII_COVERS.tokyoDisneyFuji,
  'community-tokyo-5d-my2hdyut': KAWAII_COVERS.tokyoAsakusa,
  'community-tokyo-6d-my2eraid': KAWAII_COVERS.tokyoFujiLake,
  'tokyo-5-days-first-time': KAWAII_COVERS.tokyoAsakusa,
  'tokyo-3-days-weekend-sprint': KAWAII_COVERS.tokyoAsakusa,
  // 釜山（5 張錯開：膠囊列車、廣安里夜景無人機、甘川洞彩色階梯、甘川洞小王子、松島夕陽纜車）
  'community-busan-5d-my0xydww': KAWAII_COVERS.busanCapsule,
  'community-busan-4d-mxzuqybs': KAWAII_COVERS.busanNightDrone,
  'community-busan-1d-mxzgb006': KAWAII_COVERS.busanGamcheon,
  'community-busan-2d-mxzg27b8': KAWAII_COVERS.busanSunset,
  'community-busan-2d-mxykz5pp': KAWAII_COVERS.busanPrince,
  'community-busan-1d-mxneguss': KAWAII_COVERS.busanGamcheon,
  'busan-1-day-express': KAWAII_COVERS.busanSunset,
  'busan-3-days-ocean-chill': KAWAII_COVERS.busanNightDrone,
  // 京阪神（3 張錯開：京都鳥居小鹿、大阪城神戶港塔、比叡山纜車古寺）
  'kansai-5-days-classic': KAWAII_COVERS.kansaiKyoto,
  'kansai-4-days-usj-kobe': KAWAII_COVERS.kansaiOsakaKobe,
  'community-kansai-1d-mxym1x8u': KAWAII_COVERS.japanRopeway,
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

  // 山林纜車／古寺專線（如比叡山、高野山、箱根纜車）
  if (/比叡山|八瀨纜車|高野山|鞍馬|貴船|ropeway/i.test(text)) {
    return KAWAII_COVERS.japanRopeway
  }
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
    if (/無人機|夜景|煙火|廣安里.*夜/i.test(fullText)) return KAWAII_COVERS.busanNightDrone
    if (/小王子/i.test(fullText)) return KAWAII_COVERS.busanPrince
    if (/甘川|白淺灘|gamcheon/i.test(text)) return KAWAII_COVERS.busanGamcheon
    if (/松島|纜車|夕陽|海灘|songdo/i.test(fullText) && !/膠囊|blueline/i.test(text)) {
      return KAWAII_COVERS.busanSunset
    }
    return KAWAII_COVERS.busanCapsule
  }
  if (/京阪神|京都|大阪|神戶|奈良|嵐山|環球|比叡山|kansai|kyoto|osaka|kobe/i.test(text)) {
    if (/大阪城|神戶|道頓堀|環球|usj|kobe|osaka/i.test(text) && !/清水寺|伏見|奈良/i.test(text)) {
      return KAWAII_COVERS.kansaiOsakaKobe
    }
    if (/纜車|比叡山/i.test(fullText) && !/伏見|清水寺|大阪城/i.test(fullText)) {
      return KAWAII_COVERS.japanRopeway
    }
    return KAWAII_COVERS.kansaiKyoto
  }
  if (/東京|淺草|澀谷|新宿|上野|迪士尼|富士山|河口湖|鎌倉|橫濱|tokyo/i.test(text)) {
    if (/河口湖|大石公園|山中湖|富士五湖|kawaguchiko/i.test(fullText) && !/迪士尼|disney/i.test(text)) {
      return KAWAII_COVERS.tokyoFujiLake
    }
    if (/迪士尼|樂園|disney/i.test(fullText)) {
      return KAWAII_COVERS.tokyoDisneyFuji
    }
    if (/富士山|fuji/i.test(fullText)) {
      return KAWAII_COVERS.tokyoFujiLake
    }
    return KAWAII_COVERS.tokyoAsakusa
  }

  // 若標題與自訂目的地都沒有具體地名，再看 cityId 主城市
  const baseCity = String(trip.cityId || '').split('-')[0]
  if (baseCity === 'tokyo') {
    if (/迪士尼|樂園|disney/i.test(fullText)) return KAWAII_COVERS.tokyoDisneyFuji
    if (/河口湖|富士山|大石公園|fuji/i.test(fullText)) return KAWAII_COVERS.tokyoFujiLake
    return KAWAII_COVERS.tokyoAsakusa
  }
  if (baseCity === 'busan') {
    if (/無人機|夜景/i.test(fullText)) return KAWAII_COVERS.busanNightDrone
    if (/甘川|gamcheon/i.test(fullText) && !/膠囊/i.test(fullText)) return KAWAII_COVERS.busanGamcheon
    if (/松島|纜車|夕陽|songdo/i.test(fullText) && !/膠囊/i.test(fullText)) return KAWAII_COVERS.busanSunset
    return KAWAII_COVERS.busanCapsule
  }
  if (baseCity === 'kansai') {
    if (/大阪城|神戶|道頓堀|kobe/i.test(fullText) && !/清水寺|伏見|奈良/i.test(fullText)) {
      return KAWAII_COVERS.kansaiOsakaKobe
    }
    return KAWAII_COVERS.kansaiKyoto
  }
  if (baseCity === 'seoul') return KAWAII_COVERS.seoulCity
  if (baseCity === 'okinawa') return KAWAII_COVERS.okinawaOcean
  if (baseCity === 'shikoku') return KAWAII_COVERS.shikokuDogo
  if (baseCity === 'hokkaido') return KAWAII_COVERS.hokkaidoOtaru
  return null
}

/** 依行程出發月份或標題季節關鍵字挑選春夏秋冬薩摩耶封面 */
function pickSeasonalSamoyedCover(
  trip: Partial<Pick<PublicItinerary, 'title' | 'startDate' | 'visitedDate'>>
): string {
  const title = trip.title || ''
  if (/櫻花|賞櫻|春季|春遊/i.test(title)) return KAWAII_COVERS.samoyedSpring
  if (/暑假|盛夏|夏日|夏季/i.test(title)) return KAWAII_COVERS.samoyedSummer
  if (/楓葉|賞楓|銀杏|秋季|秋遊/i.test(title)) return KAWAII_COVERS.samoyedAutumn
  if (/雪景|玩雪|滑雪|聖誕|跨年|冬季|冬日/i.test(title)) return KAWAII_COVERS.samoyedWinter

  // 優先解析 startDate (YYYY-MM-DD) 或 visitedDate / 標題中的月份（如 9/27、4月）
  const dateSource = `${trip.startDate || ''} ${trip.visitedDate || ''}`
  let month: number | null = null
  const isoMatch = /\b\d{4}-(\d{1,2})(?:-\d{1,2})?\b/.exec(dateSource)
  if (isoMatch) {
    month = Number(isoMatch[1])
  } else {
    const zhMonth = /(\d{1,2})\s*月/.exec(`${dateSource} ${title}`)
    if (zhMonth) month = Number(zhMonth[1])
    else {
      const slashMonth = /\b(\d{1,2})\/\d{1,2}\b/.exec(title)
      if (slashMonth) month = Number(slashMonth[1])
    }
  }

  if (month && month >= 1 && month <= 12) {
    if (month >= 3 && month <= 5) return KAWAII_COVERS.samoyedSpring
    if (month >= 6 && month <= 8) return KAWAII_COVERS.samoyedSummer
    if (month >= 9 && month <= 11) return KAWAII_COVERS.samoyedAutumn
    return KAWAII_COVERS.samoyedWinter
  }
  return KAWAII_COVERS.defaultSamoyed
}

export function getItineraryCover(
  trip: Pick<PublicItinerary, 'slug' | 'cityId'> &
    Partial<Pick<PublicItinerary, 'title' | 'cityName' | 'customDestination' | 'country' | 'coverImageUrl' | 'days' | 'startDate' | 'visitedDate'>>
): string {
  // 2026-12-30：全面統一為 Q 版滿版插畫封面；已知行程對照表優先（覆蓋過去後台存的舊實景圖）
  if (ITINERARY_COVERS[trip.slug]) return ITINERARY_COVERS[trip.slug]
  // 後台自訂新 Q 版封面（若未來管理員指定 /covers/itinerary/）優先
  if (trip.coverImageUrl && trip.coverImageUrl.includes('/covers/itinerary/')) {
    return trip.coverImageUrl
  }
  const kawaii = pickKawaiiCoverByContext(trip)
  if (kawaii) return kawaii
  // 還沒畫專屬地區圖的新城市／自訂國家行程，依季節自動配春夏秋冬薩摩耶封面
  return pickSeasonalSamoyedCover(trip)
}
