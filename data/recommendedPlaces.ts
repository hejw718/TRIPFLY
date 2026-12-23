import { getPlacesByCity } from '~/data/places'
import type { CityId, Place } from '~/types/travel'

type RecommendedPlaceSeed = Omit<Place, 'cityId' | 'country'> & {
  country?: string
}

interface RecommendedPlaceGroup {
  aliases: string[]
  places: RecommendedPlaceSeed[]
}

function seed(
  id: string,
  name: string,
  cityName: string,
  category: Place['category'],
  lat: number,
  lng: number,
  stayMinutes: number,
  summary: string,
  tags: string[],
  estimatedCostTwd = 500,
  country = '日本',
  opts: Partial<Pick<Place, 'openHours' | 'checkedAt' | 'localName' | 'localAddress' | 'nearestStation' | 'openMonths' | 'bestTime' | 'tips'>> = {}
): RecommendedPlaceSeed {
  return {
    id,
    name,
    cityName,
    country,
    category,
    lat,
    lng,
    stayMinutes,
    openHours: '依官方公告',
    summary,
    estimatedCostTwd,
    tags,
    ...opts
  }
}

// 內建六城以外的熱門複合目的地推薦池。目的地寫成
// 「日本北九州（熊本・長崎・佐世保・福岡）」時，依文字中各城市
// 出現的順序合併，不再因為 customDestination 就整片空白。
const RECOMMENDED_GROUPS: RecommendedPlaceGroup[] = [
  {
    aliases: ['熊本', 'kumamoto', '阿蘇', 'aso'],
    places: [
      seed('kyushu-kumamoto-castle', '熊本城', '熊本', '文化古蹟', 32.8062, 130.7058, 120, '熊本代表地標，可與櫻之馬場城彩苑一起順路安排。', ['必去', '城堡', '歷史']),
      seed('kyushu-sakuranobaba', '櫻之馬場 城彩苑', '熊本', '美食商圈', 32.8035, 130.7012, 75, '熊本城旁的美食與伴手禮街區，適合午餐或點心。', ['美食', '伴手禮']),
      seed('kyushu-suizenji', '水前寺成趣園', '熊本', '景點', 32.7903, 130.7343, 75, '以富士山造景聞名的日式庭園，步調輕鬆。', ['庭園', '散步']),
      seed('kyushu-aso', '阿蘇火山中岳', '熊本', '景點', 32.8847, 131.1041, 150, '阿蘇火山口與草千里一帶，天候與管制需出發前確認。', ['自然', '火山', '自駕'])
    ]
  },
  {
    aliases: ['長崎', 'nagasaki'],
    places: [
      seed('kyushu-glover-garden', '哥拉巴園', '長崎', '文化古蹟', 32.7337, 129.8695, 105, '南山手洋館群與港景，鄰近大浦天主堂。', ['必去', '歷史', '港景']),
      seed('kyushu-oura-cathedral', '大浦天主堂', '長崎', '文化古蹟', 32.7342, 129.8703, 45, '日本現存最古老的哥德式教堂之一。', ['歷史', '教堂']),
      seed('kyushu-nagasaki-peace-park', '長崎和平公園', '長崎', '文化古蹟', 32.7763, 129.8632, 75, '和平祈念像與原爆資料館周邊，建議預留安靜參觀時間。', ['歷史', '和平']),
      seed('kyushu-mount-inasa', '稻佐山夜景', '長崎', '海景散步', 32.7531, 129.8497, 90, '俯瞰長崎港與市區燈火，傍晚前往最順。', ['夜景', '展望台']),
      seed('kyushu-dejima', '出島', '長崎', '文化古蹟', 32.7434, 129.8732, 75, '江戶時代荷蘭商館所在地，可認識長崎開港歷史。', ['歷史', '博物館'])
    ]
  },
  {
    aliases: ['佐世保', 'sasebo'],
    places: [
      seed('kyushu-huis-ten-bosch', '豪斯登堡', '佐世保', '景點', 33.0863, 129.7892, 360, '歐式街景與運河主題園區，適合安排大半天至整天。', ['主題樂園', '親子', '夜景'], 1800),
      seed('kyushu-kujukushima', '九十九島珍珠海洋遊覽區', '佐世保', '海景散步', 33.1623, 129.6754, 120, '可搭遊覽船看九十九島海灣與水族館。', ['海景', '遊船', '親子']),
      seed('kyushu-sasebo-gobangai', 'させぼ五番街', '佐世保', '美食商圈', 33.1654, 129.7252, 90, '佐世保站旁購物與用餐據點，轉乘前後都方便。', ['購物', '美食']),
      seed('kyushu-tenkaiho', '展海峰', '佐世保', '海景散步', 33.165, 129.642, 60, '俯瞰九十九島的展望點，自駕順路停留。', ['展望台', '海景', '自駕'])
    ]
  },
  {
    aliases: ['福岡', 'fukuoka', '博多', 'hakata', '太宰府', 'dazaifu'],
    places: [
      seed('kyushu-dazaifu', '太宰府天滿宮', '福岡', '文化古蹟', 33.5213, 130.5351, 105, '學問之神總本宮，參道美食與梅枝餅值得一起逛。', ['必去', '神社', '美食'], 500, '日本', { nearestStation: '太宰府站（西鐵太宰府線）', checkedAt: '2026-12-23' }),
      seed('kyushu-ohori-park', '大濠公園', '福岡', '海景散步', 33.5864, 130.3794, 75, '湖畔步道與福岡城跡相鄰，適合放慢步調。', ['公園', '散步'], 500, '日本', { nearestStation: '大濠公園站（福岡地鐵空港線）', checkedAt: '2026-12-23' }),
      seed('kyushu-canal-city', '博多運河城', '福岡', '美食商圈', 33.5897, 130.4112, 120, '購物、餐飲與拉麵競技場集中，雨天也好安排。', ['購物', '美食'], 500, '日本', { nearestStation: '櫛田神社前站（福岡地鐵七隈線）', checkedAt: '2026-12-23' }),
      seed('kyushu-fukuoka-tower', '福岡塔', '福岡', '海景散步', 33.5933, 130.3514, 75, '百道海濱地標，可與海濱公園一起安排。', ['展望台', '海景'], 500, '日本', { nearestStation: '西新站（福岡地鐵空港線）轉巴士', checkedAt: '2026-12-23' }),
      seed('kyushu-kushida-shrine', '櫛田神社', '福岡', '文化古蹟', 33.5928, 130.4103, 45, '博多總鎮守，鄰近川端通商店街。', ['神社', '歷史'], 500, '日本', { nearestStation: '櫛田神社前站（福岡地鐵七隈線）', checkedAt: '2026-12-23' }),
      // 2026-12-23 補池：逐家查證營業／公休（福岡市・各官網／觀光協會資料）
      seed('kyushu-nakasu-yatai', '中洲屋台街', '福岡', '美食商圈', 33.5915, 130.4055, 90, '那珂川沿岸屋台，拉麵燒鳥配夜景，晚上才出攤。', ['屋台', '夜景', '美食'], 700, '日本', { openHours: '18:00–翌01:00（各攤不同，週日多休）', checkedAt: '2026-12-23', localName: '中洲屋台', nearestStation: '中洲川端站（福岡地鐵空港線）', bestTime: 'evening', tips: '先看料金表再入座，雨天強風可能休攤' }),
      seed('kyushu-kawabata', '川端通商店街', '福岡', '美食商圈', 33.592, 130.4108, 60, '博多最古老商店街，櫛田神社旁吃小吃買伴手禮。', ['商店街', '伴手禮'], 400, '日本', { openHours: '10:00–19:00（各店不同）', checkedAt: '2026-12-23', localName: '川端通商店街', nearestStation: '櫛田神社前站（福岡地鐵七隈線）' }),
      seed('kyushu-fukuoka-art-museum', '福岡市美術館', '福岡', '文化古蹟', 33.584, 130.3797, 90, '大濠公園裡的美術館，雨天和大濠散步排一起。', ['美術館', '雨天室內'], 100, '日本', { openHours: '09:30–17:30（週一休館）', checkedAt: '2026-12-23', localName: '福岡市美術館', localAddress: '福岡県福岡市中央区大濠公園1-6', nearestStation: '大濠公園站（福岡地鐵空港線）' }),
      seed('kyushu-momochi', '百道海濱公園', '福岡', '海景散步', 33.595, 130.3525, 60, '福岡塔旁的人工海灘，傍晚看夕陽散步。', ['海灘', '散步'], 0, '日本', { openHours: '全天開放', checkedAt: '2026-12-23', localName: 'シーサイドももち海浜公園', nearestStation: '西新站（福岡地鐵空港線）' }),
      seed('kyushu-hakozaki', '筥崎宮', '福岡', '文化古蹟', 33.6153, 130.4258, 45, '日本三大八幡宮之一，離博多不遠順路參拜。', ['神社', '歷史'], 0, '日本', { openHours: '自由參拜（社務所 09:00–17:00）', checkedAt: '2026-12-23', localName: '筥崎宮', localAddress: '福岡県福岡市東区箱崎1-22-1', nearestStation: '箱崎宮前站（福岡地鐵箱崎線）' }),
      seed('kyushu-uminonakamichi', '海之中道海濱公園', '福岡', '自然景觀', 33.6588, 130.3535, 240, '近郊約15公里，博多搭JR約40分。花海動物租單車，排大半天。', ['近郊', '親子', '公園'], 100, '日本', { openHours: '09:30–17:30（11–2月至17:00，冬季多週二休園）', checkedAt: '2026-12-23', localName: '国営海の中道海浜公園', nearestStation: '海之中道站（JR香椎線）', tips: '休園日多，出發前看官網開園日曆' }),
      seed('kyushu-yanagawa', '柳川遊船', '福岡', '文化體驗', 33.162, 130.402, 180, '近郊約50公里，天神搭西鐵約50分。撐篙遊護城河約1小時，下船吃蒸籠鰻魚飯。', ['近郊', '遊船'], 450, '日本', { openHours: '09:10–15:30 受理（12–2月暖桌船）', checkedAt: '2026-12-23', localName: '柳川川下り', nearestStation: '西鐵柳川站（西鐵天神大牟田線）' }),
      seed('kyushu-itoshima-oyster', '糸島牡蠣小屋（岐志漁港）', '福岡', '知名餐廳', 33.553, 130.187, 90, '近郊約30公里，冬季限定烤牡蠣，賣完就收。', ['近郊', '海鮮', '冬季限定'], 800, '日本', { openHours: '10:00–16:00（10月–翌年4月）', checkedAt: '2026-12-23', localName: '岐志漁港 牡蠣小屋', openMonths: [10, 11, 12, 1, 2, 3, 4], tips: '午餐時段排，太晚到牡蠣可能賣完', nearestStation: '岐志巴士站（昭和巴士）' }),
      seed('kyushu-sakurai-shrine', '櫻井神社', '福岡', '文化古蹟', 33.6282, 130.192, 60, '糸島櫻井神社本宮，和二見浦夫婦岩同一天順路。', ['近郊', '神社'], 0, '日本', { openHours: '09:00–17:00', checkedAt: '2026-12-23', localName: '櫻井神社', localAddress: '福岡県糸島市志摩桜井4227', nearestStation: '櫻井巴士站（昭和巴士）' }),
      seed('kyushu-futamigaura', '櫻井二見浦夫婦岩', '福岡', '海景散步', 33.64, 130.205, 60, '近郊約25公里，白色鳥居配夫婦岩，糸島海岸線順路。', ['近郊', '海景', '夕陽'], 0, '日本', { openHours: '全天開放', checkedAt: '2026-12-23', localName: '桜井二見ヶ浦', bestTime: 'evening', nearestStation: '二見浦・月與太陽糸島茶房前巴士站（昭和巴士）' }),
      seed('kyushu-miyajidake', '宮地嶽神社', '福岡', '文化古蹟', 33.773, 130.487, 75, '近郊約30公里，JR福間站轉巴士約5分。光之道只在2月和10月特定日子。', ['近郊', '神社', '夕陽'], 0, '日本', { openHours: '自由參拜', checkedAt: '2026-12-23', localName: '宮地嶽神社', localAddress: '福岡県福津市宮司元町7-1', nearestStation: '福間站（JR鹿兒島本線）', bestTime: 'evening' })
    ]
  },
  {
    aliases: ['小倉', 'kokura', '門司港', 'mojiko', 'kitakyushu'],
    places: [
      seed('kyushu-kokura-castle', '小倉城', '北九州', '文化古蹟', 33.8841, 130.8743, 90, '小倉市中心城堡，可與旦過市場順路安排。', ['城堡', '歷史']),
      seed('kyushu-tanga-market', '旦過市場', '北九州', '美食商圈', 33.8824, 130.8783, 75, '北九州廚房，適合早餐與在地小吃。', ['市場', '美食']),
      seed('kyushu-mojiko-retro', '門司港懷舊地區', '北九州', '海景散步', 33.9443, 130.9631, 120, '港邊洋館、鐵道博物館與燒咖哩集中區。', ['港景', '歷史', '美食'])
    ]
  },
  {
    aliases: ['別府', 'beppu', '由布院', '湯布院', 'yufuin', '大分', 'oita'],
    places: [
      seed('kyushu-beppu-jigoku', '別府地獄巡禮', '別府', '景點', 33.3164, 131.4781, 150, '海地獄等溫泉景觀集中，適合自駕或巴士串聯。', ['溫泉', '必去']),
      seed('kyushu-yufuin', '由布院湯之坪街道', '由布院', '美食商圈', 33.2665, 131.356, 150, '溫泉小鎮街區與金鱗湖，適合慢慢逛。', ['溫泉', '美食', '散步'])
    ]
  },
  {
    aliases: ['鹿兒島', 'kagoshima', '櫻島', 'sakurajima'],
    places: [
      seed('kyushu-senganen', '仙巖園', '鹿兒島', '文化古蹟', 31.6171, 130.5774, 105, '借景櫻島與錦江灣的日式庭園。', ['庭園', '歷史', '海景']),
      seed('kyushu-sakurajima', '櫻島', '鹿兒島', '景點', 31.585, 130.657, 180, '搭渡輪登島看火山與展望台，需留意火山資訊。', ['火山', '自然', '渡輪'])
    ]
  },
  {
    aliases: ['奧克蘭', 'auckland'],
    places: [
      seed('nz-sky-tower', '奧克蘭天空塔', '奧克蘭', '景點', -36.8484, 174.7622, 90, '奧克蘭市中心地標，可俯瞰海港與市區。', ['展望台', '必去'], 900, '紐西蘭'),
      seed('nz-mt-eden', '伊甸山 Mt Eden', '奧克蘭', '景點', -36.877, 174.7645, 75, '火山口與市區全景，適合清晨或傍晚。', ['自然', '展望台'], 200, '紐西蘭'),
      seed('nz-auckland-museum', '奧克蘭博物館', '奧克蘭', '文化古蹟', -36.8604, 174.7778, 120, '毛利與太平洋文化展品豐富，雨天也適合。', ['博物館', '文化'], 600, '紐西蘭')
    ]
  },
  {
    aliases: ['羅托魯瓦', 'rotorua'],
    places: [
      seed('nz-te-puia', '蒂普亞 Te Puia', '羅托魯瓦', '文化古蹟', -38.163, 176.2517, 150, '間歇泉、地熱景觀與毛利文化體驗。', ['毛利文化', '地熱', '必去'], 1700, '紐西蘭'),
      seed('nz-redwoods', '紅木森林 Whakarewarewa', '羅托魯瓦', '景點', -38.1623, 176.2707, 90, '高聳紅木林步道與樹冠步道。', ['森林', '散步'], 700, '紐西蘭'),
      seed('nz-polynesian-spa', '波利尼西亞溫泉', '羅托魯瓦', '景點', -38.135, 176.2557, 120, '湖畔溫泉，適合行程尾聲放鬆。', ['溫泉', '放鬆'], 900, '紐西蘭')
    ]
  },
  {
    aliases: ['哈比村', 'hobbiton', '懷托摩', 'waitomo', '漢密爾頓', 'hamilton'],
    places: [
      seed('nz-hobbiton', '哈比人村 Hobbiton', '瑪塔瑪塔', '景點', -37.8722, 175.6829, 150, '魔戒與哈比人電影場景，需預約導覽時段。', ['電影場景', '必去', '預約'], 2300, '紐西蘭'),
      seed('nz-waitomo', '懷托摩螢火蟲洞', '懷托摩', '景點', -38.2613, 175.1032, 90, '搭船看洞穴螢火蟲星空，需預約梯次。', ['洞穴', '螢火蟲', '預約'], 1500, '紐西蘭'),
      seed('nz-hamilton-gardens', '漢密爾頓花園', '漢密爾頓', '景點', -37.8057, 175.3053, 120, '多座主題花園，奧克蘭與羅托魯瓦之間順路。', ['花園', '散步'], 400, '紐西蘭')
    ]
  },
]

/** 依 id 查推薦池站點（交通路段表端點座標／最近車站用；不含 cityId，呼叫端只讀座標與站名）。
 * 放在 RECOMMENDED_GROUPS 之後定義，避免 chunk 初始化順序不同時踩到 TDZ。 */
export function getRecommendedPlaceById(id: string): RecommendedPlaceSeed | undefined {
  for (const group of RECOMMENDED_GROUPS) {
    const hit = group.places.find((place) => place.id === id)
    if (hit) return hit
  }
  return undefined
}

const BUILTIN_ALIAS_POOLS: Array<{ aliases: string[]; cityId: CityId }> = [
  { aliases: ['釜山', 'busan', '慶州', 'gyeongju'], cityId: 'busan' },
  { aliases: ['首爾', 'seoul', '仁川', 'incheon'], cityId: 'seoul' },
  { aliases: ['京阪神', '關西', 'kansai', '大阪', 'osaka', '京都', 'kyoto', '神戶', 'kobe', '奈良', 'nara'], cityId: 'kansai' },
  { aliases: ['東京', 'tokyo', '橫濱', 'yokohama', '鎌倉', 'kamakura'], cityId: 'tokyo' },
  { aliases: ['沖繩', 'okinawa', '那霸', 'naha'], cityId: 'okinawa' },
  { aliases: ['四國', 'shikoku', '高松', 'takamatsu', '松山', 'matsuyama', '德島', 'tokushima', '高知', 'kochi'], cityId: 'shikoku' },
  { aliases: ['北海道', 'hokkaido', '札幌', 'sapporo', '小樽', 'otaru', '函館', 'hakodate', '旭川', 'asahikawa', '富良野', 'furano', '美瑛', 'biei', '登別', '洞爺湖'], cityId: 'hokkaido' }
]

function normalize(raw: string): string {
  return raw.trim().toLowerCase().replace(/[\s・·\-_]+/g, '')
}

function firstAliasIndex(text: string, aliases: string[]): number {
  const indexes = aliases
    .map((alias) => text.indexOf(normalize(alias)))
    .filter((index) => index >= 0)
  return indexes.length ? Math.min(...indexes) : -1
}

/**
 * 依目的地文字取得推薦景點池。
 * - 內建城市：原地點庫。
 * - 複合自訂目的地：拆出文字中出現的城市／地區，依出現順序合併。
 * - 只寫「北九州／九州／紐西蘭」：載入該區全部推薦池。
 * - 完全未知：回傳空陣列，讓呼叫端走地圖搜尋，不混入錯誤城市。
 */
export function getRecommendedPlacesForDestination(
  cityId: CityId,
  customDestination?: string | null
): Place[] {
  const custom = customDestination?.trim() || ''
  if (!custom) return getPlacesByCity(cityId)

  const text = normalize(custom)
  const matched: Array<{ index: number; places: Place[] }> = []

  for (const group of RECOMMENDED_GROUPS) {
    const index = firstAliasIndex(text, group.aliases)
    if (index < 0) continue
    matched.push({
      index,
      places: group.places.map((place) => ({ ...place, cityId, country: place.country || '日本' }))
    })
  }

  for (const pool of BUILTIN_ALIAS_POOLS) {
    const index = firstAliasIndex(text, pool.aliases)
    if (index >= 0) matched.push({ index, places: getPlacesByCity(pool.cityId) })
  }

  // 「北九州（熊本・長崎・佐世保・福岡）」先依括號城市排序，
  // 再補小倉／門司港；只寫「九州」才補齊整個九州池。
  if (/北九州|kitakyushu|九州|kyushu/.test(text)) {
    const kyushuIds = new Set(matched.flatMap((item) => item.places.map((place) => place.id)))
    const northKyushuOnly = /北九州|kitakyushu/.test(text)
    const northKyushuIds = new Set([
      'kyushu-kokura-castle',
      'kyushu-tanga-market',
      'kyushu-mojiko-retro'
    ])
    const kyushuPlaces = RECOMMENDED_GROUPS
      .flatMap((group) => group.places)
      .filter((place) =>
        place.id.startsWith('kyushu-') &&
        !kyushuIds.has(place.id) &&
        (!northKyushuOnly || northKyushuIds.has(place.id))
      )
      .map((place) => ({ ...place, cityId, country: place.country || '日本' }))
    if (kyushuPlaces.length) matched.push({ index: Number.MAX_SAFE_INTEGER, places: kyushuPlaces })
  }
  if (/紐西蘭|newzealand/.test(text)) {
    const nzIds = new Set(matched.flatMap((item) => item.places.map((place) => place.id)))
    const nzPlaces = RECOMMENDED_GROUPS
      .flatMap((group) => group.places)
      .filter((place) => place.id.startsWith('nz-') && !nzIds.has(place.id))
      .map((place) => ({ ...place, cityId, country: place.country || '紐西蘭' }))
    if (nzPlaces.length) matched.push({ index: Number.MAX_SAFE_INTEGER, places: nzPlaces })
  }

  const seen = new Set<string>()
  return matched
    .sort((a, b) => a.index - b.index)
    .flatMap((item) => item.places)
    .filter((place) => {
      if (seen.has(place.id)) return false
      seen.add(place.id)
      return true
    })
}
