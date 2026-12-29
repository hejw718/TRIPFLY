import type { CityId } from '~/types/travel'

/**
 * 城市攻略頁「三步決策」共用模組的城市設定。
 * 元件只認這份設定＋CityGuide 既有資料（機場路線、票券、FAQ、優惠券），
 * 新城市上線只要在這裡加一筆，不用重寫畫面。
 * 路線名稱必須跟 data/guides.ts 的 airportRoutes.name 完全一致，
 * 時間與票價一律讀 guides.ts 查證過的數字，這裡不重複填。
 */
export interface CityDecisionStayArea {
  id: string
  label: string
  /** 選這區為什麼順，一句話 */
  note: string
  /** 推薦的機場進城方式（guides.ts airportRoutes 的 name） */
  recommendedRouteName: string
  /** 為什麼推薦這條，一句話 */
  reason: string
  /** 排進行程時暫定住宿的出發點（虛線佔位卡座標，不顯示真實飯店） */
  lodgingHub: { name: string; nearestStation: string; lat: number; lng: number }
}

export interface CityDecisionConfig {
  citySlug: string
  cityId: CityId
  /** 預設天數（排進行程時帶入，使用者可在 STEP 2 改） */
  defaultDays: number
  stayAreas: CityDecisionStayArea[]
  /** Pass 試算引擎（僅釜山有互動試算，其餘城市留空） */
  passCalculator?: 'busan'
}

export const CITY_DECISION_CONFIGS: CityDecisionConfig[] = [
  {
    citySlug: 'busan',
    cityId: 'busan',
    defaultDays: 3,
    passCalculator: 'busan',
    stayAreas: [
      {
        id: 'haeundae',
        label: '海雲台',
        note: '出門就是海灘，行程都在東邊',
        recommendedRouteName: '機場巴士 1 號（海雲台・機張）',
        reason: '直達海雲台不用轉車，行李多、帶長輩小孩最省力；晚到先看目的地牌，往機張末班 21:40',
        lodgingHub: { name: '海雲台站', nearestStation: '海雲台站（2 號線）', lat: 35.1631, lng: 129.1636 },
      },
      {
        id: 'seomyeon',
        label: '西面',
        note: '1、2 號線交會，東西兩邊都跑',
        recommendedRouteName: '機場巴士 2 號（西面・釜田）',
        reason: '直達西面不用搬行李轉車；班次約 60–80 分鐘一班，銜接不上就改搭輕軌轉地鐵',
        lodgingHub: { name: '西面站', nearestStation: '西面站（1／2 號線）', lat: 35.1578, lng: 129.0596 },
      },
      {
        id: 'nampo',
        label: '南浦・札嘎其',
        note: '甘川洞、市場、光復路都在西邊',
        recommendedRouteName: '金海輕軌 ＋ 地鐵 2 號線',
        reason: '機場巴士 2 號不停釜山站；輕軌到沙上轉 2 號線、再到西面轉 1 號線往南浦，班次密不用等巴士',
        lodgingHub: { name: '南浦站', nearestStation: '南浦站（1 號線）', lat: 35.0987, lng: 129.0289 },
      },
      {
        id: 'undecided',
        label: '還沒決定',
        note: '先看交通，再決定住哪',
        recommendedRouteName: '金海輕軌 ＋ 地鐵 2 號線',
        reason: '班次最密、票價最低，西面、海雲台、南浦都接得上；住海雲台再考慮直達巴士',
        lodgingHub: { name: '西面站', nearestStation: '西面站（1／2 號線）', lat: 35.1578, lng: 129.0596 },
      },
    ],
  },
  {
    citySlug: 'seoul',
    cityId: 'seoul',
    defaultDays: 4,
    stayAreas: [
      {
        id: 'myeongdong',
        label: '明洞・乙支路',
        note: '換錢、購物、美食最集中',
        recommendedRouteName: '機場巴士（仁川 → 明洞／江南／蠶室）',
        reason: '仁川機場直達明洞各大飯店門口，拖大行李或帶長輩完全不用在地鐵轉車爬樓梯',
        lodgingHub: { name: '明洞站', nearestStation: '明洞站（4 號線）', lat: 37.5609, lng: 126.9863 },
      },
      {
        id: 'hongdae',
        label: '弘大・延南',
        note: '機場快線直達，年輕逛街吃宵夜最順',
        recommendedRouteName: 'AREX 普通車（仁川 → 弘大／首爾站）',
        reason: '不用換車 53 分鐘直達弘大入口站，直接刷 T-money 或氣候同行卡最便宜省事',
        lodgingHub: { name: '弘大入口站', nearestStation: '弘大入口站（2 號線／機場快線）', lat: 37.5575, lng: 126.9245 },
      },
      {
        id: 'seoul-station',
        label: '首爾站・南山',
        note: '搭 KTX 或直達車最快',
        recommendedRouteName: 'AREX 直達列車（仁川 → 首爾站）',
        reason: '全車對號座 43 分鐘直達首爾站，不怕塞車且有專屬行李架，趕時間首選',
        lodgingHub: { name: '首爾站', nearestStation: '首爾站（1／4 號線）', lat: 37.5547, lng: 126.9707 },
      },
      {
        id: 'gangnam',
        label: '江南・聖水',
        note: '選物、咖啡街與韓系品牌集中區',
        recommendedRouteName: '機場巴士（仁川 → 明洞／江南／蠶室）',
        reason: '搭地鐵進江南至少轉兩次車，機場巴士直達江南／新沙／蠶室飯店門口省力很多',
        lodgingHub: { name: '江南站', nearestStation: '江南站（2 號線／新盆唐線）', lat: 37.4979, lng: 127.0276 },
      },
      {
        id: 'gimpo',
        label: '金浦機場進出',
        note: '離市區近，進城只要半小時',
        recommendedRouteName: '金浦機場地鐵（5／9 號線、機場快線）',
        reason: '搭機場快線 15 分鐘就到弘大、9 號線急行直達江南，完全不需要搭計程車',
        lodgingHub: { name: '弘大入口站', nearestStation: '弘大入口站（2 號線／機場快線）', lat: 37.5575, lng: 126.9245 },
      },
    ],
  },
  {
    citySlug: 'osaka-kyoto',
    cityId: 'kansai',
    defaultDays: 5,
    stayAreas: [
      {
        id: 'namba',
        label: '難波・心齋橋',
        note: '吃喝逛街最方便，往返機場最快',
        recommendedRouteName: '南海電鐵 Rapi:t 特急列車',
        reason: '34 分鐘直達南海難波站、全車對號座，住難波或心齋橋完全不用轉車',
        lodgingHub: { name: '難波站', nearestStation: '南海難波站', lat: 34.6645, lng: 135.5015 },
      },
      {
        id: 'kyoto-umeda',
        label: '京都・大阪梅田',
        note: '住京都或 JR 大阪站周邊直達免轉',
        recommendedRouteName: 'JR 關西機場特快 HARUKA',
        reason: '一車直達天王寺、新大阪與京都站，外國人優惠票買起來比現場原價省很多',
        lodgingHub: { name: '京都站', nearestStation: 'JR 京都站', lat: 34.9858, lng: 135.7588 },
      },
      {
        id: 'hotel-direct',
        label: '大行李直達飯店',
        note: '帶長輩小孩或飯店在巴士站旁',
        recommendedRouteName: '機場利木津巴士',
        reason: '下層行李廂專人搬運，直達梅田、環球影城與京都主要飯店區，免在車站上下樓梯',
        lodgingHub: { name: '大阪梅田站', nearestStation: 'JR 大阪站／梅田站', lat: 34.7025, lng: 135.4959 },
      },
    ],
  },
  {
    citySlug: 'tokyo',
    cityId: 'tokyo',
    defaultDays: 5,
    stayAreas: [
      {
        id: 'ueno',
        label: '上野・淺草',
        note: '成田進城最快，轉乘路線四通八達',
        recommendedRouteName: '京成 Skyliner（成田 → 日暮里／京成上野）',
        reason: '36 分鐘直達日暮里、41 分鐘到京成上野，班次密又準時，住上野淺草毫無懸念選它',
        lodgingHub: { name: '上野站', nearestStation: 'JR 上野站／京成上野站', lat: 35.7138, lng: 139.7773 },
      },
      {
        id: 'shinjuku',
        label: '新宿・澀谷・東京站',
        note: '西側逛街與近郊出發最順',
        recommendedRouteName: 'JR 成田特快 N’EX（成田 → 東京／新宿／澀谷）',
        reason: '全車指定席免轉車直達東京、品川、澀谷與新宿，買來回套票划算又省得搬行李轉山手線',
        lodgingHub: { name: '新宿站', nearestStation: 'JR 新宿站', lat: 35.6896, lng: 139.7006 },
      },
      {
        id: 'tokyo-ginza',
        label: '東京站・銀座省錢搭',
        note: '想花最少錢一車直達市中心',
        recommendedRouteName: '機場巴士 TYO-NRT（成田 → 東京站／銀座）',
        reason: '單程只要 ¥1,500、每 10 分鐘一班直達東京站八重洲口，行李放車底超輕鬆',
        lodgingHub: { name: '東京站', nearestStation: 'JR 東京站', lat: 35.6812, lng: 139.7671 },
      },
      {
        id: 'haneda',
        label: '羽田機場進出',
        note: '離市中心超近，半小時內進城',
        recommendedRouteName: '羽田機場京急線／東京單軌',
        reason: '直接刷 Suica／PASMO 13–20 分鐘就到品川或濱松町，轉山手線去哪都快',
        lodgingHub: { name: '品川站', nearestStation: 'JR 品川站／京急品川站', lat: 35.6285, lng: 139.7388 },
      },
    ],
  },
  {
    citySlug: 'okinawa',
    cityId: 'okinawa',
    defaultDays: 4,
    stayAreas: [
      {
        id: 'naha',
        label: '國際通・那霸市區',
        note: '不開車也能吃喝逛街，第一晚首選',
        recommendedRouteName: '單軌電車 Yui Rail（機場 → 國際通）',
        reason: '13 分鐘直達縣廳前站（國際通入口），完全不怕那霸市區尖峰塞車',
        lodgingHub: { name: '縣廳前站', nearestStation: '縣廳前站（Yui Rail）', lat: 26.2144, lng: 127.6793 },
      },
      {
        id: 'chatan-onna',
        label: '美國村・恩納海景飯店',
        note: '住中北部渡假村、不想租車',
        recommendedRouteName: '機場利木津巴士（往北谷／恩納飯店）',
        reason: '直接停靠各大海景渡假村門口，免提行李轉車，記得提早預約座位',
        lodgingHub: { name: '美國村', nearestStation: '桑江巴士站（北谷）', lat: 26.3165, lng: 127.7579 },
      },
      {
        id: 'churaumi',
        label: '直衝北部美麗海',
        note: '第一天就直接往北玩水族館',
        recommendedRouteName: '高速巴士 117 號（機場 → 美麗海）',
        reason: '機場上車一車直達美麗海水族館，不自駕往返北部最省心的選擇',
        lodgingHub: { name: '名護市區', nearestStation: '名護巴士總站', lat: 26.5915, lng: 127.9775 },
      },
      {
        id: 'self-drive',
        label: '全島租車自駕',
        note: '親子或多人同行，時間最自由',
        recommendedRouteName: '租車自駕',
        reason: '沖繩景點分散在中北部，落地搭免費接駁車去營業所取車，行李跟採買都放後車廂最方便',
        lodgingHub: { name: '那霸市區', nearestStation: '那霸機場租車接駁區', lat: 26.2124, lng: 127.6792 },
      },
    ],
  },
  {
    citySlug: 'shikoku',
    cityId: 'shikoku',
    defaultDays: 4,
    stayAreas: [
      {
        id: 'takamatsu',
        label: '高松站・瓦町（高松進出）',
        note: '搭船去直島、小豆島與吃烏龍麵最順',
        recommendedRouteName: '高松機場巴士（機場 → 高松站）',
        reason: '配合航班發車，40–45 分鐘直達瓦町與 JR 高松站，不用轉車',
        lodgingHub: { name: '高松站', nearestStation: 'JR 高松站', lat: 34.3507, lng: 134.0466 },
      },
      {
        id: 'dogo',
        label: '道後溫泉（松山進出）',
        note: '泡溫泉、逛商店街一氣呵成',
        recommendedRouteName: '松山機場利木津巴士（機場 → 道後溫泉）',
        reason: '直達松山市站與道後溫泉站，不用再轉市內路面電車',
        lodgingHub: { name: '道後溫泉', nearestStation: '道後溫泉站（伊予鐵道）', lat: 33.8518, lng: 132.7864 },
      },
      {
        id: 'cross-city',
        label: '高松 ⇄ 松山雙城跑',
        note: '5 天以上想一次玩香川＋愛媛',
        recommendedRouteName: 'JR 特急（高松 ⇄ 松山）',
        reason: 'JR 予讚線特急潮風號／石鎚號 2.5 小時直達兩城，搭 ALL SHIKOKU Rail Pass 兩趟就回本',
        lodgingHub: { name: '高松站', nearestStation: 'JR 高松站', lat: 34.3507, lng: 134.0466 },
      },
    ],
  },
]

export function cityDecisionConfigFor(citySlug: string): CityDecisionConfig | null {
  return CITY_DECISION_CONFIGS.find((config) => config.citySlug === citySlug) || null
}
