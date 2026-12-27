import { getPlacesByCity } from '~/data/places'
import type { CityId, Place } from '~/types/travel'

type RecommendedPlaceSeed = Omit<Place, 'cityId' | 'country'> & {
  country?: string
}

interface RecommendedPlaceGroup {
  /** 池子頁路由 slug（/pool/yokohama），顯示名用 label */
  slug: string
  label: string
  aliases: string[]
  places: RecommendedPlaceSeed[]
  /** 這組同時是某內建城市的衛星區：使用者把 anchorPlaceIds 裡的地點選為必去時，
   *  整組併入該城市的池（沒勾就完全不載入，不放大生成器的輸入池） */
  satelliteOf?: { cityId: CityId; anchorPlaceIds: string[] }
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
    slug: 'kumamoto', label: '熊本',
    aliases: ['熊本', 'kumamoto', '阿蘇', 'aso'],
    places: [
      seed('kyushu-kumamoto-castle', '熊本城', '熊本', '文化古蹟', 32.8062, 130.7058, 120, '熊本代表地標，可與櫻之馬場城彩苑一起順路安排。', ['必去', '城堡', '歷史']),
      seed('kyushu-sakuranobaba', '櫻之馬場 城彩苑', '熊本', '美食商圈', 32.8035, 130.7012, 75, '熊本城旁的美食與伴手禮街區，適合午餐或點心。', ['美食', '伴手禮']),
      seed('kyushu-suizenji', '水前寺成趣園', '熊本', '景點', 32.7903, 130.7343, 75, '以富士山造景聞名的日式庭園，步調輕鬆。', ['庭園', '散步']),
      seed('kyushu-aso', '阿蘇火山中岳', '熊本', '景點', 32.8847, 131.1041, 150, '阿蘇火山口與草千里一帶，天候與管制需出發前確認。', ['自然', '火山', '自駕'])
    ]
  },
  {
    slug: 'nagasaki', label: '長崎',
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
    slug: 'sasebo', label: '佐世保',
    aliases: ['佐世保', 'sasebo'],
    places: [
      seed('kyushu-huis-ten-bosch', '豪斯登堡', '佐世保', '景點', 33.0863, 129.7892, 360, '歐式街景與運河主題園區，適合安排大半天至整天。', ['主題樂園', '親子', '夜景'], 1800),
      seed('kyushu-kujukushima', '九十九島珍珠海洋遊覽區', '佐世保', '海景散步', 33.1623, 129.6754, 120, '可搭遊覽船看九十九島海灣與水族館。', ['海景', '遊船', '親子']),
      seed('kyushu-sasebo-gobangai', 'させぼ五番街', '佐世保', '美食商圈', 33.1654, 129.7252, 90, '佐世保站旁購物與用餐據點，轉乘前後都方便。', ['購物', '美食']),
      seed('kyushu-tenkaiho', '展海峰', '佐世保', '海景散步', 33.165, 129.642, 60, '俯瞰九十九島的展望點，自駕順路停留。', ['展望台', '海景', '自駕'])
    ]
  },
  {
    slug: 'fukuoka', label: '福岡',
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
    slug: 'kitakyushu', label: '北九州',
    aliases: ['小倉', 'kokura', '門司港', 'mojiko', 'kitakyushu'],
    places: [
      seed('kyushu-kokura-castle', '小倉城', '北九州', '文化古蹟', 33.8841, 130.8743, 90, '小倉市中心城堡，可與旦過市場順路安排。', ['城堡', '歷史']),
      seed('kyushu-tanga-market', '旦過市場', '北九州', '美食商圈', 33.8824, 130.8783, 75, '北九州廚房，適合早餐與在地小吃。', ['市場', '美食']),
      seed('kyushu-mojiko-retro', '門司港懷舊地區', '北九州', '海景散步', 33.9443, 130.9631, 120, '港邊洋館、鐵道博物館與燒咖哩集中區。', ['港景', '歷史', '美食'])
    ]
  },
  {
    slug: 'beppu-yufuin', label: '別府・由布院',
    aliases: ['別府', 'beppu', '由布院', '湯布院', 'yufuin', '大分', 'oita'],
    places: [
      seed('kyushu-beppu-jigoku', '別府地獄巡禮', '別府', '景點', 33.3164, 131.4781, 150, '海地獄等溫泉景觀集中，適合自駕或巴士串聯。', ['溫泉', '必去']),
      seed('kyushu-yufuin', '由布院湯之坪街道', '由布院', '美食商圈', 33.2665, 131.356, 150, '溫泉小鎮街區與金鱗湖，適合慢慢逛。', ['溫泉', '美食', '散步'])
    ]
  },
  {
    slug: 'kagoshima', label: '鹿兒島',
    aliases: ['鹿兒島', 'kagoshima', '櫻島', 'sakurajima'],
    places: [
      seed('kyushu-senganen', '仙巖園', '鹿兒島', '文化古蹟', 31.6171, 130.5774, 105, '借景櫻島與錦江灣的日式庭園。', ['庭園', '歷史', '海景']),
      seed('kyushu-sakurajima', '櫻島', '鹿兒島', '景點', 31.585, 130.657, 180, '搭渡輪登島看火山與展望台，需留意火山資訊。', ['火山', '自然', '渡輪'])
    ]
  },
  {
    // 2026-12-25 建池：名古屋原本無池（自訂目的地走 AI），依美食合輯線索逐家查證官方
    // ＋補核心景點讓生成能排完整天。咖啡甜點歸景點、正餐知名餐廳。
    slug: 'nagoya', label: '名古屋・犬山',
    aliases: ['名古屋', 'nagoya', '犬山', 'inuyama', '伊勢', 'ise', '鳥羽', 'toba', '白川鄉', '白川郷', 'shirakawa'],
    places: [
      seed('nagoya-castle', '名古屋城', '名古屋', '文化古蹟', 35.1856, 136.8997, 105, '金鯱地標，天守不能上、看本丸御殿，16:30 就關門排上午。', ['必去', '城堡', '歷史'], 200, '日本', { openHours: '09:00–16:30（本丸御殿入場至 16:00，12/29–1/1 休園）', checkedAt: '2026-12-25', localName: '名古屋城', localAddress: '愛知県名古屋市中区本丸1-1', nearestStation: '名古屋城站（地鐵名城線）', tips: '大人 ¥1,000（2026-10 起），天守閣閉館中' }),
      seed('nagoya-atsuta-jingu', '熱田神宮', '名古屋', '文化古蹟', 35.1274, 136.9084, 75, '三種神器草薙劍的古社，森林境內走一圈很靜。', ['必去', '神社'], 0, '日本', { openHours: '境內自由參拜（寶物館 09:00–16:30，每月最後週四與前日休）', checkedAt: '2026-12-25', localName: '熱田神宮', localAddress: '愛知県名古屋市熱田区神宮1-1-1', nearestStation: '熱田神宮西站（地鐵名城線）' }),
      seed('nagoya-osu', '大須觀音與大須商店街', '名古屋', '美食商圈', 35.1594, 136.9055, 120, '觀音旁 1,200 家店的商店街，古著、電器、吃歩き一次逛。', ['商店街', '美食', '購物'], 400, '日本', { openHours: '商店街各店不同（多 11:00–20:00），大須觀音本堂 06:00–19:00', checkedAt: '2026-12-25', localName: '大須観音・大須商店街', nearestStation: '大須觀音站（地鐵鶴舞線）', tips: '太早去很多店還沒開，排下午' }),
      seed('nagoya-oasis21', '綠洲21 水之宇宙船', '名古屋', '景點', 35.171, 136.909, 45, '榮的玻璃大屋頂，晚上點燈拍照好看，旁邊就是電視塔。', ['夜景', '地標'], 0, '日本', { openHours: '水之宇宙船 10:00–21:00', checkedAt: '2026-12-25', localName: 'オアシス21', localAddress: '愛知県名古屋市東区東桜1-11-1', nearestStation: '榮站（地鐵東山線／名城線）', bestTime: 'evening', tips: '屋頂整修 2026-11-04–2027-04-30 關閉，點燈照常' }),
      seed('nagoya-mirai-tower', '中部電力 MIRAI TOWER', '名古屋', '景點', 35.1722, 136.9083, 60, '舊名古屋電視塔，90 公尺展望台看榮夜景。', ['展望台', '夜景'], 260, '日本', { openHours: '10:00–21:00（週六至 21:40，最後入場前 20 分）', checkedAt: '2026-12-25', localName: '中部電力 MIRAI TOWER', nearestStation: '榮站（地鐵東山線／名城線）', bestTime: 'evening', tips: '大人 ¥1,300，夜間活動期間票價不同' }),
      seed('nagoya-toyota-museum', '豐田產業技術紀念館', '名古屋', '文化體驗', 35.1828, 136.8764, 150, '紡織機到汽車的實機展示，名古屋站走路能到，雨天好排。', ['博物館', '雨天室內', '親子'], 200, '日本', { openHours: '09:30–17:00（週一休館，假日順延）', checkedAt: '2026-12-25', localName: 'トヨタ産業技術記念館', localAddress: '愛知県名古屋市西区則武新町4-1-35', nearestStation: '榮生站（名鐵名古屋本線）', tips: '大人 ¥1,000' }),
      seed('nagoya-noritake', '則武之森', '名古屋', '文化體驗', 35.1797, 136.881, 90, '陶瓷品牌 Noritake 的紅磚工廠庭園，逛店看展喝咖啡。', ['庭園', '購物', '雨天室內'], 200, '日本', { openHours: '園區 09:00–19:00（博物館 10:00–17:00，週一休）', checkedAt: '2026-12-25', localName: 'ノリタケの森', localAddress: '愛知県名古屋市西区則武新町3-1-36', nearestStation: '龜島站（地鐵東山線）' }),
      seed('nagoya-railway-park', '磁浮・鐵道館', '名古屋', '文化體驗', 35.0506, 136.851, 180, '新幹線實車和駕駛模擬器，鐵道迷和親子排半天。', ['博物館', '親子', '雨天室內', '近郊'], 240, '日本', { openHours: '10:00–17:30（週二休館，12/28–1/1 休）', checkedAt: '2026-12-25', localName: 'リニア・鉄道館', localAddress: '愛知県名古屋市港区金城ふ頭3-2-2', nearestStation: '金城埠頭站（青波線）', tips: '大人 ¥1,200，名古屋站搭青波線約 24 分' }),
      seed('nagoya-unafuji', '炭燒鰻富士 名站店', '名古屋', '知名餐廳', 35.1688, 136.8854, 75, '炭火鰻魚飯名店，肉厚飯香，可先訂位不用排。', ['鰻魚飯', '午餐', '晚餐'], 900, '日本', { openHours: '11:00–21:00（不定休，1/1 休）', checkedAt: '2026-12-25', localName: '炭焼うな富士 名駅店', localAddress: '愛知県名古屋市中村区名駅4-8-18 名古屋三井ビルディング北館B1F', nearestStation: '名古屋站', tips: '2 人以上可網路訂位' }),
      seed('nagoya-houraiken', '熱田蓬萊軒 松坂屋店', '名古屋', '知名餐廳', 35.1613, 136.908, 90, '鰻魚三吃本家，榮逛街順路吃，尖峰要等。', ['鰻魚飯', '午餐', '晚餐', '必吃'], 900, '日本', { openHours: '平日 11:00–14:30／16:30–20:30，週末 11:00–20:30（週二公休）', checkedAt: '2026-12-25', localName: 'あつた蓬莱軒 松坂屋店', localAddress: '愛知県名古屋市中区栄3-30-8 松坂屋名古屋店南館10F', nearestStation: '矢場町站（地鐵名城線）', tips: '不發整理券，店頭登記名字；松坂屋 10 點開門先登記、11 點回來入場比較不浪費時間' }),
      seed('nagoya-senkame', '千龜串燒', '名古屋', '知名餐廳', 35.1677, 136.9033, 90, '榮的炭火燒鳥老店，只收現金、只能電話訂位。', ['串燒', '晚餐', '居酒屋'], 1400, '日本', { openHours: '17:00–23:45（週日與假日公休）', checkedAt: '2026-12-25', localName: '千亀', localAddress: '愛知県名古屋市中区栄3-1-19 ソフランビル2F', nearestStation: '榮站（地鐵東山線／名城線）', tips: '只收現金，訂位只能打電話、網路訂位不受理；第一次點餐直接點到位少等' }),
      seed('nagoya-kissa-morning', '喫茶 Morning', '名古屋', '知名餐廳', 35.1703, 136.8739, 60, '一整天都供應名古屋式早餐的喫茶店，小倉吐司是招牌。', ['早餐', '咖啡'], 200, '日本', { openHours: '08:00–15:30（週二公休）', checkedAt: '2026-12-25', localName: '喫茶モーニング', localAddress: '愛知県名古屋市中村区則武2-32-4', nearestStation: '太閤通站（地鐵櫻通線）' }),
      seed('nagoya-piyorin', '小雞布丁 Piyorin', '名古屋', '景點', 35.1702, 136.883, 30, '名古屋站限定的小雞造型布丁蛋糕，一天四次開賣、賣完就沒。', ['甜點', '伴手禮'], 200, '日本', { openHours: '09:00–20:00（無休，布丁 09:00／12:00／15:00／18:00 開賣）', checkedAt: '2026-12-25', localName: 'ぴよりんshop', nearestStation: '名古屋站', tips: '開賣前就有人排，想買抓開賣時間去' }),
      seed('nagoya-glitch-coffee', 'GLITCH COFFEE 名古屋', '名古屋', '景點', 35.1744, 136.8844, 45, '單品手沖專門，選豆子做手沖或拿鐵，咖啡迷會喜歡。', ['咖啡'], 300, '日本', { openHours: '平日 08:00–19:00，週末 09:00–19:00', checkedAt: '2026-12-25', localName: 'GLITCH COFFEE & ROASTERS NAGOYA', localAddress: '愛知県名古屋市中村区名駅2-42-2', nearestStation: '名古屋站' }),
      seed('nagoya-starbucks-gatetower', '星巴克 JR 門塔 15F', '名古屋', '景點', 35.171, 136.883, 45, '日本位置最高的星巴克，15 樓露台看名古屋站夜景。', ['咖啡', '夜景'], 200, '日本', { openHours: '07:00–22:00（不定休）', checkedAt: '2026-12-25', localName: 'スターバックスコーヒー 名古屋JRゲートタワー店', nearestStation: '名古屋站', bestTime: 'evening' }),
      seed('nagoya-tsubamepan-mozo', '燕子吐司 MOZO 店', '名古屋', '知名餐廳', 35.2252, 136.8845, 60, '吐司名店在 MOZO 的分店不用排，歐姆蛋三明治份量大。', ['早餐', '三明治', '購物'], 300, '日本', { openHours: '10:00–21:00（無休，早餐至 11:00）', checkedAt: '2026-12-25', localName: 'つばめパン＆Milk mozoワンダーシティ店', localAddress: '愛知県名古屋市西区二方町40 mozoワンダーシティ1F', nearestStation: '上小田井站（地鐵鶴舞線／名鐵犬山線）', tips: '一份三明治一個人吃不完，兩人分剛好' }),
      seed('nagoya-chidori-mozo', '鯛魚飯和食 Chidori MOZO 店', '名古屋', '知名餐廳', 35.2255, 136.8848, 60, 'MOZO 裡的鯛魚飯與山藥泥定食，逛街順路吃正餐。', ['和食', '午餐', '晚餐', '購物'], 400, '日本', { openHours: '11:00–22:00', checkedAt: '2026-12-25', localName: '鯛めしと和食 ちどり', localAddress: '愛知県名古屋市西区二方町40 mozoワンダーシティ1F', nearestStation: '上小田井站（地鐵鶴舞線／名鐵犬山線）' }),
      seed('nagoya-inuyama-castle', '犬山城', '犬山', '文化古蹟', 35.3884, 136.9393, 90, '國寶現存天守，名古屋搭名鐵約半小時，登閣看木曾川。', ['必去', '城堡', '近郊'], 200, '日本', { openHours: '09:00–17:00（最後入場 16:30，12/29–31 休城）', checkedAt: '2026-12-25', localName: '国宝犬山城', localAddress: '愛知県犬山市犬山北古券65-2', nearestStation: '犬山站（名鐵犬山線）步行約 15 分', tips: '大人 ¥1,000；名鐵名古屋站搭快速特急約 26 分 ¥630，一般車不用加價' }),
      seed('nagoya-inuyama-jokamachi', '犬山城下町', '犬山', '美食商圈', 35.383, 136.94, 90, '城下老街吃歩き，飛驒牛握壽司、五平餅邊走邊吃。', ['老街', '美食', '近郊'], 400, '日本', { openHours: '各店多 10:00–17:00', checkedAt: '2026-12-25', localName: '犬山城下町', nearestStation: '犬山站（名鐵犬山線）', tips: '店家傍晚就收，先逛老街再上城或反過來都抓 17 點前' }),
      seed('nagoya-soba-matsui', '蕎麥正 Matsui 犬山店', '犬山', '知名餐廳', 35.3845, 136.9385, 60, '城下町的手打蕎麥，綜合天婦羅必點，賣完就收。', ['蕎麥麵', '午餐', '近郊'], 300, '日本', { openHours: '11:00–15:00（週五公休，賣完提早收）', checkedAt: '2026-12-25', localName: '蕎麦正まつい 犬山店', localAddress: '愛知県犬山市大字犬山字北古券甲98-2', nearestStation: '犬山站（名鐵犬山線）', tips: '只賣午餐，天婦羅一人一盤不要分' }),
      // 2026-12-25 名古屋 5 天範本補池（來源 @_orangeqq）：吉卜力＋麵包超人串連的排法，
      // 缺站逐家查證官方。甜點歸景點、正餐知名餐廳。
      seed('nagoya-harbs-sakae', 'HARBS 榮本店', '名古屋', '景點', 35.1696, 136.9087, 60, '水果千層發源的本店，逛榮順路吃下午茶，蛋糕份量大。', ['甜點', '咖啡', '必吃'], 400, '日本', { openHours: '11:00–20:00（內用最後點餐 19:30）', checkedAt: '2026-12-25', localName: 'HARBS 栄本店', localAddress: '愛知県名古屋市中区錦3-6-17 セントラルパークビル2F', nearestStation: '榮站（地鐵東山線／名城線）', tips: '不接受訂位，尖峰要排隊；內用每人低消一杯飲料' }),
      seed('nagoya-yabaton', '矢場とん 矢場町本店', '名古屋', '知名餐廳', 35.16165, 136.90625, 75, '味噌豬排本店，大豬招牌很好認，醬汁現場淋。', ['味噌豬排', '午餐', '晚餐', '必吃'], 500, '日本', { openHours: '11:00–21:00（無休）', checkedAt: '2026-12-25', localName: '矢場とん 矢場町本店', localAddress: '愛知県名古屋市中区大須3-6-18', nearestStation: '矢場町站（地鐵名城線）', tips: '官網可看即時等候時間，尖峰先看再去' }),
      seed('nagoya-ghibli-park', '吉卜力公園', '名古屋', '景點', 35.1756, 137.0893, 360, '愛・地球博紀念公園裡的五區，散步找電影場景，排一整天。', ['主題樂園', '親子', '近郊', '必去'], 1500, '日本', { openHours: '平日 10:00–17:00，週末假日 09:00–17:00（週二休園，假日順延）', checkedAt: '2026-12-25', localName: 'ジブリパーク', localAddress: '愛知県長久手市茨ケ廻間1533-1', nearestStation: '愛・地球博記念公園站（Linimo）', tips: '全預約制、指定日期票、現場不賣票：大倉庫等部分區域有指定入場時段，照票面時間全員一起入場；入園月前兩個月 10 日日本時間 14:00 開賣，海外走官方連結的 Lawson Ticket 或 Klook，入園帶護照；名古屋站出發抓約 1 小時（東山線到藤丘換 Linimo），榮出發約 45 分' }),
      seed('nagoya-anpanman', '名古屋麵包超人兒童博物館', '名古屋', '文化體驗', 35.033, 136.733, 240, '其實在三重長島溫泉區，帶小小孩排半天，表演和麵包工廠是重點。', ['親子', '博物館', '近郊'], 500, '日本', { openHours: '10:00–17:00（最後入場 16:00，維護休館日看官網日曆）', checkedAt: '2026-12-25', localName: '名古屋アンパンマンこどもミュージアム&パーク', localAddress: '三重県桑名市長島町浦安108-4', nearestStation: '長島溫泉巴士站（三重交通巴士）', tips: '1 歲以上 ¥2,200–2,400，先買日期指定網路票、不能改期、不能再入場；名古屋站前名鐵巴士中心高速巴士約 50 分到長島溫泉' }),
      seed('nagoya-anpanman-peko', '麵包超人＆Peko 廚房', '名古屋', '知名餐廳', 35.0307, 136.7308, 60, '麵包超人博物館裡的家庭餐廳，兒童餐和紀念盤是賣點，玩到一半就近吃。', ['午餐', '親子'], 400, '日本', { openHours: '10:00–17:00（配合博物館營業）', checkedAt: '2026-12-25', localName: 'アンパンマン＆ペコズキッチン', localAddress: '三重県桑名市長島町浦安108-4', nearestStation: '長島溫泉巴士站（三重交通巴士）', tips: '博物館不能再入場，午餐在館內吃不要跑出去' }),
      seed('nagoya-parco', '名古屋 PARCO', '名古屋', '美食商圈', 35.1637, 136.9074, 90, '榮的角色商店和服飾集中地，矢場町站直結，雨天也好逛。', ['購物', '角色商店', '雨天室內'], 500, '日本', { openHours: '10:00–21:00（餐廳至 22:30）', checkedAt: '2026-12-25', localName: '名古屋パルコ', localAddress: '愛知県名古屋市中区栄3-29-1', nearestStation: '矢場町站（地鐵名城線）' }),
      seed('nagoya-hanaoka', '鰻魚飯花岡', '名古屋', '知名餐廳', 35.16704, 136.90527, 75, '榮巷子裡的鰻魚三吃，多了梅子茶泡飯的第四膳吃法。', ['鰻魚飯', '午餐', '晚餐'], 900, '日本', { openHours: '11:00–16:00／18:00–22:00（最後點餐前 1 小時）', checkedAt: '2026-12-25', localName: 'ひつまぶし花岡', localAddress: '愛知県名古屋市中区栄3-8-115 サンリツノースビル2F', nearestStation: '榮站（地鐵東山線／名城線）', tips: '只收現金，份量分四種，女生 3/4 尾就夠' }),
      seed('nagoya-miyakishimen', '宮棊子麵 神宮店', '名古屋', '知名餐廳', 35.1246, 136.90845, 60, '熱田神宮境內的扁烏龍麵，參拜完在森林裡吃一碗再走。', ['棊子麵', '午餐'], 250, '日本', { openHours: '09:00–16:30（最後點餐 16:30）', checkedAt: '2026-12-25', localName: '宮きしめん 神宮店', localAddress: '愛知県名古屋市熱田区神宮1-1-1 熱田神宮境内', nearestStation: '神宮前站（名鐵名古屋本線）', tips: '只賣到下午，午餐排這裡不要拖到傍晚' }),
      seed('nagoya-yamachan', '世界山將 本店', '名古屋', '知名餐廳', 35.1665, 136.9115, 75, '胡椒手羽先本店，榮的晚上配啤酒，名古屋味一次吃齊。', ['手羽先', '晚餐', '居酒屋', '必吃'], 600, '日本', { openHours: '平日 16:00–23:15，週六 15:00–翌00:15，週日假日 15:00–23:15', checkedAt: '2026-12-25', localName: '世界の山ちゃん 本店', localAddress: '愛知県名古屋市中区栄4-9-6', nearestStation: '榮站（地鐵東山線／名城線）', tips: '只賣晚餐，尖峰要等' }),
      seed('nagoya-tokoname', '常滑燒散步道', '名古屋', '景點', 34.883, 136.834, 90, '機場旁的陶器小鎮，土管坂和巨大招財貓，搭機前順路走一圈。', ['近郊', '老街', '散步'], 200, '日本', { openHours: '散策自由（設施各有公休，多週三休）', checkedAt: '2026-12-25', localName: 'やきもの散歩道', localAddress: '愛知県常滑市栄町3-8（陶磁器会館）', nearestStation: '常滑站（名鐵常滑線）', tips: '常滑站到中部機場名鐵約 5 分，回程日排這裡不繞路；A 路線約 1.6 公里走 1 小時' }),
      // 2026-12-26 名古屋近郊補池（Threads 名古屋 6 天行程帖線索，逐站官方查證）：
      // 名古屋港水族館是市區半天；鳥羽＋伊勢、白川鄉是專程一日遊（dayTripAreas 圈定，
      // 整天獨佔、不混市區、不排抵達回程日），不要當市區短程硬塞。
      seed('nagoya-port-aquarium', '名古屋港水族館', '名古屋', '景點', 35.0908, 136.8783, 180, '港邊大型水族館，虎鯨和海豚是招牌，帶小孩排半天、雨天也好排。', ['水族館', '親子', '雨天室內'], 410, '日本', { openHours: '09:30–17:30（冬季至 17:00，最後入館閉館前 1 小時；週一休館，假日順延）', checkedAt: '2026-12-26', localName: '名古屋港水族館', localAddress: '愛知県名古屋市港区港町1-3', nearestStation: '名古屋港站（地鐵名港線）3 號出口步行約 5 分', tips: '大人 ¥2,030；黃金週、7–9 月、年末年始、春假期間週一也開，冬季有維護休館，出發前看官網營業日曆' }),
      seed('nagoya-toba-aquarium', '鳥羽水族館', '鳥羽', '景點', 34.4819, 136.8437, 180, '飼育種類日本最多級的水族館，海獺和儒艮是招牌，名古屋專程來回排一整天。', ['水族館', '親子', '雨天室內', '近郊', '必去'], 560, '日本', { openHours: '09:30–17:00（最後入館 16:00；黃金週與夏季 09:00–17:30；年中無休）', checkedAt: '2026-12-26', localName: '鳥羽水族館', localAddress: '三重県鳥羽市鳥羽3-3-6', nearestStation: '鳥羽站（JR・近鐵）步行約 10 分', tips: '大人 ¥2,800；近鐵名古屋站搭特急到鳥羽約 1 小時 40 分；跟伊勢內宮同日很趕，鳥羽站往五十鈴川站再換巴士進內宮，班次先查好、午餐改托福橫丁吃' }),
      seed('nagoya-ise-naiku', '伊勢神宮內宮', '伊勢', '文化古蹟', 34.455, 136.725, 90, '天照大御神的正宮，宇治橋、五十鈴川到正宮的參道走一圈約 1 小時。', ['神社', '必去', '近郊'], 0, '日本', { openHours: '05:00–18:00（10–12 月至 17:00，5–8 月至 19:00；正月時間另有調整）', checkedAt: '2026-12-26', localName: '皇大神宮（内宮）', localAddress: '三重県伊勢市宇治館町1', nearestStation: '五十鈴川站（近鐵）轉三重交通巴士約 6 分到內宮前', tips: '參拜免費；名古屋近鐵特急到五十鈴川約 1 小時 30 分再換巴士；外宮在伊勢市站旁、兩宮相距約 4–5 公里，同日全走要抓整天' }),
      seed('nagoya-okage-yokocho', '托福橫丁（おかげ横丁）', '伊勢', '美食商圈', 34.4628, 136.7248, 90, '內宮門前的江戶風老街，赤福、伊勢烏龍麵、松阪牛邊走邊吃，午餐排這裡。', ['老街', '美食', '午餐', '近郊'], 500, '日本', { openHours: '09:30–17:00（3–7 月、10 月至 17:30，8–9 月至 18:00；年中無休）', checkedAt: '2026-12-26', localName: 'おかげ横丁', localAddress: '三重県伊勢市宇治中之切町52', nearestStation: '內宮前巴士站（三重交通）步行約 5 分', tips: '店家傍晚 17:00 前後就收、餐廳最後點餐更早，不要排晚餐；11:00–14:30 最擠' }),
      seed('nagoya-shirakawa-go', '白川鄉合掌村（荻町）', '白川鄉', '自然景觀', 36.2572, 136.9063, 180, '世界遺產合掌造聚落，村內走一圈約 2–3 小時，展望台看全村最經典。', ['世界遺產', '近郊', '必去', '雪景'], 300, '日本', { openHours: '08:00–17:00（非住宿旅客見學時間；展望台接駁巴士 09:00–15:40）', checkedAt: '2026-12-26', localName: '白川郷 荻町合掌造り集落', localAddress: '岐阜県大野郡白川村荻町', nearestStation: '白川鄉巴士總站（名鐵巴士中心直達高速巴士）', tips: '名鐵巴士中心直達高速巴士約 2 小時 40 分、全席預約制（乘車前 1 個月開賣），成人單程 ¥3,600–4,700 依日期；冬季積雪厚、路面結冰要防滑鞋，回程假日常塞車，晚餐訂位不要太早；合掌造見學設施各 ¥300–400' })
    ]
  },
  {
    // 2026-12-25 建池：橫濱原本只有東京池一個泛用站（tokyo-yokohama），
    // 比照名古屋新建組，逐家查證官方營業／公休。咖啡甜點歸景點、正餐知名餐廳。
    // 地標塔 Sky Garden 2025-12-31 起大規模修繕停業至 2028 年後，不入池。
    slug: 'yokohama', label: '橫濱',
    aliases: ['橫濱', 'yokohama'],
    // 東京行程勾「橫濱港未來」必去時整組併入東京池，取代那個 240 分的概括站
    satelliteOf: { cityId: 'tokyo', anchorPlaceIds: ['tokyo-yokohama'] },
    places: [
      seed('yokohama-akarenga', '橫濱紅磚倉庫', '橫濱', '美食商圈', 35.4526, 139.6428, 90, '港邊紅磚倉庫改的商場，雜貨甜點餐廳集中，晚上點燈好看。', ['必去', '購物', '夜景'], 500, '日本', { openHours: '1 號館 10:00–19:00，2 號館 11:00–20:00（法定點檢日休）', checkedAt: '2026-12-25', localName: '横浜赤レンガ倉庫', localAddress: '神奈川県横浜市中区新港1-1', nearestStation: '馬車道站（港未來線）', tips: '聖誕市集期間人很多，傍晚先到' }),
      seed('yokohama-air-cabin', 'YOKOHAMA AIR CABIN 纜車', '橫濱', '景點', 35.4535, 139.6345, 30, '櫻木町到運河公園的都市纜車，單程約 5 分，夜景最美。', ['纜車', '夜景'], 200, '日本', { openHours: '10:00–21:00（週末與特定日延至 22:00，運休日看官網）', checkedAt: '2026-12-25', localName: 'YOKOHAMA AIR CABIN', nearestStation: '櫻木町站（JR 根岸線）', bestTime: 'evening', tips: '單程大人 ¥1,000、來回 ¥1,800；和摩天輪有套票' }),
      seed('yokohama-cosmo-clock', 'Cosmo Clock 21 摩天輪', '橫濱', '景點', 35.4553, 139.6367, 45, '港未來地標大摩天輪，一圈約 15 分，入夜整座發光。', ['摩天輪', '夜景', '親子'], 200, '日本', { openHours: '11:00–20:00（週末至 21:00、旺季至 22:00，週四多休園）', checkedAt: '2026-12-25', localName: 'コスモクロック21', localAddress: '神奈川県横浜市中区新港2-8-1', nearestStation: '港未來站（港未來線）', bestTime: 'evening', tips: '入園免費、摩天輪 ¥1,000，票券只收現金' }),
      seed('yokohama-cup-noodles', '合味道紀念館 橫濱', '橫濱', '文化體驗', 35.4558, 139.6395, 105, '自己配料做一杯專屬泡麵，港未來雨天好排。', ['博物館', '親子', '雨天室內'], 200, '日本', { openHours: '10:00–18:00（最後入館 17:00，週二休館）', checkedAt: '2026-12-25', localName: 'カップヌードルミュージアム 横浜', localAddress: '神奈川県横浜市中区新港2-3-4', nearestStation: '港未來站（港未來線）', tips: '入館大人 ¥500，做泡麵另加 ¥500，熱門時段先買附體驗券的票' }),
      seed('yokohama-anpanman', '橫濱麵包超人博物館', '橫濱', '文化體驗', 35.4655, 139.6225, 150, '帶小小孩的聖地，1 樓商店餐廳免費進、樓上要預約票。', ['親子', '博物館', '雨天室內'], 500, '日本', { openHours: '博物館 10:00–17:00（最後入館 16:00），1 樓商店餐廳至 18:00', checkedAt: '2026-12-25', localName: '横浜アンパンマンこどもミュージアム', localAddress: '神奈川県横浜市西区みなとみらい6-2-9', nearestStation: '新高島站（港未來線）', tips: '2・3 樓要先買指定日期時間的網路票，1 歲以上 ¥2,200 起' }),
      seed('yokohama-museum-art', '橫濱美術館', '橫濱', '文化古蹟', 35.4572, 139.6308, 90, '港未來的美術館，免費開放區也能坐著休息看作品。', ['美術館', '雨天室內'], 100, '日本', { openHours: '10:00–18:00（最後入館 17:30，週四休館）', checkedAt: '2026-12-25', localName: '横浜美術館', localAddress: '神奈川県横浜市西区みなとみらい3-4-1', nearestStation: '港未來站（港未來線）', tips: '典藏展大人 ¥500，特展另計' }),
      seed('yokohama-yamashita-park', '山下公園', '橫濱', '海景散步', 35.4458, 139.6512, 60, '面海的公園步道，看冰川丸和港灣，傍晚散步最舒服。', ['海景', '散步', '夜景'], 0, '日本', { openHours: '全天開放', checkedAt: '2026-12-25', localName: '山下公園', nearestStation: '元町・中華街站（港未來線）', bestTime: 'evening' }),
      seed('yokohama-hikawa-maru', '冰川丸', '橫濱', '文化古蹟', 35.4445, 139.6505, 60, '山下公園旁的退役郵輪，上船看客艙和甲板港景。', ['歷史', '海景'], 60, '日本', { openHours: '10:00–17:00（最後入館 16:30，週一休館）', checkedAt: '2026-12-25', localName: '日本郵船氷川丸', localAddress: '神奈川県横浜市中区山下町山下公園地先', nearestStation: '元町・中華街站（港未來線）', tips: '大人 ¥300，只收現金' }),
      seed('yokohama-chinatown', '橫濱中華街', '橫濱', '美食商圈', 35.443, 139.6455, 120, '日本最大中華街，肉包小籠包邊走邊吃，正餐具名店也多。', ['美食', '商店街', '必去'], 600, '日本', { openHours: '各店不同（多 11:00–21:00）', checkedAt: '2026-12-25', localName: '横浜中華街', nearestStation: '元町・中華街站（港未來線）', tips: '週末中午人擠人，11 點前或下午來比較好逛' }),
      seed('yokohama-motomachi', '元町商店街', '橫濱', '美食商圈', 35.4375, 139.65, 75, '洋風商店街，麵包甜點老店集中，中華街逛完順路。', ['商店街', '購物', '甜點'], 400, '日本', { openHours: '各店不同（多 11:00–19:00）', checkedAt: '2026-12-25', localName: '元町商店街', nearestStation: '元町・中華街站（港未來線）' }),
      seed('yokohama-harbor-view', '港之見丘公園', '橫濱', '海景散步', 35.4345, 139.6545, 60, '山手高台看橫濱港和海灣大橋，玫瑰季特別美。', ['展望台', '海景', '散步'], 0, '日本', { openHours: '全天開放', checkedAt: '2026-12-25', localName: '港の見える丘公園', nearestStation: '元町・中華街站（港未來線）', tips: '從元町爬坡上來約 10 分，穿好走的鞋' }),
      seed('yokohama-sankeien', '三溪園', '橫濱', '自然景觀', 35.417, 139.6588, 120, '大片日式庭園和古建築，櫻花紅葉季都值得專程來。', ['庭園', '歷史', '散步'], 180, '日本', { openHours: '09:00–17:00（最後入園 16:30，12/26–31 休園）', checkedAt: '2026-12-25', localName: '三溪園', localAddress: '神奈川県横浜市中区本牧三之谷58-1', nearestStation: '根岸站（JR 根岸線）轉巴士', tips: '大人 ¥900；離市區較遠，排上午半天' }),
      seed('yokohama-noge', '野毛小路', '橫濱', '美食商圈', 35.445, 139.627, 90, '櫻木町旁的居酒屋街，晚上小店一間接一間續攤。', ['居酒屋', '夜間', '美食'], 600, '日本', { openHours: '各店不同（多 16:00–23:00）', checkedAt: '2026-12-25', localName: '野毛小路', nearestStation: '櫻木町站（JR 根岸線）', bestTime: 'evening', tips: '熱門店週末要排，傍晚先到' }),
      seed('yokohama-osanbashi', '大棧橋國際客船碼頭', '橫濱', '海景散步', 35.4515, 139.6475, 60, '波浪屋頂的碼頭平台，360 度看港未來和海灣大橋。', ['展望台', '海景', '夜景'], 0, '日本', { openHours: '屋頂全天開放', checkedAt: '2026-12-25', localName: '横浜港大さん橋国際客船ターミナル', nearestStation: '日本大通站（港未來線）', bestTime: 'evening' }),
      seed('yokohama-zounohana', '象之鼻公園', '橫濱', '海景散步', 35.4495, 139.6465, 45, '紅磚倉庫和大棧橋之間的海濱小公園，順路休息看海。', ['海景', '散步'], 0, '日本', { openHours: '全天開放', checkedAt: '2026-12-25', localName: '象の鼻パーク', nearestStation: '日本大通站（港未來線）' }),
      seed('yokohama-manchinro', '萬珍樓本店（中華街）', '橫濱', '知名餐廳', 35.4433, 139.6443, 90, '中華街廣東料理老店，點心和燒味都穩，適合坐下來好好吃。', ['中式', '午餐', '晚餐'], 800, '日本', { openHours: '平日 11:00–15:00／17:00–22:00，週末 11:00–22:00（週一公休）', checkedAt: '2026-12-25', localName: '萬珍樓本店', localAddress: '神奈川県横浜市中区山下町153', nearestStation: '元町・中華街站（港未來線）', tips: '週末尖峰先訂位' }),
      seed('yokohama-shatenki', '謝甜記本店（中華粥）', '橫濱', '知名餐廳', 35.4428, 139.6458, 60, '中華街粥專門店，干貝牡蠣熬的粥配梅醬炸雞。', ['中式', '午餐', '晚餐'], 400, '日本', { openHours: '平日 10:00–15:00／17:00–21:00，週末 09:00 起（週二公休）', checkedAt: '2026-12-25', localName: '謝甜記本店', localAddress: '神奈川県横浜市中区山下町165', nearestStation: '元町・中華街站（港未來線）', tips: '不能訂位，尖峰排隊' }),
      seed('yokohama-shatenki2', '謝甜記貮号店（早餐粥）', '橫濱', '知名餐廳', 35.4418, 139.6448, 60, '早上 8 點半就開的中華粥，早餐吃一碗熱粥剛好。', ['中式', '早餐', '午餐', '晚餐'], 400, '日本', { openHours: '08:30–15:00／17:00–20:30（週五六晚至 21:30，週三公休）', checkedAt: '2026-12-25', localName: '謝甜記貮号店', localAddress: '神奈川県横浜市中区山下町189-9', nearestStation: '元町・中華街站（港未來線）' }),
      seed('yokohama-sanyo', '野毛三陽', '橫濱', '知名餐廳', 35.4458, 139.6275, 75, '野毛町中華，蒜味煎餃是招牌，配啤酒續攤剛好。', ['餃子', '午餐', '晚餐', '居酒屋'], 400, '日本', { openHours: '週一至週六 11:00–23:30，週日 11:00–22:00（不定休）', checkedAt: '2026-12-25', localName: '三陽', localAddress: '神奈川県横浜市中区野毛町1-38', nearestStation: '櫻木町站（JR 根岸線）', tips: '蒜味很重，隔天有重要行程先想清楚' }),
      seed('yokohama-suehiro', '野毛末廣（燒鳥）', '橫濱', '知名餐廳', 35.444, 139.626, 75, '野毛燒鳥名店，傍晚開門就排，串燒配雞湯收尾。', ['串燒', '晚餐', '居酒屋'], 600, '日本', { openHours: '週一至週五 16:00–21:30，週六 16:00 起（週日與假日公休）', checkedAt: '2026-12-25', localName: '野毛末広', localAddress: '神奈川県横浜市中区野毛町2-76', nearestStation: '櫻木町站（JR 根岸線）', tips: '週六不能訂位，開門前到' }),
      seed('yokohama-yoshimuraya', '吉村家（家系拉麵總本山）', '橫濱', '知名餐廳', 35.464, 139.616, 60, '家系拉麵的原點，橫濱站西口走路能到，常排隊。', ['拉麵', '午餐', '晚餐'], 300, '日本', { openHours: '11:00–20:00（週一公休，假日順延）', checkedAt: '2026-12-25', localName: '家系総本山 吉村家', localAddress: '神奈川県横浜市西区岡野1-6-4', nearestStation: '平沼橋站（相鐵線）', tips: '先買食券再排隊，口味濃度油量可選' }),
      seed('yokohama-jyubankan', '馬車道十番館喫茶室', '橫濱', '景點', 35.4468, 139.6348, 60, '明治風洋館喫茶，厚蛋三明治和維也納咖啡，平日有早餐套餐。', ['咖啡', '甜點', '早餐'], 400, '日本', { openHours: '喫茶 10:00–21:00（無休，年末年始休）', checkedAt: '2026-12-25', localName: '馬車道十番館', localAddress: '神奈川県横浜市中区常盤町5-67', nearestStation: '馬車道站（港未來線）', tips: '早餐套餐只有平日 10:00–12:00，下午常排隊' }),
      seed('yokohama-mutekiro-cafe', '霧笛樓 Cafe Next-door（元町）', '橫濱', '景點', 35.4378, 139.6488, 60, '元町法式甜點老店的咖啡館，橫濱煉瓦巧克力蛋糕是招牌。', ['咖啡', '甜點'], 400, '日本', { openHours: '11:00–18:30（週一、週四不定休）', checkedAt: '2026-12-25', localName: '霧笛楼 Cafe Next-door', localAddress: '神奈川県横浜市中区元町2-96', nearestStation: '元町・中華街站（港未來線）', tips: '公休不固定，去之前看官網月曆' }),
      seed('yokohama-katsuretsuan', '勝烈庵 馬車道總本店（炸豬排）', '橫濱', '知名餐廳', 35.447168, 139.634962, 60, '1927 年創業的炸豬排老店，蔬菜水果熬的特製醬汁配勝烈定食。', ['炸豬排', '午餐', '晚餐', '老店'], 500, '日本', { openHours: '11:00–21:30（L.O. 21:00，無定休，1/1–1/3 休）', checkedAt: '2026-12-27', localName: '勝烈庵 馬車道総本店', localAddress: '神奈川県横浜市中区常盤町5-58-2', nearestStation: '馬車道站（港未來線）', tips: '馬車道站步行約 3 分；每月第 3 個週二有優惠日、人會多' }),
      seed('yokohama-kiyoken-chuka', '崎陽軒 中華食堂（燒賣）', '橫濱', '知名餐廳', 35.465, 139.6225, 60, '崎陽軒餐廳的原點，橫濱站東口地下街，燒賣定食和中華料理平價吃。', ['中式', '燒賣', '午餐', '晚餐'], 350, '日本', { openHours: '11:00–23:00（L.O. 22:00，休店日依 Porta 地下街）', checkedAt: '2026-12-27', localName: '崎陽軒 中華食堂', localAddress: '神奈川県横浜市西区高島2-16-B1 横浜駅東口地下街ポルタ', nearestStation: '橫濱站（JR）', tips: '2026 年 7 月整修重開；不能訂位，趕車前吃一餐剛好' }),
      seed('yokohama-doll-museum', '橫濱人形之家', '橫濱', '文化體驗', 35.4443, 139.6498, 60, '山下公園旁的人偶博物館，世界各國人偶和日本傳統人偶收藏。', ['博物館', '親子', '雨天室內'], 85, '日本', { openHours: '09:30–17:00（最後入館 16:30，週一休館）', checkedAt: '2026-12-27', localName: '横浜人形の家', localAddress: '神奈川県横浜市中区山下町18', nearestStation: '元町・中華街站（港未來線）', tips: '大人 ¥400、企劃展另計；2027 年 2–3 月空調工事休館，出發前查官網' })
    ]
  },
  {
    // 2026-12-25 建池：春日部是蠟筆小新舞台，東京近郊半天到一天。
    // 查證：東武／春日部市（站裝飾與發車旋律）、三井 LaLa Garden 官方（シネマスタジオ 10-20）、
    // 春日部市観光協会（ぷらっとかすかべ 09:00-16:30 週一休、桐製品限定販售）。
    slug: 'kasukabe', label: '春日部',
    aliases: ['春日部', 'kasukabe'],
    places: [
      seed('kasukabe-station', '春日部站（小新裝飾與發車旋律）', '春日部', '景點', 35.9799, 139.7517, 30, '站名牌、待合室都是蠟筆小新，發車旋律是「オラはにんきもの」，下車先拍照聽一班。', ['蠟筆小新', '拍照', '近郊'], 0, '日本', { openHours: '車站營運時間內（發車旋律隨列車）', checkedAt: '2026-12-25', localName: '春日部駅', localAddress: '埼玉県春日部市粕壁1丁目', nearestStation: '春日部站（東武伊勢崎線／野田線）', tips: '高架化工程中，站內動線可能變，照現場指示走' }),
      seed('kasukabe-cinema-studio', '蠟筆小新電影主題遊戲中心（LaLa Garden 3F）', '春日部', '文化體驗', 35.977231, 139.755679, 120, 'LaLa Garden 春日部 3 樓，歷代電影海報、野原家拍照點和親子遊戲，周邊也齊全。', ['蠟筆小新', '親子', '雨天室內', '近郊'], 400, '日本', { openHours: '10:00–20:00（不定休，依 LaLa Garden 休館日）', checkedAt: '2026-12-25', localName: 'ゲーセン クレヨンしんちゃん 嵐を呼ぶ ブリブリシネマスタジオ', localAddress: '埼玉県春日部市南1-1-1 ララガーデン春日部3F', nearestStation: '春日部站（東武伊勢崎線）步行約 4 分', tips: '入場免費、遊戲另計；16 歲未滿 18 點後要家長陪同' }),
      seed('kasukabe-plat', '春日部情報發信館 ぷらっとかすかべ', '春日部', '景點', 35.9813, 139.7537, 40, '站東口步行 3 分的觀光案內，小新原畫複製展示，限定販售小新桐木製品和在地特產。', ['蠟筆小新', '伴手禮', '近郊'], 200, '日本', { openHours: '09:00–16:30（週一休館，假日順延；12/29–1/3 休）', checkedAt: '2026-12-25', localName: '春日部情報発信館 ぷらっとかすかべ', localAddress: '埼玉県春日部市粕壁1-3-4', nearestStation: '春日部站東口步行約 3 分', tips: '伴手禮在這裡買：小新桐製品只有這裡限定，桐箱、押絵羽子板是春日部傳統工藝' }),
      seed('kasukabe-tsutaya', '津多家（春日部名物藤烏龍麵）', '春日部', '知名餐廳', 35.9745, 139.7635, 60, '三代蕎麥烏龍麵店，市花紫藤色的藤烏龍麵是春日部名物，配天婦羅剛好。', ['烏龍麵', '午餐', '晚餐', '近郊'], 250, '日本', { openHours: '11:00–15:00／17:00–20:00（週三公休）', checkedAt: '2026-12-25', localName: '蕎麦・饂飩 つたや', localAddress: '埼玉県春日部市粕壁東4-3-10', nearestStation: '春日部站（東武伊勢崎線）步行約 15 分', tips: '週三公休；離站步行約 15 分，排午餐順路' })
    ]
  },
  {
    // 2026-12-26 建池：銀山溫泉冬季交通（尾花澤市管制事務局／銀山溫泉組合
    // 2026–2027 冬季交通案內、花笠巴士時刻表查證）。90 分鐘是自駕在大正浪漫館
    // 換接駁巴士的回程優先搭乘，不是停留上限；大石田站花笠路線巴士不適用，
    // 但組合案內曾寫無預約可能被要求換乘，出發前要再看官網。
    slug: 'ginzan', label: '銀山溫泉',
    aliases: ['銀山溫泉', '銀山温泉', 'ginzan', '大石田', 'oishida', '尾花澤', '尾花沢'],
    places: [
      seed('ginzan-onsen-street', '銀山溫泉街（大正浪漫木造旅館）', '銀山溫泉', '景點', 38.5703, 140.5308, 120, '銀山川兩岸木造旅館配煤氣燈，冬天雪景最夢幻，傍晚點燈後是主場。', ['溫泉', '雪景', '夜景', '必去'], 300, '日本', { openHours: '溫泉街全天可散步（各旅館、店家時間不同）', checkedAt: '2026-12-26', localName: '銀山温泉', localAddress: '山形県尾花沢市銀山新畑', nearestStation: '大石田站（JR 山形新幹線／奧羽本線）轉花笠巴士', bestTime: 'evening', tips: '冬季管制 2026/12/19–2027/3/7（預定，可能延長）：自駕日歸停大正浪漫館換接駁巴士（往返預約 ¥700–1,200、前一天 17:00 截止，回程優先搭去程 90 分鐘後那班，超過就排候補、不是停留上限）；搭 JR 到大石田站轉花笠路線巴士直達、單程 ¥1,000 只收現金不能刷 IC、免預約先到先上，不適用 90 分鐘規則，但溫泉組合案內曾寫無預約可能在大正浪漫館換乘，出發前再看官網；回程末班 18:21（12/31–1/3 停駛）很擠不加開，冬季快速 18:10 也先排隊，別把夜景押在末班' }),
      seed('ginzan-taisho-romankan', '大正浪漫館（冬季接駁轉乘點）', '銀山溫泉', '景點', 38.5667, 140.5125, 30, '冬季自駕日歸的停車轉乘點，停好車在這裡換接駁巴士進溫泉街。', ['溫泉', '冬季管制', '接駁'], 200, '日本', { openHours: '冬季接駁去程 09:00–18:00（每 20 分一班）、回程末班銀山莊前 19:30', checkedAt: '2026-12-26', localName: '大正ろまん館', localAddress: '山形県尾花沢市上柳渡戸364', nearestStation: '大石田站（JR）轉車或自駕', tips: '只有自駕、租車、部分計程車和包車日歸要在這裡換車；花笠路線巴士和住宿旅客不用；下車點銀山莊前還要走約 10 分鐘雪路進溫泉街，不要從這裡走路進去' })
    ]
  },
  {
    slug: 'auckland', label: '奧克蘭',
    aliases: ['奧克蘭', 'auckland'],
    places: [
      seed('nz-sky-tower', '奧克蘭天空塔', '奧克蘭', '景點', -36.8484, 174.7622, 90, '奧克蘭市中心地標，可俯瞰海港與市區。', ['展望台', '必去'], 900, '紐西蘭'),
      seed('nz-mt-eden', '伊甸山 Mt Eden', '奧克蘭', '景點', -36.877, 174.7645, 75, '火山口與市區全景，適合清晨或傍晚。免費入場。', ['自然', '展望台'], 0, '紐西蘭'),
      seed('nz-auckland-museum', '奧克蘭博物館', '奧克蘭', '文化古蹟', -36.8604, 174.7778, 120, '毛利與太平洋文化展品豐富，雨天也適合。', ['博物館', '文化'], 600, '紐西蘭')
    ]
  },
  {
    slug: 'rotorua', label: '羅托魯瓦',
    aliases: ['羅托魯瓦', 'rotorua'],
    places: [
      seed('nz-te-puia', '蒂普亞 Te Puia', '羅托魯瓦', '文化古蹟', -38.163, 176.2517, 150, '間歇泉、地熱景觀與毛利文化體驗。', ['毛利文化', '地熱', '必去'], 1700, '紐西蘭'),
      seed('nz-redwoods', '紅木森林 Whakarewarewa', '羅托魯瓦', '景點', -38.1623, 176.2707, 90, '高聳紅木林步道與樹冠步道。', ['森林', '散步'], 700, '紐西蘭'),
      seed('nz-polynesian-spa', '波利尼西亞溫泉', '羅托魯瓦', '景點', -38.135, 176.2557, 120, '湖畔溫泉，適合行程尾聲放鬆。', ['溫泉', '放鬆'], 900, '紐西蘭')
    ]
  },
  {
    slug: 'hobbiton-waitomo', label: '哈比村・懷托摩',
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

/** 池子瀏覽頁用：推薦池全部站點，帶路由 slug 與顯示名（名古屋・犬山、橫濱…）。
 *  不再把城市名塞進 cityId 假裝是 CityId——那欄位只給內建城市用。 */
export type RecommendedPoolPlace = Omit<Place, 'cityId'> & {
  poolSlug: string
  poolCityName: string
}

export function getRecommendedPoolPlaces(): RecommendedPoolPlace[] {
  return RECOMMENDED_GROUPS.flatMap((group) =>
    group.places.map((place) => ({
      ...place,
      poolSlug: group.slug,
      poolCityName: group.label,
      country: place.country || '日本'
    }))
  )
}

/** 必去清單命中衛星區錨點的組：回傳命中的錨點 id 與整組站點（補上 cityId／country）。
 *  沒命中回空陣列——內建城市沒勾就不讀推薦池，行為跟以前完全一樣。 */
export interface SatelliteGroupHit {
  anchorIds: string[]
  places: Place[]
}

export function satelliteGroupsForWishlist(
  cityId: CityId,
  wishlistIds: Iterable<string>
): SatelliteGroupHit[] {
  const wished = new Set(wishlistIds)
  const hits: SatelliteGroupHit[] = []
  for (const group of RECOMMENDED_GROUPS) {
    if (!group.satelliteOf || group.satelliteOf.cityId !== cityId) continue
    const anchorIds = group.satelliteOf.anchorPlaceIds.filter((id) => wished.has(id))
    if (!anchorIds.length) continue
    hits.push({
      anchorIds,
      places: group.places.map((place) => ({ ...place, cityId, country: place.country || '日本' }))
    })
  }
  return hits
}

export function satellitePlacesForWishlist(cityId: CityId, wishlistIds: Iterable<string>): Place[] {
  return satelliteGroupsForWishlist(cityId, wishlistIds).flatMap((hit) => hit.places)
}

const BUILTIN_ALIAS_POOLS: Array<{ aliases: string[]; cityId: CityId }> = [
  { aliases: ['釜山', 'busan', '慶州', 'gyeongju'], cityId: 'busan' },
  { aliases: ['首爾', 'seoul', '仁川', 'incheon'], cityId: 'seoul' },
  { aliases: ['京阪神', '關西', 'kansai', '大阪', 'osaka', '京都', 'kyoto', '神戶', 'kobe', '奈良', 'nara'], cityId: 'kansai' },
  // 橫濱 2026-12-25 起有自己的推薦池組，不再整包東京池；打「東京橫濱」會合併兩邊
  { aliases: ['東京', 'tokyo', '鎌倉', 'kamakura'], cityId: 'tokyo' },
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
