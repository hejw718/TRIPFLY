import type { CityId, Place } from '~/types/travel'

// 標準化本地地點資料庫（涵蓋 6 大熱門目的地、超過 50 個真實經緯度核心景點與商圈，免重複呼叫付費 API）
// 場景標籤（統一定義，只標確定者，不確定不標）：
// - 雨天室內：室內設施／博物館／百貨，下雨天能整站躲室內
// - 一人友善：吧台座或一人份菜單（拉麵、湯飯、麵食），一人吃不尷尬
// - 長輩好走：平坦無階梯或有纜車／電梯，不用爬坡爬樓梯
// - 推車友善：室內平坦、電梯可達，推嬰兒車能進
export const SCENE_TAGS = ['雨天室內', '一人友善', '長輩好走', '推車友善'] as const
const RAW_PLACES: Place[] = [
  // ==================== 韓國・釜山 ====================
  {
    id: 'busan-gimhae-airport',
    name: '金海國際機場',
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    category: '交通樞紐',
    lat: 35.1795,
    lng: 128.9382,
    stayMinutes: 45,
    openHours: '24 小時營運',
    summary: '釜山主要國際玄關，可轉乘金海輕軌至沙上站銜接地鐵 2 號線。',
    estimatedCostTwd: 60,
    tags: ['機場', '輕軌', '交通起點'],
    affiliate: {
      id: 'aff-busan-sim',
      provider: 'Klook',
      badge: '入境必備',
      title: '韓國 5G 吃到飽 eSIM ＋ 機場專車接送優惠',
      subtitle: '下機免換卡即連網，多人同行預約接送直達海雲台更省時',
      priceText: 'NT$ 145 起',
      ctaLabel: '查看最新方案',
      url: 'https://www.klook.com/'
    }
  },
  {
    id: 'busan-seomyeon',
    name: '西面商圈與地下街',
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    category: '美食商圈',
    lat: 35.1578,
    lng: 129.0596,
    stayMinutes: 120,
    openHours: '10:30 - 22:00',
    summary: '地鐵 1、2 號線交會核心，集結豬肉湯飯一條街、平價服飾與美妝旗艦店。',
    estimatedCostTwd: 650,
    tags: ['購物', '美食', '住宿首選', '選物', '美妝'],
    affiliate: {
      id: 'aff-busan-hotel-seomyeon',
      provider: 'Trip.com',
      badge: '交通最方便住宿',
      title: '西面站步行 5 分鐘高評價飯店與家庭房比價',
      subtitle: '往返海雲台、南浦洞與機場都免多次轉乘，Trip.com 訂房享即時確認',
      priceText: '每晚 NT$ 1,850 起',
      ctaLabel: '查詢空房與房價',
      url: 'https://tw.trip.com/hotels/busan-hotels-list-252/'
    }
  },
  {
    id: 'busan-gamcheon',
    name: '甘川洞文化村',
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    category: '文化古蹟',
    lat: 35.0975,
    lng: 129.0106,
    stayMinutes: 110,
    openHours: '村落街道全天開放；店家與設施多為 09:00–18:00',
    summary: '階梯式彩色山城聚落，必拍小王子與狐狸雕像，建議由上往下順路漫步。',
    estimatedCostTwd: 200,
    tags: ['打卡', '文創', '山城']
  },
  {
    id: 'busan-nampo',
    name: '南浦洞 BIFF 廣場與札嘎其市場',
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    category: '美食商圈',
    lat: 35.0987,
    lng: 129.0289,
    stayMinutes: 120,
    openHours: '09:00 - 21:30',
    summary: '一次體驗糖餅街頭小吃、傳統海鮮市場與光復路購物街。',
    estimatedCostTwd: 550,
    tags: ['海鮮', '小吃', '購物']
  },
  {
    id: 'busan-songdo-cable',
    name: '松島海上纜車與龍宮雲橋',
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    category: '海景散步',
    lat: 35.0762,
    lng: 129.0176,
    stayMinutes: 90,
    openHours: '09:00 - 20:00',
    summary: '搭乘水晶透明車廂橫越海灣，俯瞰釜山港與海岸奇岩。',
    estimatedCostTwd: 420,
    tags: ['海景', '親子', '纜車']
  },
  {
    id: 'busan-shinsegae',
    name: '新世界百貨 Centum City 與汗蒸幕',
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    category: '美食商圈',
    lat: 35.1689,
    lng: 129.1296,
    stayMinutes: 150,
    openHours: '10:30 - 20:00',
    summary: '世界最大百貨與超人氣 Spa Land 汗蒸幕，雨天備案與逛街放鬆首選。',
    estimatedCostTwd: 900,
    tags: ['購物', '長輩友善', '汗蒸幕']
  },
  {
    id: 'busan-blueline-mipo',
    name: '海雲台藍線公園（尾浦天空膠囊列車）',
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    category: '海景散步',
    lat: 35.1585,
    lng: 129.1717,
    stayMinutes: 90,
    openHours: '09:30 - 19:30（依季節微調）',
    summary: '沿著海雲台海岸線慢行的高空復古車廂，建議提前預約尾浦往青沙浦單程。',
    tips: '海岸列車：有釜山 Pass 也要先去售票口兌換乘車券，班次不能預約、現場看，假日下午常售完，避開週末與長假。膠囊列車：兩個方向都漂亮，時段比方向重要，熱門時段要搶票，依報到時間決定乘車順序，提早到。',
    estimatedCostTwd: 450,
    tags: ['海景', '必訪', '親子'],
    affiliate: {
      id: 'aff-busan-pass',
      provider: 'KKday',
      badge: '熱門必買',
      title: '釜山通行證 Visit Busan Pass（24H / 48H）',
      subtitle: '涵蓋海岸列車、X the SKY、樂天世界與松島纜車，輕鬆回本',
      priceText: 'NT$ 1,280 起',
      ctaLabel: '立即預訂票券',
      url: 'https://www.kkday.com/'
    }
  },
  {
    id: 'busan-gwangalli',
    name: '廣安里海水浴場與大橋夜景',
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    category: '海景散步',
    lat: 35.1532,
    lng: 129.1189,
    stayMinutes: 90,
    openHours: '全天開放（週六晚間有無人機燈光秀）',
    summary: '面海咖啡廳林立，傍晚欣賞廣安大橋點燈與海風散步的最佳收尾地點。',
    estimatedCostTwd: 350,
    tags: ['夜景', '咖啡廳', '海灘']
  },
  {
    id: 'busan-haedong-temple',
    name: '海東龍宮寺',
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    category: '文化古蹟',
    lat: 35.1884,
    lng: 129.2233,
    stayMinutes: 80,
    openHours: '04:30 - 19:20',
    summary: '韓國少數依海礁岩而建的壯麗古寺，適合與海雲台、青沙浦串連。',
    estimatedCostTwd: 100,
    tags: ['海景', '古蹟', '必訪']
  },

  // ==================== 韓國・首爾 ====================
  {
    id: 'seoul-incheon-airport',
    name: '仁川國際機場（ICN）',
    cityId: 'seoul',
    cityName: '首爾',
    country: '韓國',
    category: '交通樞紐',
    lat: 37.4602,
    lng: 126.4407,
    stayMinutes: 60,
    openHours: '24 小時營運',
    summary: '首爾主要門戶，搭 AREX 機場快線直達列車 43 分鐘直達首爾站。',
    estimatedCostTwd: 240,
    tags: ['機場', 'AREX', '交通起點'],
    affiliate: {
      id: 'aff-seoul-arex',
      provider: 'Klook',
      badge: '最快進市區',
      title: '首爾仁川機場 AREX 直達列車電子票',
      subtitle: '43 分鐘直達首爾站，全車對號座免擠普通車',
      priceText: 'NT$ 225 起',
      ctaLabel: '預訂機場快線',
      url: 'https://www.klook.com/'
    }
  },
  {
    id: 'seoul-myeongdong',
    name: '明洞商圈與換錢所一條街',
    cityId: 'seoul',
    cityName: '首爾',
    country: '韓國',
    category: '美食商圈',
    lat: 37.5636,
    lng: 126.9826,
    stayMinutes: 150,
    openHours: '10:30 - 22:30',
    summary: '美妝旗艦店、樂天免稅店與夜間小吃攤匯聚，住宿與換匯最便利核心區。',
    estimatedCostTwd: 1200,
    tags: ['購物', '美食', '住宿首選', '選物', '美妝'],
    affiliate: {
      id: 'aff-seoul-hotel-myeongdong',
      provider: 'Trip.com',
      badge: '高人氣住宿區',
      title: '首爾明洞・乙支路步行可達高分飯店比價',
      subtitle: '下樓就能逛街吃小吃，機場巴士直達飯店門口最省力',
      priceText: '每晚 NT$ 2,500 起',
      ctaLabel: '查詢明洞房價',
      url: 'https://tw.trip.com/hotels/seoul-hotels-list-234/'
    }
  },
  {
    id: 'seoul-gangnam-beauty',
    name: '江南・林蔭道與狎鷗亭選物商圈',
    cityId: 'seoul',
    cityName: '首爾',
    country: '韓國',
    category: '美食商圈',
    lat: 37.527,
    lng: 127.0285,
    stayMinutes: 150,
    openHours: '10:00 - 20:30',
    summary: '首爾最具代表性的林蔭道選物店、韓系香氛品牌與風格咖啡聚落，適合午後悠閒散步。',
    estimatedCostTwd: 800,
    tags: ['選物', '購物', '美妝', '咖啡廳']
  },
  {
    id: 'seoul-gyeongbokgung',
    name: '景福宮・北村韓屋村',
    cityId: 'seoul',
    cityName: '首爾',
    country: '韓國',
    category: '文化古蹟',
    lat: 37.5796,
    lng: 126.977,
    stayMinutes: 150,
    openHours: '09:00 - 18:00（週二公休）',
    summary: '朝鮮王朝五大宮闕之首，穿韓服免費入宮，順路漫步三清洞與北村韓屋。',
    estimatedCostTwd: 200,
    tags: ['世界遺產', '韓服', '必訪', '賞櫻', '賞楓', '古蹟']
  },
  {
    id: 'seoul-gwangjang',
    name: '廣藏市場（綠豆煎餅・生牛肉）',
    cityId: 'seoul',
    cityName: '首爾',
    country: '韓國',
    category: '美食商圈',
    lat: 37.57,
    lng: 126.9993,
    stayMinutes: 90,
    openHours: '09:00 - 22:00',
    summary: '百年傳統市場，必吃現煎綠豆餅、麻藥飯捲與棉被採買。',
    estimatedCostTwd: 450,
    tags: ['美食', '小吃', '傳統市場']
  },
  {
    id: 'seoul-seongsu',
    name: '聖水洞文創商圈與咖啡街',
    cityId: 'seoul',
    cityName: '首爾',
    country: '韓國',
    category: '美食商圈',
    lat: 37.5445,
    lng: 127.056,
    stayMinutes: 150,
    openHours: '11:00 - 21:00',
    summary: '首爾最熱門潮牌選物店、快閃店與紅磚工廠風咖啡廳聚集地。',
    estimatedCostTwd: 1100,
    tags: ['購物', '咖啡廳', '打卡']
  },
  {
    id: 'seoul-hongdae',
    name: '弘大商圈與延南洞',
    cityId: 'seoul',
    cityName: '首爾',
    country: '韓國',
    category: '美食商圈',
    lat: 37.5563,
    lng: 126.9236,
    stayMinutes: 150,
    openHours: '11:00 - 23:00',
    summary: '年輕服飾品牌、街頭表演、烤肉名店與高質感咖啡巷弄，機場快線直達。',
    estimatedCostTwd: 1000,
    tags: ['購物', '美食', '夜景']
  },
  {
    id: 'seoul-namsan-tower',
    name: 'N 首爾塔（南山纜車夜景）',
    cityId: 'seoul',
    cityName: '首爾',
    country: '韓國',
    category: '景點',
    lat: 37.5512,
    lng: 126.9882,
    stayMinutes: 100,
    openHours: '10:00 - 22:30',
    summary: '搭乘南山纜車上山俯瞰 360 度首爾百萬夜景，緊鄰明洞適合傍晚串連。',
    estimatedCostTwd: 480,
    tags: ['夜景', '纜車', '長輩友善']
  },
  {
    id: 'seoul-lotte-world',
    name: '蠶室樂天世界與石村湖',
    cityId: 'seoul',
    cityName: '首爾',
    country: '韓國',
    category: '景點',
    lat: 37.5111,
    lng: 127.0982,
    stayMinutes: 240,
    openHours: '10:00 - 21:00',
    summary: '大型室內外主題樂園加上樂天世界塔展望台，親子放電與賞櫻名所。',
    estimatedCostTwd: 1350,
    tags: ['親子', '主題樂園', '必訪']
  },

  // ==================== 日本・京阪神 ====================
  {
    id: 'kansai-kix',
    name: '關西國際機場（KIX）',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '交通樞紐',
    lat: 34.4347,
    lng: 135.2441,
    stayMinutes: 60,
    openHours: '24 小時營運',
    summary: '關西主要門戶，往難波選南海電鐵 Rapi:t，往京都或天王寺選 JR HARUKA。',
    estimatedCostTwd: 320,
    tags: ['機場', '南海電鐵', 'HARUKA'],
    affiliate: {
      id: 'aff-kansai-rapit',
      provider: 'Klook',
      badge: '機場快線',
      title: '南海電鐵 Rapi:t 特急車票（關西機場 ⇄ 難波）',
      subtitle: '34 分鐘直達難波免轉車，掃碼快速換票比現場買更優惠',
      priceText: 'NT$ 295 起',
      ctaLabel: '查看車票優惠',
      url: 'https://www.klook.com/'
    }
  },
  {
    id: 'kansai-namba',
    name: '難波・道頓堀・心齋橋商圈',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '美食商圈',
    lat: 34.6687,
    lng: 135.5013,
    stayMinutes: 150,
    openHours: '10:00 - 22:30',
    summary: '大阪必訪美食與藥妝購物中心，固力果跑跑人看板與道頓堀運河夜景都在此。',
    estimatedCostTwd: 1200,
    tags: ['購物', '美食', '住宿核心'],
    affiliate: {
      id: 'aff-osaka-hotel',
      provider: 'Trip.com',
      badge: '家族與新手首選',
      title: '大阪難波・心齋橋站周邊高評價飯店精選',
      subtitle: '逛街買完直接回房放戰利品，機場南海電鐵直達零負擔',
      priceText: '每晚 NT$ 2,600 起',
      ctaLabel: '查看 Trip.com 房價',
      url: 'https://tw.trip.com/hotels/osaka-hotels-list-219/'
    }
  },
  {
    id: 'kansai-kuromon',
    name: '黑門市場（大阪廚房海鮮美食）',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '美食商圈',
    lat: 34.6655,
    lng: 135.5065,
    stayMinutes: 90,
    openHours: '09:00 - 17:00',
    summary: '緊鄰日本橋站，品嚐現烤和牛串、干貝、海膽與關東煮的傳統市場。',
    estimatedCostTwd: 750,
    tags: ['美食', '小吃', '步行可達']
  },
  {
    id: 'kansai-umeda',
    name: '梅田百貨商圈與藍天大廈展望台',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '美食商圈',
    lat: 34.7052,
    lng: 135.4906,
    stayMinutes: 150,
    openHours: '10:00 - 22:00',
    summary: '阪急百貨、LUCUA 與 Grand Front 逛街重鎮，傍晚順上空中庭園看大阪夜景。',
    estimatedCostTwd: 1000,
    tags: ['購物', '夜景', '百貨']
  },
  {
    id: 'kansai-osaka-castle',
    name: '大阪城公園與天守閣',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 34.6873,
    lng: 135.5262,
    stayMinutes: 120,
    openHours: '09:00 - 17:00',
    summary: '日本三大名城之一，春天賞櫻與秋天賞銀杏的經典地標。',
    estimatedCostTwd: 180,
    tags: ['歷史', '賞櫻', '長輩友善']
  },
  {
    id: 'kansai-usj',
    name: '日本環球影城（USJ）',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '景點',
    lat: 34.6654,
    lng: 135.4323,
    stayMinutes: 420,
    openHours: '08:30 - 21:00（依每日公告）',
    summary: '超級任天堂世界、哈利波特魔法世界與小小兵樂園，建議整日安排。',
    estimatedCostTwd: 2600,
    tags: ['主題樂園', '全日行程', '親子'],
    affiliate: {
      id: 'aff-usj-ticket',
      provider: 'Klook',
      badge: '免排隊攻略',
      title: '日本環球影城門票 ＋ 快速通關 Express Pass',
      subtitle: '保證入園超級任天堂世界，省下 2 小時以上排隊時間',
      priceText: 'NT$ 1,920 起',
      ctaLabel: '預訂門票',
      url: 'https://www.klook.com/'
    }
  },
  {
    id: 'kansai-kiyomizu',
    name: '京都清水寺・二年坂・三年坂',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 34.9949,
    lng: 135.785,
    stayMinutes: 180,
    openHours: '06:00 - 18:00',
    summary: '京都最具代表性的木造舞台古寺與石板老街，建議早上 8 點前抵達避開人潮。',
    estimatedCostTwd: 450,
    tags: ['世界遺產', '和服', '京都', '寺廟', '賞櫻', '賞楓']
  },
  {
    id: 'kansai-fushimi-inari',
    name: '伏見稻荷大社（千本鳥居）',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 34.9671,
    lng: 135.7727,
    stayMinutes: 90,
    openHours: '24 小時開放',
    summary: '壯觀朱紅千本鳥居，搭京阪本線或 JR 奈良線皆可直達，適合與清水寺串連。',
    estimatedCostTwd: 150,
    tags: ['鳥居', '免費景點', '京都']
  },
  {
    id: 'kansai-arashiyama',
    name: '京都嵐山渡月橋與竹林小徑',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '海景散步',
    lat: 35.0129,
    lng: 135.6777,
    stayMinutes: 180,
    openHours: '全天開放',
    summary: '搭乘嵐山小火車、漫步竹林之道與天龍寺庭園，四季皆美。',
    estimatedCostTwd: 500,
    tags: ['必訪', '長輩友善', '京都', '賞櫻', '賞楓']
  },
  {
    id: 'kansai-nara-park',
    name: '奈良公園與東大寺',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 34.6851,
    lng: 135.843,
    stayMinutes: 150,
    openHours: '07:30 - 17:30',
    summary: '近距離餵鹿與參拜世界最大木造大佛殿，搭近鐵從難波 40 分鐘直達。',
    estimatedCostTwd: 300,
    tags: ['親子', '世界遺產', '長輩友善']
  },
  {
    id: 'kansai-kobe-harbor',
    name: '神戶港塔與美利堅公園',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '海景散步',
    lat: 34.6826,
    lng: 135.1867,
    stayMinutes: 120,
    openHours: '全天開放（展望台 09:00 - 23:00）',
    summary: '歐風港灣景觀與神戶牛排餐廳聚落，傍晚海景夜景迷人。',
    estimatedCostTwd: 900,
    tags: ['港灣', '夜景', '神戶牛']
  },

  // ==================== 日本・東京 ====================
  {
    id: 'tokyo-narita-airport',
    name: '東京成田國際機場（NRT）',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '交通樞紐',
    lat: 35.772,
    lng: 140.3929,
    stayMinutes: 60,
    openHours: '24 小時營運',
    summary: '東京主要國際門戶，往上野搭京成 Skyliner 只要 36 分鐘，往新宿搭 N’EX。',
    estimatedCostTwd: 520,
    tags: ['機場', 'Skyliner', '交通起點'],
    affiliate: {
      id: 'aff-tokyo-skyliner',
      provider: 'Klook',
      badge: '最快進東京',
      title: '京成電鐵 Skyliner 單程／來回電子票（成田機場 ⇄ 上野）',
      subtitle: '36 分鐘直達日暮里與上野，掃描 QR Code 快速領票',
      priceText: 'NT$ 490 起',
      ctaLabel: '查看車票優惠',
      url: 'https://www.klook.com/'
    }
  },
  {
    id: 'tokyo-asakusa',
    name: '淺草寺雷門與仲見世通',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '文化古蹟',
    lat: 35.7148,
    lng: 139.7967,
    stayMinutes: 120,
    openHours: '境內全天開放；本堂 06:00–17:00',
    summary: '東京最經典下町古寺與傳統伴手禮商店街，步行即可遠眺晴空塔。',
    estimatedCostTwd: 400,
    tags: ['必訪', '小吃', '長輩友善', '寺廟', '賞櫻']
  },
  {
    id: 'tokyo-skytree',
    name: '東京晴空塔與 Solamachi 商場',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '景點',
    lat: 35.7101,
    lng: 139.8107,
    stayMinutes: 150,
    openHours: '10:00 - 21:00',
    summary: '634 公尺高空觀景台加上 300 間餐廳與雜貨店，緊鄰淺草極順路。',
    estimatedCostTwd: 750,
    tags: ['夜景', '購物', '親子']
  },
  {
    id: 'tokyo-ueno',
    name: '上野阿美橫丁與上野公園',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '美食商圈',
    lat: 35.7106,
    lng: 139.7745,
    stayMinutes: 150,
    openHours: '10:00 - 20:00',
    summary: '藥妝、零食伴手禮採買天堂，Skyliner 直達機場的絕佳住宿與收尾點。',
    estimatedCostTwd: 900,
    tags: ['購物', '美食', '住宿首選'],
    affiliate: {
      id: 'aff-tokyo-hotel-ueno',
      provider: 'Trip.com',
      badge: '機場直達最方便',
      title: '東京上野・淺草周邊高評價家庭飯店比價',
      subtitle: '搭 Skyliner 41 分鐘直達機場，免提重物轉乘山手線',
      priceText: '每晚 NT$ 2,900 起',
      ctaLabel: '查詢上野房價',
      url: 'https://tw.trip.com/hotels/tokyo-hotels-list-228/'
    }
  },
  {
    id: 'tokyo-tsukiji',
    name: '築地場外市場與銀座百貨街',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '美食商圈',
    lat: 35.6655,
    lng: 139.7707,
    stayMinutes: 150,
    openHours: '07:00 - 14:00（銀座至 20:30）',
    summary: '上午大啖海鮮丼與玉子燒，下午步行 10 分鐘轉戰銀座旗艦百貨。',
    estimatedCostTwd: 1200,
    tags: ['美食', '購物', '長輩友善']
  },
  {
    id: 'tokyo-shibuya',
    name: '澀谷 SKY 展望台與商圈',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '美食商圈',
    lat: 35.658,
    lng: 139.7016,
    stayMinutes: 150,
    openHours: '10:00 - 22:30',
    summary: '360 度露天高空俯瞰澀谷十字路口與富士山，周邊潮牌與百貨雲集。',
    estimatedCostTwd: 1100,
    tags: ['夜景', '購物', '必訪']
  },
  {
    id: 'tokyo-meiji-harajuku',
    name: '明治神宮・原宿表參道',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '文化古蹟',
    lat: 35.6764,
    lng: 139.6993,
    stayMinutes: 150,
    openHours: '日出至日落（表參道 11:00 - 20:00）',
    summary: '都會森林神社參拜後，順逛竹下通與精品建築林立的表參道。',
    estimatedCostTwd: 600,
    tags: ['購物', '歷史', '長輩友善']
  },
  {
    id: 'tokyo-shinjuku',
    name: '新宿商圈・歌舞伎町與百貨群',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '美食商圈',
    lat: 35.6938,
    lng: 139.7034,
    stayMinutes: 150,
    openHours: '10:30 - 22:30',
    summary: '伊勢丹、LUMINE 與電器旗艦店最齊全的東京西側購物娛樂核心。',
    estimatedCostTwd: 1200,
    tags: ['購物', '美食', '夜景']
  },
  {
    id: 'tokyo-disney',
    name: '東京迪士尼度假區（陸地／海洋）',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '景點',
    lat: 35.6329,
    lng: 139.8804,
    stayMinutes: 450,
    openHours: '09:00 - 21:00',
    summary: '親子與情侶必訪全日夢幻樂園，搭 JR 京葉線至舞濱站直達。',
    estimatedCostTwd: 2400,
    tags: ['主題樂園', '親子', '必訪'],
    affiliate: {
      id: 'aff-tokyo-disney',
      provider: 'KKday',
      badge: '保證入園',
      title: '東京迪士尼樂園／海洋 1 日電子門票',
      subtitle: '掃碼直接入園免現場排隊購票，支援手機 App 綁定抽快速通關',
      priceText: 'NT$ 1,850 起',
      ctaLabel: '預訂迪士尼門票',
      url: 'https://www.kkday.com/'
    }
  },

  // ==================== 日本・四國 ====================
  {
    id: 'shikoku-takamatsu-airport',
    name: '高松機場（TAK）',
    cityId: 'shikoku',
    cityName: '四國',
    country: '日本',
    category: '交通樞紐',
    lat: 34.2142,
    lng: 134.0156,
    stayMinutes: 40,
    openHours: '06:30 - 22:00',
    summary: '香川縣門戶，搭機場利木津巴士約 45 分鐘直達高松車站，自駕取車也相當便利。',
    estimatedCostTwd: 220,
    tags: ['機場', '利木津巴士', '租車'],
    affiliate: {
      id: 'aff-shikoku-jr',
      provider: 'KKday',
      badge: '四國必備周遊券',
      title: 'JR 四國鐵路周遊券（3 / 4 / 5 / 7 日）',
      subtitle: '不自駕暢遊高松、松山、德島與高知，搭乘特急列車最划算',
      priceText: 'NT$ 2,750 起',
      ctaLabel: '查看周遊券',
      url: 'https://www.kkday.com/'
    }
  },
  {
    id: 'shikoku-ritsurin',
    name: '栗林公園（米其林三星庭園）',
    cityId: 'shikoku',
    cityName: '四國',
    country: '日本',
    category: '文化古蹟',
    lat: 34.3299,
    lng: 134.0439,
    stayMinutes: 120,
    openHours: '07:00 - 17:00（依季節調整）',
    summary: '平坦好走的迴遊式大名庭園，非常適合帶長輩慢遊品抹茶與搭和船。',
    estimatedCostTwd: 250,
    tags: ['長輩友善', '日式庭園', '高松', '賞櫻', '賞楓']
  },
  {
    id: 'shikoku-marugamemachi',
    name: '高松丸龜町商店街與骨付鳥名店',
    cityId: 'shikoku',
    cityName: '四國',
    country: '日本',
    category: '美食商圈',
    lat: 34.3422,
    lng: 134.0501,
    stayMinutes: 120,
    openHours: '10:00 - 21:00',
    summary: '日本最長拱廊商店街，下雨天也能悠閒逛藥妝、買讃岐烏龍麵伴手禮與吃骨付鳥。',
    estimatedCostTwd: 650,
    tags: ['購物', '美食', '長輩友善']
  },
  {
    id: 'shikoku-shodoshima',
    name: '小豆島橄欖公園與天使之路',
    cityId: 'shikoku',
    cityName: '四國',
    country: '日本',
    category: '海景散步',
    lat: 34.4777,
    lng: 134.2747,
    stayMinutes: 240,
    openHours: '全天開放（高松港渡輪 60 分鐘）',
    summary: '瀨戶內海最具代表性的療癒離島，必拍白色風車與退潮出現的天使散步道。',
    estimatedCostTwd: 700,
    tags: ['海景', '必訪', '長輩友善']
  },
  {
    id: 'shikoku-kotohira',
    name: '金刀比羅宮表參道與烏龍麵體驗',
    cityId: 'shikoku',
    cityName: '四國',
    country: '日本',
    category: '文化古蹟',
    lat: 34.184,
    lng: 133.8096,
    stayMinutes: 150,
    openHours: '06:00 - 17:00',
    summary: '知名海上守護神神社，帶長輩可視體力在表參道逛街品嚐讃岐烏龍麵，不勉強爬完全程石階。',
    estimatedCostTwd: 400,
    tags: ['神社', '烏龍麵', '美食']
  },
  {
    id: 'shikoku-oboke',
    name: '大步危峽谷觀光遊覽船',
    cityId: 'shikoku',
    cityName: '四國',
    country: '日本',
    category: '海景散步',
    lat: 33.8835,
    lng: 133.7603,
    stayMinutes: 120,
    openHours: '09:00 - 17:00',
    summary: '搭平底觀光船穿梭碧綠吉野川峽谷，免爬山即可欣賞秘境絕景。',
    estimatedCostTwd: 420,
    tags: ['長輩友善', '秘境', '必訪']
  },
  {
    id: 'shikoku-dogo-onsen',
    name: '松山道後溫泉本館與商店街',
    cityId: 'shikoku',
    cityName: '四國',
    country: '日本',
    category: '住宿區域',
    lat: 33.8521,
    lng: 132.7864,
    stayMinutes: 180,
    openHours: '06:00 - 23:00',
    summary: '日本最古老溫泉之一，周邊溫泉旅館與平坦商店街非常適合孝親慢旅。',
    estimatedCostTwd: 1500,
    tags: ['溫泉', '長輩友善', '購物'],
    affiliate: {
      id: 'aff-dogo-ryokan',
      provider: 'Trip.com',
      badge: '孝親溫泉一泊二食',
      title: '道後溫泉高評價日式旅館與家庭和室精選',
      subtitle: '步行可達溫泉本館與少爺機關鐘，家族同住長輩最愛',
      priceText: '每晚 NT$ 4,200 起',
      ctaLabel: '查詢溫泉房型',
      url: 'https://tw.trip.com/hotels/matsuyama-hotels-list-1071/'
    }
  },
  {
    id: 'shikoku-matsuyama-castle',
    name: '松山城（搭纜車輕鬆登頂）',
    cityId: 'shikoku',
    cityName: '四國',
    country: '日本',
    category: '文化古蹟',
    lat: 33.8455,
    lng: 132.7656,
    stayMinutes: 100,
    openHours: '09:00 - 17:00',
    summary: '現存十二天守之一，可搭乘大型封閉式纜車輕鬆上山，俯瞰松山市景與瀨戶內海。',
    estimatedCostTwd: 260,
    tags: ['纜車', '古城', '長輩友善']
  },

  // ==================== 日本・沖繩 ====================
  {
    id: 'okinawa-naha-airport',
    name: '那霸國際機場（OKA）',
    cityId: 'okinawa',
    cityName: '沖繩',
    country: '日本',
    category: '交通樞紐',
    lat: 26.2048,
    lng: 127.6458,
    stayMinutes: 45,
    openHours: '06:00 - 23:30',
    summary: '沖繩玄關，出站可搭單軌電車進那霸市區，或搭接駁車前往租車中心取車。',
    estimatedCostTwd: 150,
    tags: ['機場', '單軌電車', '租車'],
    affiliate: {
      id: 'aff-okinawa-car',
      provider: 'Trip.com',
      badge: '沖繩必備自駕',
      title: '沖繩那霸機場租車比價（含中文導航與免責保險）',
      subtitle: '家族與親子遊沖繩最省力方案，免費機場接駁至取車中心',
      priceText: '每日 NT$ 1,180 起',
      ctaLabel: '查詢沖繩租車',
      url: 'https://tw.trip.com/carhire/'
    }
  },
  {
    id: 'okinawa-kokusai-dori',
    name: '那霸國際通商圈與牧志公設市場',
    cityId: 'okinawa',
    cityName: '沖繩',
    country: '日本',
    category: '美食商圈',
    lat: 26.2154,
    lng: 127.6844,
    stayMinutes: 150,
    openHours: '10:00 - 22:00',
    summary: '沖繩最熱鬧購物美食大街，紅芋塔、豬肉蛋飯糰與石垣牛燒肉都在此。',
    estimatedCostTwd: 950,
    tags: ['購物', '美食', '住宿首選'],
    affiliate: {
      id: 'aff-okinawa-hotel',
      provider: 'Trip.com',
      badge: '市區高分住宿',
      title: '那霸國際通・縣廳前站高評價飯店精選',
      subtitle: '步行逛街吃宵夜零壓力，搭單軌電車 15 分鐘直達機場',
      priceText: '每晚 NT$ 2,200 起',
      ctaLabel: '查詢沖繩房價',
      url: 'https://tw.trip.com/hotels/naha-hotels-list-240/'
    }
  },
  {
    id: 'okinawa-senagajima',
    name: '瀨長島海景露台（Umikaji Terrace）',
    cityId: 'okinawa',
    cityName: '沖繩',
    country: '日本',
    category: '海景散步',
    lat: 26.1753,
    lng: 127.641,
    stayMinutes: 100,
    openHours: '10:00 - 21:00',
    summary: '距離那霸機場僅 15 分鐘的純白希臘風海景聚落，必吃幸福鬆餅看飛機起降。',
    estimatedCostTwd: 450,
    tags: ['海景', '咖啡廳', '長輩友善']
  },
  {
    id: 'okinawa-american-village',
    name: '北谷美國村與日落海灘',
    cityId: 'okinawa',
    cityName: '沖繩',
    country: '日本',
    category: '美食商圈',
    lat: 26.3163,
    lng: 127.7577,
    stayMinutes: 150,
    openHours: '10:00 - 22:00',
    summary: '美式彩繪商場、海景咖啡廳與夕陽沙灘，沖繩中部最佳住宿與逛街據點。',
    estimatedCostTwd: 850,
    tags: ['購物', '海景', '親子']
  },
  {
    id: 'okinawa-churaumi',
    name: '沖繩美麗海水族館（黑潮之海）',
    cityId: 'okinawa',
    cityName: '沖繩',
    country: '日本',
    category: '景點',
    lat: 26.6943,
    lng: 127.8779,
    stayMinutes: 210,
    openHours: '08:30 - 18:30',
    summary: '超巨型鯨鯊水槽與海豚劇場，沖繩親子與三代同堂必訪第一名景點。',
    estimatedCostTwd: 600,
    tags: ['親子', '必訪', '長輩友善'],
    affiliate: {
      id: 'aff-okinawa-aquarium',
      provider: 'Klook',
      badge: '免排隊購票',
      title: '沖繩美麗海水族館電子門票 ＋ 樂享周遊券',
      subtitle: '現場直接掃碼入場，搭配古宇利海洋塔更划算',
      priceText: 'NT$ 465 起',
      ctaLabel: '預訂水族館門票',
      url: 'https://www.klook.com/'
    }
  },
  {
    id: 'okinawa-kouri-island',
    name: '古宇利大橋與蝦蝦飯',
    cityId: 'okinawa',
    cityName: '沖繩',
    country: '日本',
    category: '海景散步',
    lat: 26.7016,
    lng: 128.0176,
    stayMinutes: 110,
    openHours: '全天開放（餐廳 11:00 - 17:00）',
    summary: '筆直跨海大橋與果凍藍海水，順路必吃人氣蒜香蝦蝦飯。',
    estimatedCostTwd: 480,
    tags: ['海景', '美食', '打卡']
  },
  {
    id: 'okinawa-world',
    name: '沖繩世界文化王國（玉泉洞）',
    cityId: 'okinawa',
    cityName: '沖繩',
    country: '日本',
    category: '文化古蹟',
    lat: 26.1392,
    lng: 127.7503,
    stayMinutes: 150,
    openHours: '09:00 - 17:30',
    summary: '壯觀鐘乳石地下洞穴與琉球傳統太鼓表演，沖繩南部經典景點。',
    estimatedCostTwd: 480,
    tags: ['親子', '歷史', '必訪']
  },
  {
    id: 'okinawa-parco-city',
    name: '浦添港川外人住宅與 PARCO CITY 百貨',
    cityId: 'okinawa',
    cityName: '沖繩',
    country: '日本',
    category: '美食商圈',
    lat: 26.2624,
    lng: 127.6987,
    stayMinutes: 150,
    openHours: '10:00 - 22:00',
    summary: '沖繩最大面海購物中心，集結 UNIQLO、無印良品、阿卡將本舖與海景美食街。',
    estimatedCostTwd: 1100,
    tags: ['購物', '親子', '美食']
  },
  // ==================== 韓國・濟州島 ====================
  // 座標於 2026-12-13 以 OpenStreetMap 查證
  {
    id: 'jeju-airport', name: '濟州國際機場', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '交通樞紐', lat: 33.5071, lng: 126.4916, stayMinutes: 45,
    openHours: '24 小時營運', summary: '濟州島唯一航空門戶，租車櫃檯在航廈外接駁區。',
    estimatedCostTwd: 0, tags: ['機場', '交通起點']
  },
  {
    id: 'jeju-dongmun', name: '東門市場', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '美食商圈', lat: 33.5122, lng: 126.5276, stayMinutes: 90,
    openHours: '08:00 - 21:00', summary: '濟州市中心最大傳統市場，黑豬肉、橘子與伴手禮集中地，夜市小吃有名。',
    estimatedCostTwd: 500, tags: ['美食', '購物', '在地']
  },
  {
    id: 'jeju-yongduam', name: '龍頭岩', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '自然景觀', lat: 33.5160, lng: 126.5120, stayMinutes: 45,
    openHours: '全天開放', summary: '機場附近的熔岩海岸，形似龍頭，適合抵達日順路看海。',
    estimatedCostTwd: 0, tags: ['海景', '順路']
  },
  {
    id: 'jeju-seongsan', name: '城山日出峰', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '自然景觀', lat: 33.4584, lng: 126.9414, stayMinutes: 120,
    openHours: '07:00 - 20:00（每月第一個週一休）', summary: '世界自然遺產火山口，登頂約 20 分鐘俯瞰牛島與東海岸；日出方向在海上，清晨來最美。',
    estimatedCostTwd: 120, tags: ['必訪', '海景', '世界遺產']
  },
  {
    id: 'jeju-udo', name: '牛島', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '自然景觀', lat: 33.5073, lng: 126.9550, stayMinutes: 240,
    openHours: '渡輪約 08:00 - 18:00（天候影響）', summary: '搭渡輪 15 分鐘的小島，騎電動車環島、花生冰淇淋與珊瑚沙灘。',
    estimatedCostTwd: 600, tags: ['必訪', '海景', '親子']
  },
  {
    id: 'jeju-seopjikoji', name: '涉地可支', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '自然景觀', lat: 33.4241, lng: 126.9306, stayMinutes: 90,
    openHours: '全天開放', summary: '東海岸草原岬角與燈塔，遠眺城山日出峰，韓劇取景地。',
    estimatedCostTwd: 0, tags: ['海景', '拍照']
  },
  {
    id: 'jeju-woljeong', name: '月汀里海邊', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '自然景觀', lat: 33.5560, lng: 126.7960, stayMinutes: 90,
    openHours: '全天開放', summary: '東北海岸白沙與彩色椅子咖啡街，適合放空看海。',
    estimatedCostTwd: 300, tags: ['海景', '咖啡']
  },
  {
    id: 'jeju-hallasan', name: '漢拏山', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '自然景觀', lat: 33.3614, lng: 126.5294, stayMinutes: 300,
    openHours: '步道入山時間依季節（攻頂需預約）', summary: '韓國最高峰，攻頂需事先預約；不攻頂可走御里牧等輕鬆步道。',
    estimatedCostTwd: 0, tags: ['登山', '世界遺產']
  },
  {
    id: 'jeju-hyeopjae', name: '挾才海水浴場', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '自然景觀', lat: 33.3942, lng: 126.2408, stayMinutes: 120,
    openHours: '全天開放', summary: '西海岸碧綠海水與白沙，遠望飛揚島，夕陽有名。',
    estimatedCostTwd: 0, tags: ['海景', '親子']
  },
  {
    id: 'jeju-osulloc', name: '雪綠茶博物館', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '文化體驗', lat: 33.3054, lng: 126.2880, stayMinutes: 90,
    openHours: '09:00 - 18:00', summary: '綠茶田與茶文化博物館，抹茶甜點與伴手禮。',
    estimatedCostTwd: 350, tags: ['美食', '購物', '親子']
  },
  {
    id: 'jeju-jusangjeolli', name: '大浦柱狀節理帶', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '自然景觀', lat: 33.2370, lng: 126.4241, stayMinutes: 60,
    openHours: '09:00 - 18:00', summary: '熔岩冷卻形成的六角石柱海岸，浪大時水柱壯觀。',
    estimatedCostTwd: 60, tags: ['海景', '地質']
  },
  {
    id: 'jeju-cheonjiyeon', name: '天帝淵瀑布', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '自然景觀', lat: 33.2469, lng: 126.5545, stayMinutes: 60,
    openHours: '09:00 - 22:00', summary: '西歸浦市區旁的三段瀑布，夜間有燈光，散步輕鬆。',
    estimatedCostTwd: 60, tags: ['瀑布', '長輩友善']
  },
  {
    id: 'jeju-olle-market', name: '西歸浦每日偶來市場', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '美食商圈', lat: 33.2493, lng: 126.5634, stayMinutes: 90,
    openHours: '07:00 - 21:00', summary: '南部最大傳統市場，黑豬肉串、橘子麻糬等小吃集中。',
    estimatedCostTwd: 450, tags: ['美食', '在地']
  },
  // ==================== 知名餐廳（有名字的店，不是商圈隨便吃）====================
  // 座標於 2026-12-13 以 OpenStreetMap 查證；tags 標明適合哪一餐
  { id: 'busan-songjeong-soup', name: '松亭三代豬肉湯飯', cityId: 'busan', cityName: '釜山', country: '韓國', category: '知名餐廳', lat: 35.1557, lng: 129.0585, stayMinutes: 60, openHours: '24 小時', summary: '西面豬肉湯飯一條街老店，湯頭濃郁、附韭菜與蝦醬自己調味。', estimatedCostTwd: 250, tags: ['早餐', '午餐', '在地'] },
  { id: 'busan-obanjang', name: '伍班長烤肉（海雲台）', cityId: 'busan', cityName: '釜山', country: '韓國', category: '知名餐廳', lat: 35.1616, lng: 129.1593, stayMinutes: 90, openHours: '11:00 - 24:00', summary: '海雲台人氣韓式烤肉，店員代烤、肉質穩定，晚餐常排隊。', estimatedCostTwd: 700, tags: ['晚餐', '烤肉'] },
  { id: 'seoul-myeongdong-kyoja', name: '明洞餃子', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '知名餐廳', lat: 37.5626, lng: 126.9856, stayMinutes: 60, openHours: '10:30 - 21:30', summary: '米其林必比登刀削麵與蒸餃，明洞逛街順路吃。', estimatedCostTwd: 300, tags: ['午餐', '晚餐'] },
  { id: 'seoul-tosokchon', name: '土俗村蔘雞湯', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '知名餐廳', lat: 37.5777, lng: 126.9715, stayMinutes: 75, openHours: '10:00 - 22:00', summary: '景福宮旁韓屋蔘雞湯名店，整隻童子雞燉人蔘糯米。', estimatedCostTwd: 450, tags: ['午餐', '晚餐', '長輩友善'] },
  { id: 'seoul-gwangjang-food', name: '廣藏市場', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '知名餐廳', lat: 37.5698, lng: 127.0007, stayMinutes: 90, openHours: '09:00 - 23:00', summary: '綠豆煎餅、麻藥飯捲、生拌牛肉，首爾最有名的傳統市場美食。', estimatedCostTwd: 400, tags: ['早餐', '午餐', '在地'] },
  { id: 'kansai-ichiran-dotonbori', name: '一蘭拉麵 道頓堀店', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.6684, lng: 135.5032, stayMinutes: 60, openHours: '24 小時', summary: '道頓堀河邊的豚骨拉麵名店，一人一格座位。', estimatedCostTwd: 280, tags: ['午餐', '晚餐'] },
  { id: 'kansai-imai', name: '道頓堀今井 本店', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.6687, lng: 135.5027, stayMinutes: 60, openHours: '11:00 - 21:30', summary: '1946 年創業的烏龍麵老店，招牌狐狸烏龍麵。', estimatedCostTwd: 350, tags: ['午餐', '晚餐', '長輩友善'] },
  { id: 'kansai-kuromon-food', name: '黑門市場', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.6637, lng: 135.5069, stayMinutes: 90, openHours: '08:00 - 18:00', summary: '大阪廚房，海鮮、和牛串與水果現吃現買。', estimatedCostTwd: 600, tags: ['早餐', '午餐'] },
  { id: 'tokyo-ichiran-shinjuku', name: '一蘭拉麵 新宿店', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.6906, lng: 139.7028, stayMinutes: 60, openHours: '24 小時', summary: '新宿豚骨拉麵名店，逛街後宵夜也方便。', estimatedCostTwd: 280, tags: ['午餐', '晚餐'] },
  { id: 'tokyo-tsukiji-food', name: '築地場外市場', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.6654, lng: 139.7705, stayMinutes: 90, openHours: '05:00 - 14:00', summary: '玉子燒、海鮮丼與壽司老店集中，早餐最熱鬧。', estimatedCostTwd: 700, tags: ['早餐', '午餐'] },
  { id: 'tokyo-sushi-dai', name: '壽司大（豐洲市場）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.6445, lng: 139.7821, stayMinutes: 75, openHours: '05:30 - 14:00（週日休）', summary: '豐洲市場排隊壽司名店，主廚套餐性價比高。', estimatedCostTwd: 1100, tags: ['早餐', '午餐'] },
  { id: 'okinawa-yatai', name: '國際通屋台村', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.2166, lng: 127.6904, stayMinutes: 90, openHours: '11:00 - 24:00', summary: '國際通旁屋台聚落，沖繩料理與泡盛一次吃齊。', estimatedCostTwd: 600, tags: ['午餐', '晚餐'] },
  { id: 'shikoku-ikkaku', name: '一鶴 高松店（骨付鳥）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 34.3431, lng: 134.0488, stayMinutes: 75, openHours: '11:00 - 23:00', summary: '香川名物骨付鳥發源店，胡椒香辣的帶骨雞腿配啤酒。', estimatedCostTwd: 450, tags: ['午餐', '晚餐'] },
  { id: 'shikoku-udon-baka', name: 'うどんバカ一代', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 34.3368, lng: 134.0586, stayMinutes: 45, openHours: '06:00 - 18:00', summary: '高松人氣烏龍麵，招牌釜バターうどん（奶油烏龍麵）。', estimatedCostTwd: 200, tags: ['早餐', '午餐'] },
  { id: 'jeju-sukseongdo', name: '熟成到（濟州黑豬肉）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '知名餐廳', lat: 33.4852, lng: 126.4851, stayMinutes: 90, openHours: '11:30 - 22:00', summary: '濟州黑豬肉熟成烤肉名店，肉香濃郁，晚餐建議早點到。', estimatedCostTwd: 800, tags: ['午餐', '晚餐', '烤肉'] },
  // 以下餐廳 2026-12-14 查證補入（VisitKorea／官方或多來源一致的營業時間；
  // 座標依地址定位，標「約」者為街區約略位置，供順路計算，非門牌精確點）
  // 宇進醒酒湯：濟州市西沙路11，06:00–22:00（VisitKorea 英文站查證 2026-12-14），座標約
  { id: 'jeju-woojin', name: '宇進醒酒湯（우진해장국）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '知名餐廳', lat: 33.5128, lng: 126.5193, stayMinutes: 60, openHours: '06:00 - 22:00', summary: '濟州市老城區名店，招牌蕨菜豬肉醒酒湯濃稠夠味，早餐就開。', estimatedCostTwd: 300, tags: ['早餐', '午餐', '在地'] },
  // 十字路食堂：西歸浦市西門路29番街20，07:00–21:40 全年無休（VisitKorea 查證 2026-12-14），座標依地圖資料約
  { id: 'jeju-negeori', name: '十字路食堂（네거리식당）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '知名餐廳', lat: 33.2474, lng: 126.5587, stayMinutes: 75, openHours: '07:00 - 21:40', summary: '西歸浦在地食堂，招牌白帶魚料理與濟州海鮮家常菜，離偶來市場不遠。', estimatedCostTwd: 450, tags: ['早餐', '午餐', '晚餐', '在地'] },
  // 雙胞胎生魚片：西歸浦市西歸洞496-18，11:00–22:00（多來源一致，2026-12-14 查證），座標約
  { id: 'jeju-ssangdungi', name: '雙胞胎生魚片餐廳（쌍둥이횟집）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '知名餐廳', lat: 33.2448, lng: 126.5645, stayMinutes: 90, openHours: '11:00 - 22:00', summary: '西歸浦港邊生魚片套餐名店，份量大、附菜多，晚餐常排隊。', estimatedCostTwd: 900, tags: ['午餐', '晚餐', '海鮮'] },
  // 美味食堂：城山邑東流岩路41，08:30–14:00 週三週日休、賣完提早打烊（2026-12-14 查證），座標為查證精確點
  { id: 'jeju-matna', name: '美味食堂（맛나식당）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '知名餐廳', lat: 33.448589, lng: 126.916074, stayMinutes: 60, openHours: '08:30 - 14:00（週三、週日休）', summary: '城山在地排隊店，招牌燉白帶魚與燉鯖魚，只賣午市、賣完就打烊。', tips: '只營業到下午兩點，週三與週日休息，出發前先確認', estimatedCostTwd: 400, tags: ['早餐', '午餐', '在地'] },
  // 城山海景餐廳：城山邑日出路288番街17，10:00–21:00 週三休（Naver／多來源一致，2026-12-14 查證），座標為查證精確點
  { id: 'jeju-bada-punggyeong', name: '城山海景餐廳（성산바다풍경）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '知名餐廳', lat: 33.464734, lng: 126.935874, stayMinutes: 75, openHours: '10:00 - 21:00（週三休）', summary: '城山日出峰山腳下的燉白帶魚名店，招牌是白帶魚與鯖魚一起燉的海景燉魚。', tips: '週三休息，出發前先確認', estimatedCostTwd: 600, tags: ['午餐', '晚餐', '海鮮'] },
  // 挾才水烏龍麵：翰林邑挾才1街11，挾才海水浴場前；營業時間各來源不一（10:30 開、下午打烊），
  // 只標午市保守時段並註明出發前確認（2026-12-14 查證），座標約
  { id: 'jeju-su-udon', name: '挾才水烏龍麵（수우동）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '知名餐廳', lat: 33.3938, lng: 126.2395, stayMinutes: 60, openHours: '10:30 起，午市營業（下午打烊，出發前確認）', summary: '挾才海水浴場正前方的烏龍麵店，冷烏龍麵與炸豬排配海景。', tips: '只賣午市、下午就打烊，出發前先確認當天營業時間', estimatedCostTwd: 350, tags: ['午餐', '海景'] },
  // 螞蟻家本店：釜山中區中區路30番街21-1（國際市場旁），11:00–21:00（2026-12-14 查證），座標約
  { id: 'busan-gaemijip', name: '螞蟻家本店（개미집・辣炒章魚肥腸蝦）', cityId: 'busan', cityName: '釜山', country: '韓國', category: '知名餐廳', lat: 35.0975, lng: 129.0285, stayMinutes: 75, openHours: '11:00 - 21:00', summary: '南浦洞國際市場旁的辣炒章魚肥腸蝦（낙곱새）元祖名店，配白飯拌著吃。', estimatedCostTwd: 400, tags: ['午餐', '晚餐', '在地'] },
  // 本錢豬肉湯飯：釜山東區中央大路214番街3-8（釜山站旁），約 09:00–21:00（2026-12-14 查證，開店時間各來源差半小時內），座標約
  { id: 'busan-bonjeon', name: '本錢豬肉湯飯（본전돼지국밥）', cityId: 'busan', cityName: '釜山', country: '韓國', category: '知名餐廳', lat: 35.1165, lng: 129.0420, stayMinutes: 60, openHours: '09:00 - 21:00', summary: '釜山站旁清湯派豬肉湯飯名店，湯頭清爽，趕車前後順路吃。', estimatedCostTwd: 300, tags: ['早餐', '午餐', '晚餐', '在地'] },
  // AFURI 惠比壽：澀谷區惠比壽1-1-7，11:00 起營業至深夜、湯頭賣完為止（官方店舖資訊，2026-12-14 查證），座標約
  { id: 'tokyo-afuri-ebisu', name: 'AFURI 惠比壽（柚子鹽拉麵）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.6467, lng: 139.7105, stayMinutes: 60, openHours: '11:00 起，營業至深夜（湯頭賣完為止）', summary: '惠比壽站旁的柚子鹽拉麵名店，清爽雞湯底，晚餐宵夜都方便。', estimatedCostTwd: 350, tags: ['午餐', '晚餐'] },
  // 淺草今半國際通本店：台東區西淺草3-1-12，11:30–21:30（2026-12-14 查證），座標為查證精確點
  { id: 'tokyo-asakusa-imahan', name: '淺草今半 國際通本店（壽喜燒）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.713964, lng: 139.792054, stayMinutes: 90, openHours: '11:30 - 21:30', summary: '1895 年創業的壽喜燒老店，黑毛和牛壽喜燒與午間套餐都有名。', tips: '午餐常排隊，晚餐建議先訂位', estimatedCostTwd: 1500, tags: ['午餐', '晚餐', '長輩友善'] },
  // 以下同為 2026-12-14 查證補入（官方／VisitKorea／多來源一致；座標標「約」者為街區約略位置）
  // 味贊王鹽烤肉海雲台店：海雲台路608番街46，12:00–23:00（平日15:00–17:00休息），座標約
  { id: 'busan-matchandeul', name: '味贊王鹽烤肉（海雲台）', cityId: 'busan', cityName: '釜山', country: '韓國', category: '知名餐廳', lat: 35.1635, lng: 129.1605, stayMinutes: 90, openHours: '12:00 - 23:00（平日 15:00 - 17:00 休息）', summary: '海雲台厚切熟成豬五花名店，專人代烤，晚餐常排隊。', estimatedCostTwd: 700, tags: ['晚餐', '烤肉'] },
  // 海雲台草梁小麥冷麵：龜南路20，10:00–22:00，座標約
  { id: 'busan-choryang-milmyeon', name: '海雲台草梁小麥冷麵（초량밀면）', cityId: 'busan', cityName: '釜山', country: '韓國', category: '知名餐廳', lat: 35.1628, lng: 129.1600, stayMinutes: 60, openHours: '10:00 - 22:00', summary: '海雲台站旁的釜山小麥冷麵老店，水冷麵與拌冷麵配大蒸餃。', estimatedCostTwd: 300, tags: ['午餐', '晚餐', '在地'] },
  // 王妃家明洞總店：中區明洞8ga街26，11:30–22:00（14:00–16:30休息），座標約
  { id: 'seoul-wangbijip', name: '王妃家烤肉（明洞總店）', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '知名餐廳', lat: 37.5635, lng: 126.9850, stayMinutes: 90, openHours: '11:30 - 22:00（14:00 - 16:30 休息）', summary: '明洞人氣炭火烤肉，店員代烤，豬排定食與韓牛都有名。', estimatedCostTwd: 800, tags: ['午餐', '晚餐', '烤肉'] },
  // 橋村炸雞弘大店：麻浦區楊花路16街6，12:00–24:00，座標約
  { id: 'seoul-kyochon-hongdae', name: '橋村炸雞（弘大店）', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '知名餐廳', lat: 37.5565, lng: 126.9235, stayMinutes: 75, openHours: '12:00 - 24:00', summary: '弘大蒜味醬油與辣味炸雞名店，配啤酒當晚餐宵夜都適合。', estimatedCostTwd: 500, tags: ['午餐', '晚餐'] },
  // 錦市場：京都中京區錦小路通，各店約09:00–18:00，座標約
  { id: 'kansai-nishiki', name: '錦市場（京都）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 35.0050, lng: 135.7649, stayMinutes: 90, openHours: '09:00 - 18:00（各店不一）', summary: '京都的廚房，玉子燒、豆乳甜甜圈與海鮮串邊走邊吃。', estimatedCostTwd: 500, tags: ['早餐', '午餐'] },
  // 串炸達摩新世界總本店：浪速區惠美須東2-3-9，平日11:00–22:30（官方查證），座標為查證精確點
  { id: 'kansai-daruma', name: '串炸達摩 新世界總本店', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.651591, lng: 135.506171, stayMinutes: 75, openHours: '11:00 - 22:30', summary: '1929 年創業的大阪串炸元祖店，通天閣下排隊名店，醬汁禁止二度沾。', estimatedCostTwd: 500, tags: ['午餐', '晚餐'] },
  // 暖暮拉麵那霸牧志店：那霸市牧志2-16-10，平日10:00起營業至深夜（官方查證），座標為查證精確點
  { id: 'okinawa-danbo', name: '暖暮拉麵（那霸牧志店）', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.21787, lng: 127.68733, stayMinutes: 60, openHours: '10:00 起，營業至深夜', summary: '國際通旁九州豚骨拉麵名店，麵條硬度與辣醬可客製，常排隊。', estimatedCostTwd: 300, tags: ['午餐', '晚餐'] },
  // 第一牧志公設市場：那霸市松尾2-10-1，08:00–22:00（官方查證），座標約
  { id: 'okinawa-makishi', name: '第一牧志公設市場', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.2145, lng: 127.6885, stayMinutes: 90, openHours: '08:00 - 22:00（每月第 4 個週日休）', summary: '沖繩人的廚房，一樓挑海鮮、二樓食堂代客料理。', estimatedCostTwd: 700, tags: ['早餐', '午餐', '晚餐'] },
  // 琉球之牛國際通店：那霸市牧志3-2-3，17:00–22:30 只賣晚餐，座標約
  { id: 'okinawa-ryukyu-ushi', name: '琉球之牛（國際通店）', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.2165, lng: 127.6895, stayMinutes: 90, openHours: '17:00 - 22:30', summary: '國際通石垣牛燒肉名店，只賣晚餐，建議先訂位。', tips: '只賣晚餐，建議先訂位', estimatedCostTwd: 1500, tags: ['晚餐', '烤肉'] },
  // かどや道後椿坂店：松山市道後湯之町20-24，11:00–15:00／17:00–22:00（官方查證），座標約
  { id: 'shikoku-kadoya-dogo', name: 'かどや 道後椿坂店（鯛魚飯）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 33.8515, lng: 132.7865, stayMinutes: 75, openHours: '11:00 - 15:00、17:00 - 22:00', summary: '道後溫泉旁的宇和島鯛魚飯名店，生鯛魚片拌蛋液醬汁配白飯。', estimatedCostTwd: 600, tags: ['午餐', '晚餐', '長輩友善'] },
  // 姐妹麵條：濟州市港谷南路46，09:00–18:00 週三休（VisitJeju 查證），座標為查證精確點
  { id: 'jeju-jamae-guksu', name: '姐妹麵條（자매국수・黑豬肉湯麵）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '知名餐廳', lat: 33.5168201, lng: 126.5169905, stayMinutes: 60, openHours: '09:00 - 18:00（週三休）', summary: '機場附近梨湖海岸的黑豬肉湯麵名店，湯頭濃郁、肉片大塊。', tips: '週三休息，14:30 - 16:10 午休', estimatedCostTwd: 300, tags: ['早餐', '午餐', '在地'] },
  // 明珍鮑魚：濟州市舊左邑迎日海岸路1282，09:30–20:30 週二休（VISITKOREA／VisitJeju 2026-12-14 查證），座標為查證精確點
  { id: 'jeju-myeongjin', name: '明珍鮑魚（명진전복）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '知名餐廳', lat: 33.532478, lng: 126.850134, stayMinutes: 75, openHours: '09:30 - 20:30（週二休）', summary: '東北海岸鮑魚專門店，鮑魚石鍋飯與鮑魚粥是招牌，窗外就是海。', tips: '週二休息', estimatedCostTwd: 600, tags: ['午餐', '晚餐', '海鮮'] },
  // 通堂拉麵小祿本店：那霸市金城5-4-6，11:00起營業至深夜（Tabelog／ぐるなび 2026-12-14 查證），座標約（小祿站旁）
  { id: 'okinawa-tondo', name: '通堂拉麵（小祿本店）', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.1945, lng: 127.678, stayMinutes: 60, openHours: '11:00 起，營業至深夜', summary: '沖繩拉麵名店，豚骨「男人麵」與鹽味「女人麵」雙招牌，離機場近。', estimatedCostTwd: 300, tags: ['午餐', '晚餐'] },
  // 骨付鳥寄鳥味鳥：高松市兵庫町1-24，17:00–22:00 只賣晚餐、公休日各來源不一（Tabelog 2026-12-14 查證），座標約
  { id: 'shikoku-yoridori', name: '骨付鳥 寄鳥味鳥（高松）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 34.3425, lng: 134.0525, stayMinutes: 75, openHours: '17:00 - 22:00', summary: '高松名物骨付鳥專門店，現烤雞腿配啤酒，只賣晚餐。', tips: '只賣晚餐，公休日出發前確認', estimatedCostTwd: 500, tags: ['晚餐', '在地'] }


]

// 場景標籤對照（2026-12-14 依設施性質標：博物館／百貨／室內樂園=雨天室內，
// 拉麵湯飯麵食一人份=一人友善，平坦或纜車電梯=長輩好走，室內平坦=推車友善；
// 不確定者不標，例如商圈戶外街道、需爬坡的寺廟都不標）
const SCENE_TAGS_BY_ID: Record<string, string[]> = {
  'busan-seomyeon': ['雨天室內'],
  'busan-shinsegae': ['雨天室內', '長輩好走', '推車友善'],
  'busan-gwangalli': ['長輩好走'],
  'seoul-namsan-tower': ['長輩好走'],
  'seoul-lotte-world': ['雨天室內', '推車友善'],
  'kansai-umeda': ['雨天室內', '推車友善'],
  'kansai-arashiyama': ['長輩好走'],
  'kansai-nara-park': ['長輩好走'],
  'tokyo-asakusa': ['長輩好走'],
  'tokyo-skytree': ['雨天室內', '長輩好走', '推車友善'],
  'tokyo-meiji-harajuku': ['長輩好走'],
  'shikoku-ritsurin': ['長輩好走'],
  'shikoku-marugamemachi': ['長輩好走'],
  'shikoku-dogo-onsen': ['雨天室內', '長輩好走'],
  'shikoku-matsuyama-castle': ['長輩好走'],
  'okinawa-churaumi': ['雨天室內', '長輩好走', '推車友善'],
  'okinawa-parco-city': ['雨天室內', '推車友善'],
  'jeju-osulloc': ['雨天室內', '推車友善'],
  'jeju-cheonjiyeon': ['長輩好走'],
  // 一人友善：一人份麵食／湯飯／拉麵吧台
  'busan-songjeong-soup': ['一人友善'],
  'busan-bonjeon': ['一人友善'],
  'busan-choryang-milmyeon': ['一人友善'],
  'seoul-myeongdong-kyoja': ['一人友善'],
  'kansai-ichiran-dotonbori': ['一人友善'],
  'tokyo-ichiran-shinjuku': ['一人友善'],
  'tokyo-afuri-ebisu': ['一人友善'],
  'okinawa-danbo': ['一人友善'],
  'okinawa-tondo': ['一人友善'],
  'shikoku-udon-baka': ['一人友善'],
  'jeju-woojin': ['一人友善'],
  'jeju-jamae-guksu': ['一人友善'],
  'jeju-su-udon': ['一人友善']
}

// 當地語言名稱／地址（2026-12-14 查證：VISITKOREA、VisitJeju、Visit Busan、
// 各景點官網；查不到的站不填，不編造。checkedAt 只填本輪查證過地址的站，
// 代表地址於該日查證，營業時間仍以各站資料為準、出發前建議確認）
const LOCAL_INFO_BY_ID: Record<string, { localName: string; localAddress?: string }> = {
  'busan-gimhae-airport': { localName: '김해국제공항', localAddress: '부산광역시 강서구 공항진입로 108' },
  'busan-gamcheon': { localName: '감천문화마을', localAddress: '부산광역시 사하구 감내2로 203' },
  'busan-shinsegae': { localName: '신세계백화점 센텀시티점', localAddress: '부산광역시 해운대구 센텀남대로 35' },
  'busan-gwangalli': { localName: '광안리해수욕장', localAddress: '부산광역시 수영구 광안해변로 219' },
  'busan-haedong-temple': { localName: '해동용궁사', localAddress: '부산광역시 기장군 기장읍 용궁길 86' },
  'busan-gaemijip': { localName: '개미집' },
  'busan-choryang-milmyeon': { localName: '초량밀면' },
  'seoul-incheon-airport': { localName: '인천국제공항', localAddress: '인천광역시 중구 공항로 272' },
  'seoul-gyeongbokgung': { localName: '경복궁', localAddress: '서울특별시 종로구 사직로 161' },
  'seoul-gwangjang': { localName: '광장시장', localAddress: '서울특별시 종로구 창경궁로 88' },
  'seoul-namsan-tower': { localName: 'N서울타워', localAddress: '서울특별시 용산구 남산공원길 105' },
  'seoul-lotte-world': { localName: '롯데월드', localAddress: '서울특별시 송파구 올림픽로 240' },
  'kansai-osaka-castle': { localName: '大阪城', localAddress: '大阪府大阪市中央区大阪城1-1' },
  'kansai-usj': { localName: 'ユニバーサル・スタジオ・ジャパン', localAddress: '大阪府大阪市此花区桜島2丁目1番33号' },
  'kansai-kiyomizu': { localName: '清水寺', localAddress: '京都府京都市東山区清水1丁目294' },
  'kansai-fushimi-inari': { localName: '伏見稲荷大社', localAddress: '京都府京都市伏見区深草薮之内町68番地' },
  'kansai-nara-park': { localName: '奈良公園・東大寺', localAddress: '奈良県奈良市雑司町406-1' },
  'tokyo-asakusa': { localName: '浅草寺', localAddress: '東京都台東区浅草2-3-1' },
  'tokyo-skytree': { localName: '東京スカイツリー', localAddress: '東京都墨田区押上1-1-2' },
  'tokyo-meiji-harajuku': { localName: '明治神宮', localAddress: '東京都渋谷区代々木神園町1-1' },
  'tokyo-disney': { localName: '東京ディズニーランド', localAddress: '千葉県浦安市舞浜1-1' },
  'shikoku-ritsurin': { localName: '栗林公園', localAddress: '香川県高松市栗林町1丁目20番16号' },
  'shikoku-dogo-onsen': { localName: '道後温泉本館', localAddress: '愛媛県松山市道後湯之町5-6' },
  'shikoku-matsuyama-castle': { localName: '松山城', localAddress: '愛媛県松山市丸之内1' },
  'shikoku-udon-baka': { localName: 'うどんバカ一代' },
  'shikoku-kadoya-dogo': { localName: 'かどや 道後椿坂店' },
  'shikoku-yoridori': { localName: '骨付鳥 寄鳥味鳥' },
  'okinawa-kokusai-dori': { localName: '国際通り', localAddress: '沖縄県那覇市牧志3丁目2-10' },
  'okinawa-american-village': { localName: '美浜アメリカンビレッジ', localAddress: '沖縄県中頭郡北谷町字美浜16-2' },
  'okinawa-churaumi': { localName: '沖縄美ら海水族館', localAddress: '沖縄県国頭郡本部町字石川424番地' },
  'okinawa-world': { localName: 'おきなわワールド', localAddress: '沖縄県南城市玉城字前川1336' },
  'okinawa-makishi': { localName: '第一牧志公設市場', localAddress: '沖縄県那覇市松尾2-10-1' },
  'jeju-airport': { localName: '제주국제공항', localAddress: '제주특별자치도 제주시 공항로 2' },
  'jeju-dongmun': { localName: '동문재래시장', localAddress: '제주특별자치도 제주시 관덕로14길 20' },
  'jeju-yongduam': { localName: '용두암', localAddress: '제주특별자치도 제주시 용두암길 15' },
  'jeju-seongsan': { localName: '성산일출봉', localAddress: '제주특별자치도 서귀포시 성산읍 일출로 284-12' },
  'jeju-osulloc': { localName: '오설록 티뮤지엄', localAddress: '제주특별자치도 서귀포시 안덕면 신화역사로 15' },
  'jeju-cheonjiyeon': { localName: '천제연폭포', localAddress: '제주특별자치도 서귀포시 천제연로 132' },
  'jeju-olle-market': { localName: '서귀포매일올레시장', localAddress: '제주특별자치도 서귀포시 중앙로62번길 18' },
  'jeju-woojin': { localName: '우진해장국' },
  'jeju-negeori': { localName: '네거리식당' },
  'jeju-ssangdungi': { localName: '쌍둥이횟집' },
  'jeju-matna': { localName: '맛나식당' },
  'jeju-bada-punggyeong': { localName: '성산바다풍경' },
  'jeju-su-udon': { localName: '수우동' },
  'jeju-jamae-guksu': { localName: '자매국수' },
  'jeju-myeongjin': { localName: '명진전복' }
}

export const PLACES: Place[] = RAW_PLACES.map((p) => {
  const scene = SCENE_TAGS_BY_ID[p.id] || []
  const local = LOCAL_INFO_BY_ID[p.id]
  return {
    ...p,
    tags: [...p.tags, ...scene.filter((t) => !p.tags.includes(t))],
    ...(local ? { localName: local.localName, localAddress: local.localAddress } : {}),
    ...(local?.localAddress ? { checkedAt: '2026-12-14' } : {})
  }
})

export function getPlaceById(id: string): Place | undefined {
  return PLACES.find((place) => place.id === id)
}

export function getPlacesByCity(cityId: CityId): Place[] {
  return PLACES.filter((place) => place.cityId === cityId)
}
