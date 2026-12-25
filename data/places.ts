import type { CityId, Place } from '~/types/travel'
import { comboParts } from '~/data/cityCombos'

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
    stayMinutes: 60,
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
    tips: '整村陡坡加階梯，穿好走的鞋，拖鞋和新鞋會走到懷疑人生',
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
    tags: ['購物', '長輩好走', '汗蒸幕']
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
    tips: '膠囊列車釜山 Pass 不含，要另外買：官網每週二台灣時間 06:00 開放 4 週後那一週的預約，熱門時段要搶，現場只留少量當日票。尾浦往青沙浦走靠海側軌道、海景沒遮蔽，但兩個方向都漂亮，時段比方向重要。海岸列車 Pass 有含，一樣先去售票口兌換乘車券，班次不能預約、現場看，假日下午常售完，避開週末與長假。',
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
    bestTime: 'evening', tags: ['夜景', '纜車', '長輩好走']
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
    stayMinutes: 360,
    openHours: '10:00 - 21:00',
    summary: '大型室內外主題樂園加上樂天世界塔展望台，親子放電與賞櫻名所。',
    estimatedCostTwd: 1350,
    tags: ['親子', '主題樂園', '必訪']
  },

  { id: 'seoul-everland', name: '愛寶樂園（Everland）', nearestStation: '前垈・愛寶樂園站（愛寶線）轉免費接駁車', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '景點', lat: 37.2919736, lng: 127.2026173, stayMinutes: 450, openHours: '10:00 - 20:00（依日期不同，出發前看官網當日營業時間）', summary: '韓國最大主題樂園，有動物園 Safari 與熊貓館；首爾市區單程約 1 - 1.5 小時，排一整天。', tips: '盆唐線器興站轉愛寶線到終點，再搭免費接駁車；也可搭市區直達接駁巴士', estimatedCostTwd: 1600, tags: ['主題樂園', '親子', '必訪'] },
  { id: 'seoul-changdeokgung', name: '昌德宮', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '文化古蹟', lat: 37.5794, lng: 126.9910, stayMinutes: 90, openHours: '09:00 - 17:30（季節不同至 18:30，週一公休）', summary: '世界遺產古宮，保存最完整，後苑要另外預約，景福宮旁順路一起看。', tips: '週一公休；後苑另購票預約；穿韓服免費', estimatedCostTwd: 75, tags: ['古蹟', '世界遺產', '必訪'] },
  { id: 'seoul-bukchon', name: '北村韓屋村', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '景點', lat: 37.5826, lng: 126.9831, stayMinutes: 60, openHours: '09:00 - 17:00（居民區，請小聲）', summary: '景福宮與昌德宮之間的韓屋巷弄，坡道回望南山塔是招牌畫面。', tips: '居民區保持安靜；週日部分巷弄限制參觀', estimatedCostTwd: 0, tags: ['韓屋', '散步', '經典'] },
  { id: 'seoul-ikseon', name: '益善洞韓屋街', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '景點', lat: 37.5745, lng: 126.9897, stayMinutes: 60, openHours: '10:00 - 22:00（各店不同）', summary: '韓屋改的咖啡廳與小店巷弄，鍾路三街站旁，晚上氣氛更好。', estimatedCostTwd: 300, tags: ['咖啡', '韓屋', '散步'] },
  { id: 'seoul-ddp', name: '東大門設計廣場 DDP', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '景點', lat: 37.5665, lng: 127.0092, stayMinutes: 60, openHours: '10:00 - 20:00', summary: '曲面銀色建築本身就是地標，展覽與設計商店，東大門逛街順路。', estimatedCostTwd: 0, tags: ['地標', '展覽', '雨天室內'] },
  { id: 'seoul-starfield-library', name: 'COEX 星空圖書館', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '景點', lat: 37.5100, lng: 127.0603, stayMinutes: 45, openHours: '10:30 - 22:00', summary: 'COEX Mall 中央 13 公尺書牆，免費入場，江南雨天備案。', estimatedCostTwd: 0, tags: ['地標', '雨天室內', '咖啡'] },
  { id: 'seoul-hangang-banpo', name: '盤浦漢江公園', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '景點', lat: 37.5105, lng: 126.9960, stayMinutes: 60, openHours: '00:00 - 24:00', summary: '漢江邊野餐看夕陽，月光彩虹噴泉在盤浦大橋（季節限定場次）。', tips: '噴泉場次依季節，先查當天時間', estimatedCostTwd: 0, tags: ['漢江', '野餐', '夜景'] },
  { id: 'seoul-forest', name: '首爾林', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '景點', lat: 37.5444, lng: 127.0374, stayMinutes: 60, openHours: '00:00 - 24:00', summary: '聖水旁的大公園，鹿園與銀杏道，逛完聖水咖啡街來散步。', estimatedCostTwd: 0, tags: ['公園', '散步', '自然'] },
  { id: 'seoul-insadong', name: '仁寺洞', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '景點', lat: 37.5740, lng: 126.9849, stayMinutes: 60, openHours: '10:00 - 20:00（各店不同）', summary: '傳統工藝與茶屋老街，Ssamziegil 螺旋商場是地標。', estimatedCostTwd: 200, tags: ['老街', '購物', '文化'] },
  // 2026-12-22 補：熱門景點（營業時間查官方或首爾市媒體，localName／地址查得到才填）
  { id: 'seoul-deoksugung', name: '德壽宮', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '文化古蹟', lat: 37.5658, lng: 126.9752, stayMinutes: 60, openHours: '09:00 - 21:00（最後入場 20:00，週一公休）', summary: '市廳站旁的古宮，西式石造殿與石牆路，開到晚上 9 點，傍晚來看夜間古宮。', tips: '週一公休（逢假日改翌日）；守門將交接 11:00、14:00；石造殿大韓帝國歷史館要另外網路預約', estimatedCostTwd: 25, tags: ['古蹟', '夜景', '市廳'] },
  { id: 'seoul-national-museum', name: '國立中央博物館', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '文化體驗', lat: 37.5240, lng: 126.9804, stayMinutes: 120, openHours: '09:30 - 18:00（週三、六至 21:00，閉館前 30 分鐘停止入場）', summary: '韓國最大博物館，常設展免費，思惟像展廳與鏡池倒影是招牌，雨天首選。', tips: '常設展免費；1/1、春節、中秋當天休館；二村站直通', estimatedCostTwd: 0, tags: ['博物館', '雨天室內', '免費'] },
  { id: 'seoul-lotte-sky', name: '樂天世界塔 Seoul Sky', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '景點', lat: 37.5126, lng: 127.1025, stayMinutes: 90, openHours: '10:30 - 22:00（週五、六與假日至 23:00，最後入場閉館前 1 小時）', summary: '555 公尺韓國最高樓，118 樓玻璃地板看首爾夜景，蠶室樂天世界旁。', tips: '傍晚入場可看夕陽接夜景；聖誕節前後營業時間會調整', estimatedCostTwd: 720, tags: ['地標', '夜景', '雨天室內'] },
  { id: 'seoul-war-memorial', name: '戰爭紀念館', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '文化體驗', lat: 37.5365, lng: 126.9772, stayMinutes: 90, openHours: '09:30 - 17:40（最後入場 17:00，週一公休）', summary: '韓戰與韓國軍事史博物館，戶外展示戰機與坦克，免費參觀，三角地站旁。', tips: '週一公休（逢假日改隔天）；常設展免費', estimatedCostTwd: 0, tags: ['博物館', '雨天室內', '免費'] },
  { id: 'seoul-the-hyundai', name: 'The Hyundai Seoul', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '美食商圈', lat: 37.5259, lng: 126.9284, stayMinutes: 120, openHours: '10:30 - 20:00（週五至週日至 20:30，餐廳至 22:00）', summary: '汝矣島百貨，中庭室內花園與挑高天窗，年輕品牌與美食街多，配漢江公園一起排。', tips: '休館日看百貨行事曆；週末人多', estimatedCostTwd: 500, tags: ['百貨', '購物', '雨天室內'] },
  { id: 'seoul-botanic-park', name: '首爾植物園', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '自然景觀', lat: 37.5694, lng: 126.8350, stayMinutes: 90, openHours: '09:30 - 18:00（溫室；11 - 2 月至 17:00，最後入場閉館前 1 小時，週一公休）', summary: '麻谷的大型球形溫室植物園，熱帶與地中海植物，冬天也暖，戶外庭園免費。', tips: '溫室週一公休（逢假日照常開）；戶外庭園全天開放', estimatedCostTwd: 115, tags: ['植物園', '雨天室內', '親子'] },
  { id: 'seoul-cheonggyecheon', name: '清溪川', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '景點', lat: 37.5692, lng: 126.9780, stayMinutes: 45, openHours: '00:00 - 24:00', summary: '市中心的溪流步道，從清溪廣場往東走，晚上有燈光，光化門、明洞之間順路散步。', estimatedCostTwd: 0, tags: ['散步', '夜景', '免費'] },
  { id: 'seoul-naksan-park', name: '駱山公園・梨花洞壁畫村', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '景點', lat: 37.5806, lng: 127.0074, stayMinutes: 60, openHours: '00:00 - 24:00（壁畫村是住宅區，請小聲）', summary: '沿首爾城郭走上小山看市區夜景，下坡經過壁畫村，惠化站大學路出發。', tips: '坡道與階梯多；壁畫村住宅區保持安靜', estimatedCostTwd: 0, tags: ['夜景', '散步', '城郭'] },
  { id: 'seoul-yeouido-hangang', name: '汝矣島漢江公園', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '景點', lat: 37.5284, lng: 126.9332, stayMinutes: 60, openHours: '00:00 - 24:00', summary: '漢江邊野餐吃炸雞泡麵，春天汝矣島櫻花，汝矣渡口站出來就是。', tips: '4 月初櫻花季人潮多；便利商店可買漢江泡麵', estimatedCostTwd: 0, tags: ['漢江', '野餐', '夜景'] },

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
    // 2026-12-25 查官方 tsutenkaku.co.jp：展望台 09:00–21:45（最後入場 21:15）、
    // 一般＋特別屋外套票成人 ¥1,500、入場時間預約制；堺筋線惠美須町站 3 號出口步行 3 分。
    id: 'kansai-tsutenkaku',
    name: '通天閣（新世界展望塔）',
    nearestStation: '惠美須町站（大阪地鐵堺筋線）',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '景點',
    lat: 34.6525,
    lng: 135.5063,
    stayMinutes: 60,
    openHours: '09:00 - 21:45（最後入場 21:15）',
    summary: '新世界的地標展望塔，摸摸幸福之神比利肯的腳底，傍晚燈亮後最有大阪味，周邊串炸店一整排。',
    tips: '入場時間預約制，傍晚時段容易售完，先在官方線上買票選時段；展望台套票成人 ¥1,500',
    estimatedCostTwd: 300,
    tags: ['展望台', '夜景', '新世界'],
    localName: '通天閣',
    localAddress: '大阪府大阪市浪速区恵美須東1-18-6',
    checkedAt: '2026-12-25'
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
    tags: ['歷史', '賞櫻', '長輩好走']
  },
  {
    // 2026-12-25 查官方 osakamushis.jp：09:30–17:00（入館至閉館前 30 分）、
    // 週二休館（假日順延）、年末年始 12/28–1/4 休、常設展成人 ¥600；
    // 谷町線／中央線谷町四丁目站 2・9 號出口，就在大阪城公園西南側。
    id: 'kansai-osaka-history-museum',
    name: '大阪歷史博物館',
    nearestStation: '谷町四丁目站（大阪地鐵谷町線／中央線）',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化體驗',
    lat: 34.6819,
    lng: 135.5208,
    stayMinutes: 90,
    openHours: '09:30 - 17:00（入館至 16:30，週二休館）',
    summary: '難波宮遺址上的高層博物館，從古代宮殿復原一路看到近代大阪街道，10 樓還能俯瞰大阪城。',
    tips: '週二休館（遇假日順延隔天），年末年始 12/28–1/4 休；常設展成人 ¥600，和大阪城同一天串最順',
    estimatedCostTwd: 120,
    tags: ['博物館', '歷史', '雨天室內'],
    localName: '大阪歴史博物館',
    localAddress: '大阪府大阪市中央区大手前4-1-32',
    checkedAt: '2026-12-25'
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
    id: 'kansai-kinkakuji',
    name: '金閣寺（鹿苑寺）',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 35.0394,
    lng: 135.7292,
    stayMinutes: 60,
    openHours: '09:00 - 17:00',
    summary: '金箔舍利殿倒映鏡湖池，京都經典畫面，開門就到人最少。',
    estimatedCostTwd: 200,
    tags: ['世界遺產', '京都', '寺廟', '賞楓'],
    localName: '金閣寺（鹿苑寺）',
    localAddress: '京都府京都市北区金閣寺町1',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-ginkakuji',
    name: '銀閣寺（慈照寺）',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 35.027,
    lng: 135.7982,
    stayMinutes: 60,
    openHours: '09:00 - 16:30',
    summary: '銀閣與沙庭，沿哲學之道散步接南禪寺剛好。冬季 9:00–16:30，3–11月至 17:00。',
    estimatedCostTwd: 200,
    tags: ['世界遺產', '京都', '寺廟', '哲學之道'],
    localName: '銀閣寺（慈照寺）',
    localAddress: '京都府京都市左京区銀閣寺町2',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-nijo-castle',
    name: '二條城',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 35.0142,
    lng: 135.7482,
    stayMinutes: 120,
    openHours: '08:45 - 17:00',
    summary: '德川幕府京都據點，二之丸御殿鶯鳴地板必看，16:00 停止入場。',
    estimatedCostTwd: 500,
    tags: ['世界遺產', '京都', '城堡'],
    localName: '元離宮二条城',
    localAddress: '京都府京都市中京区二条城町541',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-sanjusangendo',
    name: '三十三間堂',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 34.9883,
    lng: 135.7717,
    stayMinutes: 60,
    openHours: '09:00 - 16:00',
    summary: '1001 尊千手觀音一字排開，雨天也好排。冬季 9:00–16:00，夏季至 17:00。',
    estimatedCostTwd: 250,
    tags: ['京都', '寺廟', '雨天室內'],
    localName: '三十三間堂（蓮華王院）',
    localAddress: '京都府京都市東山区三十三間堂廻り町657',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-heian-jingu',
    name: '平安神宮',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 35.0156,
    lng: 135.7823,
    stayMinutes: 60,
    openHours: '06:00 - 18:00',
    summary: '朱紅大鳥居與神苑庭園，岡崎一帶散步順路。神苑另收費。',
    estimatedCostTwd: 0,
    tags: ['京都', '神社', '庭園'],
    localName: '平安神宮',
    localAddress: '京都府京都市左京区岡崎西天王町97',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-yasaka',
    name: '八坂神社',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 35.0037,
    lng: 135.7785,
    stayMinutes: 45,
    openHours: '00:00 - 23:59',
    summary: '祇園地標，24 小時可參拜，晚上舞殿燈籠最美。',
    estimatedCostTwd: 0,
    tags: ['京都', '神社', '祇園', '夜景'],
    localName: '八坂神社',
    localAddress: '京都府京都市東山区祇園町北側625',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-kitano-ijinkan',
    name: '神戶北野異人館街',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 34.7013,
    lng: 135.1905,
    stayMinutes: 120,
    openHours: '09:00 - 17:00',
    summary: '山坡洋樓街區，風見雞館與萌黃館雙館券 ¥800，穿好走的鞋。',
    estimatedCostTwd: 300,
    tags: ['神戶', '洋樓', '拍照'],
    localName: '北野異人館街',
    localAddress: '兵庫県神戸市中央区北野町3-13-3',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-nankinmachi',
    name: '神戶南京町（中華街）',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '景點',
    lat: 34.6889,
    lng: 135.1889,
    stayMinutes: 60,
    openHours: '10:00 - 21:00',
    summary: '中華街邊走邊吃，必吃 1915 年開業的老祥記豚饅頭（一口豬肉包）；尖峰人多，順逛元町商店街。',
    tips: '老祥記週一公休（遇假日改隔天），賣完為止，常排隊',
    estimatedCostTwd: 300,
    tags: ['神戶', '中華街', '小吃'],
    localName: '南京町',
    localAddress: '兵庫県神戸市中央区栄町通1-3-18',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-ikuta-jinja',
    name: '生田神社',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 34.6956,
    lng: 135.1939,
    stayMinutes: 45,
    openHours: '07:00 - 17:00',
    summary: '三宮市中心神社，逛街順路參拜。',
    estimatedCostTwd: 0,
    tags: ['神戶', '神社', '三宮'],
    localName: '生田神社',
    localAddress: '兵庫県神戸市中央区下山手通1-2-1',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-arima-onsen',
    name: '有馬溫泉（金之湯・銀之湯）',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化體驗',
    lat: 34.7975,
    lng: 135.2478,
    stayMinutes: 180,
    openHours: '08:00 - 22:00',
    summary: '金泉銀泉兩座公共浴場，半日剛好；金之湯第2、4週二休，銀之湯第1、3週二休。',
    estimatedCostTwd: 400,
    tags: ['神戶', '溫泉', '有馬'],
    localName: '有馬温泉 金の湯',
    localAddress: '兵庫県神戸市北区有馬町833',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-himeji-castle',
    name: '姬路城',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 34.8394,
    lng: 134.6939,
    stayMinutes: 180,
    openHours: '09:00 - 17:00',
    summary: '白色大天守，16:00 停止入城，櫻花季最美；從神戶大阪一日遊。',
    estimatedCostTwd: 1000,
    tags: ['姬路', '城堡', '世界遺產', '賞櫻'],
    localName: '姫路城',
    localAddress: '兵庫県姫路市本町68',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-nunobiki-herb',
    name: '神戶布引香草園／纜車',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '景點',
    lat: 34.7119,
    lng: 135.1969,
    stayMinutes: 150,
    openHours: '09:30 - 17:00',
    summary: '搭纜車上山看港景與香草花園，來回含入園 ¥2,500；冬季檢修約 1 月下旬至 2 月中停駛。',
    estimatedCostTwd: 1000,
    tags: ['神戶', '纜車', '花園', '夜景'],
    localName: '神戸布引ハーブ園／ロープウェイ',
    localAddress: '兵庫県神戸市中央区北野町1-4-3',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-harborland-umie',
    name: '神戶臨海樂園 umie・MOSAIC',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '美食商圈',
    lat: 34.6828,
    lng: 135.1848,
    stayMinutes: 120,
    openHours: '10:00 - 20:00',
    summary: '港邊商場與海景餐廳，雨天好逛，黃昏看港塔夜景。',
    estimatedCostTwd: 500,
    tags: ['神戶', '購物', '雨天室內', '夜景'],
    localName: '神戸ハーバーランド umie',
    localAddress: '兵庫県神戸市中央区東川崎町1-7-2',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-anpanman-museum',
    name: '神戶麵包超人兒童博物館',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '景點',
    lat: 34.6805,
    lng: 135.1836,
    stayMinutes: 180,
    openHours: '10:00 - 17:00',
    summary: '親子首選，門票 ¥2,000–2,500 需事先買日時指定票；1 樓商場免費。',
    estimatedCostTwd: 900,
    tags: ['神戶', '親子', '雨天室內'],
    localName: '神戸アンパンマンこどもミュージアム＆モール',
    localAddress: '兵庫県神戸市中央区東川崎町1-6-2',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-mosaic-ferris',
    name: 'MOSAIC 馬賽克摩天輪',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '景點',
    lat: 34.6817,
    lng: 135.1844,
    stayMinutes: 30,
    openHours: '10:00 - 22:00',
    summary: '港邊摩天輪一圈約 10 分鐘，¥800，夜景最浪漫。',
    estimatedCostTwd: 350,
    tags: ['神戶', '摩天輪', '夜景'],
    localName: '神戸ハーバーランド大観覧車',
    localAddress: '兵庫県神戸市中央区東川崎町1-6-1',
    checkedAt: '2026-12-22'
  },
  {
    id: 'kansai-kobe-city-museum',
    name: '神戶市立博物館',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    category: '文化古蹟',
    lat: 34.6906,
    lng: 135.1925,
    stayMinutes: 90,
    openHours: '09:30 - 17:30',
    summary: '舊居留地洋樓博物館，雨天備案，先查展覽檔期；週一休館。',
    estimatedCostTwd: 300,
    tags: ['神戶', '博物館', '雨天室內'],
    localName: '神戸市立博物館',
    localAddress: '兵庫県神戸市中央区京町24',
    checkedAt: '2026-12-22'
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
    tags: ['必訪', '長輩好走', '京都', '賞櫻', '賞楓']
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
    tags: ['親子', '世界遺產', '長輩好走']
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
    // Skyliner 在成田機場航廈站搭、京成上野站下（京成電鐵官方路線，2026-12-22 查證）
    nearestStation: '成田機場站（京成電鐵）',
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
    nearestStation: '淺草站（東京地鐵銀座線）',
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
    tags: ['必訪', '小吃', '長輩好走', '寺廟', '賞櫻']
  },
  // 淺草逛吃補充（2026-12-23 查證，來源 threads @kaelovejill；小吃/伴手禮歸景點不當正餐）
  { id: 'tokyo-asakusa-menchi', name: '淺草炸肉餅（浅草メンチ）', nearestStation: '淺草站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.712876, lng: 139.796063, stayMinutes: 30, openHours: '10:00 - 19:00（售完為止）', summary: '傳法院通現炸肉餅，肉汁很誇張，淺草邊走邊吃的代表，1 個 ¥400。', tips: '假日排隊長；加和芥末更對味', estimatedCostTwd: 85, tags: ['淺草', '小吃', '排隊名店'] },
  { id: 'tokyo-asakusa-unana', name: '淺草鰻魚飯糰（浅草うなな）', nearestStation: '淺草站（つくばエクスプレス）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.71473, lng: 139.794442, stayMinutes: 30, openHours: '平日 09:00 - 17:30；週末假日 09:00 - 18:30', summary: '國產鰻魚烤飯糰專門店，花屋敷旁邊，拿著邊走邊吃剛好。', tips: '也有鰻重；售完可能提早打烊', estimatedCostTwd: 200, tags: ['淺草', '小吃', '鰻魚'] },
  { id: 'tokyo-suzukien', name: '壽壽喜園淺草本店（抹茶冰淇淋）', nearestStation: '淺草站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.7156, lng: 139.7936, stayMinutes: 30, openHours: '11:00 - 17:00（不定休）', summary: '1848 年茶屋的抹茶冰淇淋，濃度分 7 級，最濃的 No.7 是招牌。', tips: 'No.7 單杯 ¥800、其他 ¥550；出發前看官方 SNS 有沒有臨時休', estimatedCostTwd: 170, tags: ['淺草', '甜點', '抹茶'] },
  { id: 'tokyo-asakusa-culture-center', name: '淺草文化觀光中心 8F 展望台', nearestStation: '淺草站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.710695, lng: 139.796556, stayMinutes: 30, openHours: '09:00 - 22:00（8F 展望台）', summary: '雷門正對面免費展望台，仲見世通、淺草寺、晴空塔一次看完，夜景也開到 22:00。', tips: '免費；維修可能休館', estimatedCostTwd: 0, tags: ['淺草', '免費', '展望台', '夜景'] },
  { id: 'tokyo-yoroshi', name: 'よろし化粧堂（365 生日護手霜）', nearestStation: '淺草站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.7116, lng: 139.7960, stayMinutes: 30, openHours: '09:30 - 18:00', summary: '366 種日期圖案的護手霜，挑對方生日那天送人超有心，1 條 ¥1,100。', tips: '本店在淺草 1-18-2；仲見世店時間略不同', estimatedCostTwd: 230, tags: ['淺草', '伴手禮', '購物'] },
  { id: 'tokyo-izumiya', name: '和泉屋仲見世店（貓咪仙貝）', nearestStation: '淺草站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.712637, lng: 139.79658, stayMinutes: 20, openHours: '11:00 - 18:30（週四公休）', summary: '手燒仙貝老店，貓臉造型仙貝是招牌伴手禮，口味很多。', tips: '週四公休；時間可能調整，出發前確認', estimatedCostTwd: 150, tags: ['淺草', '伴手禮', '購物'] },
  { id: 'tokyo-kibikoya', name: '吉備子屋淺草店（招福桃鈴）', nearestStation: '淺草站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.7127, lng: 139.7964, stayMinutes: 20, openHours: '09:30 - 16:30', summary: '手工桃鈴專門店，每顆造型不同，掛包包當幸運小物。', tips: '地址淺草 1-37-2；手工製作數量有限', estimatedCostTwd: 400, tags: ['淺草', '伴手禮', '購物'] },
  { id: 'tokyo-hikan-inari', name: '被官稻荷神社（狐狸御守）', nearestStation: '淺草站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '文化古蹟', lat: 35.7153, lng: 139.7975, stayMinutes: 20, openHours: '境內全天；御守於淺草神社社務所 09:00 - 16:00', summary: '淺草神社境內的稻荷小社，狐狸御守和狐尾御守很受歡迎，主求出世就職。', tips: '自己的社務所只開每月 1、15 日；平常去淺草神社社務所買', estimatedCostTwd: 170, tags: ['淺草', '神社', '御守'] },
  {
    id: 'tokyo-skytree',
    name: '東京晴空塔與 Solamachi 商場',
    nearestStation: '押上（晴空塔前）站（東京地鐵半藏門線）',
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
    nearestStation: '上野站（JR 山手線）',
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
    nearestStation: '築地站（東京地鐵日比谷線）',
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
    tags: ['美食', '購物', '長輩好走']
  },
  {
    id: 'tokyo-shibuya',
    name: '澀谷 SKY 展望台與商圈',
    nearestStation: '澀谷站（JR 山手線）',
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
    nearestStation: '原宿站（JR 山手線）',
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
    tags: ['購物', '歷史', '長輩好走']
  },
  {
    id: 'tokyo-shinjuku',
    name: '新宿商圈・歌舞伎町與百貨群',
    nearestStation: '新宿站（JR 山手線）',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '美食商圈',
    lat: 35.6938,
    lng: 139.7034,
    stayMinutes: 150,
    openHours: '11:00 - 21:00（百貨購物，餐廳至 22:30）',
    summary: '伊勢丹、LUMINE 與電器旗艦店最齊全的東京西側購物娛樂核心。東口年輕品牌逛 LUMINE EST，南口 LUMINE 1／2，新南口質感選物與餐飲逛 NEWoMan。',
    estimatedCostTwd: 1200,
    tags: ['購物', '美食', '夜景']
  },
  {
    id: 'tokyo-disney',
    name: '東京迪士尼度假區（陸地／海洋）',
    nearestStation: '舞濱站（JR 京葉線）',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '景點',
    lat: 35.6329,
    lng: 139.8804,
    stayMinutes: 450,
    openHours: '09:00 - 21:00',
    summary: '陸地和海洋選一邊玩一整天就好，搭 JR 京葉線到舞濱站，陸地走路約 7 分鐘，海洋再轉迪士尼度假區線。',
    // 2026-12-23 查東京迪士尼度假區官方 DPA 與交通頁：美女與野獸 ¥2,500／人，
    // 入園後用官方 App 購買、數量有限；舞濱站步行至陸地約 7 分鐘，海洋轉度假區線。
    tips: '開園前 30 分到入口排隊；去陸地先搶美女與野獸的 DPA（迪士尼尊享卡），入園後在官方 App 買，¥2,500／人，數量有限賣完就沒了，先把 App 和 MyDisney 帳號弄好。午晚餐在園內，想坐下來吃先預約優先入席餐廳（用餐日前 1 個月日本時間 10:00 開放），沒訂到用 App 行動點餐。待到閉園看夜間遊行與煙火，提早卡位，煙火看當日公告與天候。',
    estimatedCostTwd: 2400,
    tags: ['主題樂園', '親子', '必訪'],
    checkedAt: '2026-12-23',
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

  {
    id: 'tokyo-enoshima',
    name: '江之島',
    nearestStation: '片瀨江之島站（小田急江之島線）',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '海景散步',
    lat: 35.2997,
    lng: 139.4803,
    stayMinutes: 180,
    openHours: '島上全天開放（シーキャンドル 09:00 - 20:00）',
    summary: '湘南海島，江島神社、展望燈台走到最裡面的岩屋約 3 小時，常跟鎌倉排同一天，東京出發搭車約 1.5 小時。',
    tips: '冬天約 16:30 日落；想看富士山早上 8–10 點機率最高',
    estimatedCostTwd: 800,
    tags: ['海景', '神社', '一日遊'],
    checkedAt: '2026-12-14'
  },
  {
    id: 'tokyo-yokohama',
    name: '橫濱港未來',
    nearestStation: '港未來站（港未來線）',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '海景散步',
    lat: 35.4623,
    lng: 139.6322,
    stayMinutes: 240,
    openHours: '商場多為 11:00 - 20:00',
    summary: '港灣夜景、紅磚倉庫與纜車，橫濱站有寶可夢中心，適合排半天到一天。',
    estimatedCostTwd: 1000,
    tags: ['夜景', '購物', '海景'],
    checkedAt: '2026-12-14'
  },
  {
    id: 'tokyo-ikebukuro',
    name: '池袋商圈',
    nearestStation: '池袋站（JR 山手線）',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '美食商圈',
    lat: 35.7295,
    lng: 139.7109,
    stayMinutes: 240,
    openHours: '10:00 - 21:00（依店家）',
    summary: 'Sunshine City、動漫與扭蛋天堂，跟新宿同一天會逛不完，建議拆開各排一天。',
    estimatedCostTwd: 1200,
    tags: ['購物', '動漫', '美食'],
    checkedAt: '2026-12-14'
  },
  {
    id: 'tokyo-akihabara',
    name: '秋葉原',
    nearestStation: '秋葉原站（JR 山手線）',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '美食商圈',
    lat: 35.6984,
    lng: 139.7731,
    stayMinutes: 240,
    openHours: '10:00 - 20:00（依店家）',
    summary: '電器、動漫與卡牌聖地，認真逛可以到打烊，跟東京車站排同一天很順。',
    estimatedCostTwd: 1200,
    tags: ['動漫', '購物', '電器'],
    checkedAt: '2026-12-14'
  },
  {
    id: 'tokyo-teamlab-planets',
    name: '豐洲 teamLab Planets',
    nearestStation: '新豐洲站（百合海鷗線）',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '景點',
    lat: 35.649,
    lng: 139.7899,
    stayMinutes: 150,
    openHours: '08:00 - 22:00（最終入場 21:00）',
    summary: '赤腳涉水的沉浸式美術館，現場不售票，要先買指定時段的票。',
    tips: '現場不售票，務必先訂票；會涉水到膝蓋，穿可捲起的褲子',
    estimatedCostTwd: 900,
    tags: ['美術館', '必訪', '雨天室內'],
    checkedAt: '2026-12-14'
  },
  {
    id: 'tokyo-station',
    name: '東京車站・一番街',
    nearestStation: '東京站（JR 山手線）',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '美食商圈',
    lat: 35.6812,
    lng: 139.7671,
    stayMinutes: 120,
    openHours: '一番街 10:00 - 20:30',
    summary: '伴手禮與拉麵街集中地，丸之內紅磚站舍也好拍，買伴手禮成田機場也多半有。',
    estimatedCostTwd: 800,
    tags: ['購物', '美食', '伴手禮'],
    checkedAt: '2026-12-14'
  },
  {
    id: 'tokyo-tower',
    name: '東京鐵塔',
    nearestStation: '赤羽橋站（都營大江戶線）',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '景點',
    lat: 35.6586,
    lng: 139.7454,
    stayMinutes: 120,
    openHours: '09:00 - 23:00（最終入場 22:30）',
    summary: '經典紅白鐵塔，夜景與點燈最美，六本木一帶順遊。',
    estimatedCostTwd: 600,
    tags: ['夜景', '地標', '必訪'],
    checkedAt: '2026-12-14'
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
    stayMinutes: 60,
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
    // 從松山進出（高松進、松山出）時的機場站；座標 OSM 松山空港 aerodrome，2026-12-23 查
    id: 'shikoku-matsuyama-airport',
    name: '松山機場（MYJ）',
    cityId: 'shikoku',
    cityName: '四國',
    country: '日本',
    category: '交通樞紐',
    lat: 33.8273,
    lng: 132.7013,
    stayMinutes: 60,
    openHours: '',
    summary: '愛媛縣門戶，機場利木津巴士直達 JR 松山站與道後溫泉。',
    estimatedCostTwd: 220,
    tags: ['機場', '利木津巴士'],
    checkedAt: '2026-12-23'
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
    tags: ['長輩好走', '日式庭園', '高松', '賞櫻', '賞楓']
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
    tags: ['購物', '美食', '長輩好走']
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
    tags: ['海景', '必訪', '長輩好走']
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
    tags: ['長輩好走', '秘境', '必訪']
  },
  {
    id: 'shikoku-dogo-onsen',
    name: '松山道後溫泉本館與商店街',
    cityId: 'shikoku',
    cityName: '四國',
    country: '日本',
    category: '文化體驗',
    lat: 33.8521,
    lng: 132.7864,
    stayMinutes: 180,
    openHours: '06:00 - 23:00',
    summary: '日本最古老溫泉之一，周邊溫泉旅館與平坦商店街非常適合孝親慢旅。',
    estimatedCostTwd: 1500,
    tags: ['溫泉', '長輩好走', '購物'],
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
    tags: ['纜車', '古城', '長輩好走']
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
    stayMinutes: 60,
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
    tags: ['海景', '咖啡廳', '長輩好走']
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
    tags: ['親子', '必訪', '長輩好走'],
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
  {
    id: 'okinawa-ashibinaa',
    name: '沖繩 Outlet Mall Ashibinaa',
    nearestStation: 'アウトレットモールあしびなー前巴士站（95 號／TK02）',
    cityId: 'okinawa',
    cityName: '沖繩',
    country: '日本',
    category: '美食商圈',
    lat: 26.1591,
    lng: 127.6576,
    stayMinutes: 150,
    openHours: '10:00 - 20:00（年中無休，餐廳依各店）',
    summary: '日本最南端的 outlet，離那霸機場最近的大型購物點，排抵達日或回程日順路逛剛好。',
    tips: '機場搭 95 號巴士約 18 分直達；回機場末班 95 號 20:32、TK02 平日 19:57，逛到打烊別錯過',
    estimatedCostTwd: 1500,
    tags: ['購物', 'outlet', '親子'],
    localName: '沖縄アウトレットモール あしびなー',
    localAddress: '沖縄県豊見城市豊崎1-188',
    checkedAt: '2026-12-26'
  },
  // ==================== 韓國・濟州島 ====================
  // 座標於 2026-12-13 以 OpenStreetMap 查證
  {
    id: 'jeju-airport', name: '濟州國際機場', cityId: 'jeju', cityName: '濟州島', country: '韓國',
    category: '交通樞紐', lat: 33.5071, lng: 126.4916, stayMinutes: 60,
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
    estimatedCostTwd: 60, tags: ['瀑布', '長輩好走']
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
  { id: 'seoul-tosokchon', name: '土俗村蔘雞湯', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '知名餐廳', lat: 37.5777, lng: 126.9715, stayMinutes: 75, openHours: '10:00 - 22:00', summary: '景福宮旁韓屋蔘雞湯名店，整隻童子雞燉人蔘糯米。', estimatedCostTwd: 450, tags: ['午餐', '晚餐', '長輩好走'] },
  { id: 'seoul-gwangjang-food', name: '廣藏市場', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '知名餐廳', lat: 37.5698, lng: 127.0007, stayMinutes: 90, openHours: '09:00 - 23:00', summary: '綠豆煎餅、麻藥飯捲、生拌牛肉，首爾最有名的傳統市場美食。', estimatedCostTwd: 400, tags: ['早餐', '午餐', '在地'] },
  { id: 'kansai-ichiran-dotonbori', name: '一蘭拉麵 道頓堀店', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.6684, lng: 135.5032, stayMinutes: 60, openHours: '24 小時', summary: '道頓堀河邊的豚骨拉麵名店，一人一格座位。', estimatedCostTwd: 280, tags: ['午餐', '晚餐'] },
  { id: 'kansai-komeda-namba', name: '客美多咖啡 難波CITY店', nearestStation: '難波站（南海電鐵）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.6632, lng: 135.5026, stayMinutes: 60, openHours: '07:00 - 22:00', summary: '南海難波站樓下，11:00 前點咖啡送吐司的晨間套餐，趕車前吃早餐最順。', estimatedCostTwd: 200, tags: ['早餐', '咖啡'] },
  { id: 'kansai-imai', name: '道頓堀今井 本店', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.6687, lng: 135.5027, stayMinutes: 60, openHours: '11:00 - 21:30', summary: '1946 年創業的烏龍麵老店，招牌狐狸烏龍麵。', estimatedCostTwd: 350, tags: ['午餐', '晚餐', '長輩好走'] },
  { id: 'kansai-kuromon-food', name: '黑門市場', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.6637, lng: 135.5069, stayMinutes: 90, openHours: '08:00 - 18:00', summary: '大阪廚房，海鮮、和牛串與水果現吃現買。', estimatedCostTwd: 600, tags: ['早餐', '午餐'] },
  { id: 'tokyo-ichiran-shinjuku', name: '一蘭拉麵 新宿店', nearestStation: '新宿三丁目站（東京地鐵丸之內線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.6906, lng: 139.7028, stayMinutes: 60, openHours: '24 小時', summary: '新宿豚骨拉麵名店，逛街後宵夜也方便。', estimatedCostTwd: 280, tags: ['午餐', '晚餐'] },
  { id: 'tokyo-tsukiji-food', name: '築地場外市場', nearestStation: '築地站（東京地鐵日比谷線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.6654, lng: 139.7705, stayMinutes: 90, openHours: '05:00 - 14:00', summary: '玉子燒、海鮮丼與壽司老店集中，早餐最熱鬧。', estimatedCostTwd: 700, tags: ['早餐', '午餐'] },
  { id: 'tokyo-sushi-dai', name: '壽司大（豐洲市場）', nearestStation: '市場前站（百合海鷗線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.6445, lng: 139.7821, stayMinutes: 75, openHours: '05:30 - 14:00（週日休）', summary: '豐洲市場排隊壽司名店，主廚套餐性價比高。', estimatedCostTwd: 1100, tags: ['早餐', '午餐'] },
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
  { id: 'tokyo-afuri-ebisu', name: 'AFURI 惠比壽（柚子鹽拉麵）', nearestStation: '惠比壽站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.6467, lng: 139.7105, stayMinutes: 60, openHours: '11:00 起，營業至深夜（湯頭賣完為止）', summary: '惠比壽站旁的柚子鹽拉麵名店，清爽雞湯底，晚餐宵夜都方便。', estimatedCostTwd: 350, tags: ['午餐', '晚餐'] },
  // 淺草今半國際通本店：台東區西淺草3-1-12，11:30–21:30（2026-12-14 查證），座標為查證精確點
  { id: 'tokyo-asakusa-imahan', name: '淺草今半 國際通本店（壽喜燒）', nearestStation: '淺草站（筑波快線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.713964, lng: 139.792054, stayMinutes: 90, openHours: '11:30 - 21:30', summary: '1895 年創業的壽喜燒老店，黑毛和牛壽喜燒與午間套餐都有名。', tips: '午餐常排隊，晚餐建議先訂位', estimatedCostTwd: 1500, tags: ['午餐', '晚餐', '長輩好走'] },
  // 以下同為 2026-12-14 查證補入（官方／VisitKorea／多來源一致；座標標「約」者為街區約略位置）
  // 味贊王鹽烤肉海雲台店：海雲台路608番街46，12:00–23:00（平日15:00–17:00休息），座標約
  { id: 'busan-matchandeul', name: '味贊王鹽烤肉（海雲台）', cityId: 'busan', cityName: '釜山', country: '韓國', category: '知名餐廳', lat: 35.1635, lng: 129.1605, stayMinutes: 90, openHours: '12:00 - 23:00（平日 15:00 - 17:00 休息）', summary: '海雲台厚切熟成豬五花名店，專人代烤，晚餐常排隊。', estimatedCostTwd: 700, tags: ['晚餐', '烤肉'] },
  // 海雲台草梁小麥冷麵：龜南路20，10:00–22:00，座標約
  { id: 'busan-choryang-milmyeon', name: '海雲台草梁小麥冷麵（초량밀면）', cityId: 'busan', cityName: '釜山', country: '韓國', category: '知名餐廳', lat: 35.1628, lng: 129.1600, stayMinutes: 60, openHours: '10:00 - 22:00', summary: '海雲台站旁的釜山小麥冷麵老店，水冷麵與拌冷麵配大蒸餃。', estimatedCostTwd: 300, tags: ['午餐', '晚餐', '在地'] },
  // ── Visit Busan Pass 免費設施（2026-12-21 依 visitbusanpass.com 各設施頁查證；座標為地圖查得位置，同一棟或同一園區的設施錯開幾十公尺（座標完全重疊會被規劃器當成「尚未定位」））──
  // Moving Photo（Umsa）：西區燈塔路9，無人亭 24 小時、店員週一至六 10:30–16:30；Pass 目前為折扣（報紙照 5,000→3,000 韓元）
  { id: 'busan-songdo-moving-photo', name: 'Moving Photo 松島（報紙照・翻頁書）', localName: '움사 무빙포토', localAddress: '부산광역시 서구 등대로 9, 유림스카이오션더퍼스트 106호', cityId: 'busan', cityName: '釜山', country: '韓國', category: '文化體驗', lat: 35.0772, lng: 129.019, stayMinutes: 20, openHours: '無人亭 24 小時（店員 週一至六 10:30 - 16:30）', summary: '松島海邊的自拍報紙照與翻頁書小店，拍完拿著報紙去搭纜車。', tips: 'Visit Busan Pass 目前是折扣（報紙照 5,000→3,000 韓元），2027 年起是否改免費以現場為準', estimatedCostTwd: 120, tags: ['拍照', 'Visit Busan Pass'], checkedAt: '2026-12-21' },
  // 雷射槍 松島店：松島海邊路171 2樓（纜車下站同棟），平日 10:30–21:00、週末 10:00–21:00，Pass 免費 3 場
  { id: 'busan-songdo-laser-arena', name: '雷射槍對戰 Laser Arena（松島店）', localName: '레이저아레나 송도점', localAddress: '부산 서구 송도해변로 171, 2층', cityId: 'busan', cityName: '釜山', country: '韓國', category: '文化體驗', lat: 35.0777, lng: 129.0193, stayMinutes: 40, openHours: '平日 10:30 - 21:00、週末 10:00 - 21:00', summary: '松島海上纜車下站同一棟 2 樓的室內雷射槍對戰，親子朋友都好玩。', tips: 'Visit Busan Pass 免費 3 場', estimatedCostTwd: 400, tags: ['親子', '雨天室內', 'Visit Busan Pass'], checkedAt: '2026-12-21' },
  // ARTE MUSEUM 釜山：影島區海洋路247番街29，10:00–20:00（19:00 最後售票），全年無休
  { id: 'busan-arte-museum', name: 'ARTE MUSEUM 釜山（沉浸式光影展）', localName: '아르떼뮤지엄 부산', localAddress: '부산광역시 영도구 해양로247번길 29', cityId: 'busan', cityName: '釜山', country: '韓國', category: '景點', lat: 35.0865, lng: 129.0759, stayMinutes: 90, openHours: '10:00 - 20:00（19:00 最後售票）', summary: '影島海邊的大型沉浸式數位藝術展，海浪、花園、光影場景都好拍，雨天備案。', tips: 'Visit Busan Pass 免費入場', estimatedCostTwd: 600, tags: ['雨天室內', '拍照', 'Visit Busan Pass'], checkedAt: '2026-12-21' },
  // 海雲台海岸列車 青沙浦站：Pass 送各站上下車券（限當天），只能在尾浦／青沙浦／松亭換票；冬季（11–2 月）09:00–19:00
  { id: 'busan-cheongsapo-beach-train', name: '青沙浦站・海雲台海岸列車', localName: '해운대블루라인파크 청사포정거장', localAddress: '부산 해운대구 청사포로 116', cityId: 'busan', cityName: '釜山', country: '韓國', category: '海景散步', lat: 35.1612, lng: 129.1914, stayMinutes: 60, openHours: '冬季 09:00 - 19:00（3、4、10 月到 19:30；夏季更晚）', summary: '紅白燈塔與小鎌倉平交道所在的漁村小站，搭復古海岸列車沿海開往尾浦。', tips: 'Visit Busan Pass 送「各站上下車券」限當天用，只能在尾浦、青沙浦、松亭換票；假日下午常排隊', estimatedCostTwd: 300, tags: ['海景', '拍照', 'Visit Busan Pass'], checkedAt: '2026-12-21' },
  // BUSAN X the SKY：海雲台區迎月路30 LCT 地標塔，10:00–21:00（20:30 最後入場）
  { id: 'busan-x-the-sky', name: 'BUSAN X the SKY 觀景台', localName: '부산엑스더스카이', localAddress: '부산 해운대구 달맞이길 30 엘시티 랜드마크타워동', cityId: 'busan', cityName: '釜山', country: '韓國', category: '景點', lat: 35.1604, lng: 129.169, stayMinutes: 60, openHours: '10:00 - 21:00（20:30 最後入場）', summary: '釜山最高的 LCT 大樓頂樓觀景台，海雲台海灘與廣安大橋一次看，傍晚看夕陽、入夜看夜景。', tips: 'Visit Busan Pass 免費入場觀景台', estimatedCostTwd: 650, tags: ['夜景', '海景', 'Visit Busan Pass'], checkedAt: '2026-12-21' },
  // CLUB D OASIS：LCT 5–6 樓，11–12 月售票 10:00–20:00，12/1、8、15 清潔日休；Pass 免費 Spa 4 小時（不含水上樂園）
  { id: 'busan-club-d-oasis', name: 'CLUB D OASIS 海景汗蒸幕', localName: '클럽디오아시스', localAddress: '부산광역시 해운대구 달맞이길 30, 5, 6층', cityId: 'busan', cityName: '釜山', country: '韓國', category: '文化體驗', lat: 35.1608, lng: 129.1684, stayMinutes: 150, openHours: '售票 10:00 - 20:00（依季節調整，請看官網）', summary: 'X the SKY 同棟的海景汗蒸幕與戶外露天 Spa，玩一整天後泡著看海放鬆。', tips: 'Visit Busan Pass 免費 Spa 4 小時（汗蒸幕＋戶外 Spa，不含水上樂園）；戶外 Spa 要穿泳衣；12 月有清潔日休館', estimatedCostTwd: 700, tags: ['汗蒸幕', '夜景', 'Visit Busan Pass', '雨天室內'], checkedAt: '2026-12-21' },
  // Skyline Luge 釜山：機張海岸路205，Luge 10:00–18:00（17:15 最後售票）；Pass 免費 Luge 2 次或 Hyfly 1 次二選一
  { id: 'busan-skyline-luge', name: 'Skyline Luge 斜坡滑車（機張）', localName: '스카이라인 루지 부산', localAddress: '부산 기장군 기장읍 기장해안로 205', cityId: 'busan', cityName: '釜山', country: '韓國', category: '景點', lat: 35.1941, lng: 129.2191, stayMinutes: 75, openHours: '斜坡滑車 10:00 - 18:00（17:15 最後售票，每月調整）', summary: '海邊山坡上的無動力斜坡滑車，搭纜椅上山再一路滑下來，大人小孩都愛。', tips: 'Visit Busan Pass 二選一：Luge 2 次或 Hyfly 滑索 1 次', estimatedCostTwd: 590, tags: ['親子', '戶外', 'Visit Busan Pass'], checkedAt: '2026-12-21' },
  // 樂天世界釜山：機張邑東釜山觀光路42，10:00 起售票至閉園前 1 小時（閉園時間依季節）
  { id: 'busan-lotte-world', name: '釜山樂天世界（Lotte World Adventure Busan）', localName: '롯데월드 어드벤처 부산', localAddress: '부산 기장군 기장읍 동부산관광로 42', cityId: 'busan', cityName: '釜山', country: '韓國', category: '景點', lat: 35.1973, lng: 129.2143, stayMinutes: 300, openHours: '10:00 起（閉園時間依季節，請看官網）', summary: '東釜山觀光園區的戶外主題樂園，童話城堡與刺激設施，可加購 Magic Pass 少排隊。', tips: 'Visit Busan Pass 免費一日券；現場可加購 Magic Pass（2 次 15,000、4 次 27,000 韓元）', estimatedCostTwd: 1100, tags: ['親子', '主題樂園', 'Visit Busan Pass'], checkedAt: '2026-12-21' },
  // Running Man 體驗館：釜山鎮區中央大路672 三井塔 10 樓，11:00–20:00（19:00 最後入場）
  { id: 'busan-running-man', name: 'Running Man 體驗館（西面三井塔）', localName: '런닝맨 부산', localAddress: '부산 부산진구 중앙대로 672, 삼정타워 10층', cityId: 'busan', cityName: '釜山', country: '韓國', category: '文化體驗', lat: 35.153, lng: 129.0596, stayMinutes: 75, openHours: '11:00 - 20:00（19:00 最後入場）', summary: '韓綜 Running Man 主題的闖關體驗館，撕名牌、機關關卡，朋友一起玩最熱鬧。', tips: 'Visit Busan Pass 免費入場；週末假日可能提早停止售票', estimatedCostTwd: 500, tags: ['雨天室內', 'Visit Busan Pass'], checkedAt: '2026-12-21' },
  // 雷射槍 三井塔店：三井塔 9 樓 908 號，11:00–22:00，Pass 免費 2 場
  { id: 'busan-samjeong-laser-arena', name: '雷射槍對戰 Laser Arena（西面三井塔店）', localName: '레이저아레나 삼정타워점', localAddress: '부산 부산진구 중앙대로 672, 삼정타워 9층 908호', cityId: 'busan', cityName: '釜山', country: '韓國', category: '文化體驗', lat: 35.1532, lng: 129.0594, stayMinutes: 40, openHours: '11:00 - 22:00', summary: 'Running Man 樓下的雷射槍對戰場，晚上也開，玩完直接在西面吃宵夜。', tips: 'Visit Busan Pass 免費 2 場', estimatedCostTwd: 300, tags: ['雨天室內', '夜間', 'Visit Busan Pass'], checkedAt: '2026-12-21' },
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
  { id: 'shikoku-kadoya-dogo', name: 'かどや 道後椿坂店（鯛魚飯）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 33.8515, lng: 132.7865, stayMinutes: 75, openHours: '11:00 - 15:00、17:00 - 22:00', summary: '道後溫泉旁的宇和島鯛魚飯名店，生鯛魚片拌蛋液醬汁配白飯。', estimatedCostTwd: 600, tags: ['午餐', '晚餐', '長輩好走'] },
  // 姐妹麵條：濟州市港谷南路46，09:00–18:00 週三休（VisitJeju 查證），座標為查證精確點
  { id: 'jeju-jamae-guksu', name: '姐妹麵條（자매국수・黑豬肉湯麵）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '知名餐廳', lat: 33.5168201, lng: 126.5169905, stayMinutes: 60, openHours: '09:00 - 18:00（週三休）', summary: '機場附近梨湖海岸的黑豬肉湯麵名店，湯頭濃郁、肉片大塊。', tips: '週三休息，14:30 - 16:10 午休', estimatedCostTwd: 300, tags: ['早餐', '午餐', '在地'] },
  // 明珍鮑魚：濟州市舊左邑迎日海岸路1282，09:30–20:30 週二休（VISITKOREA／VisitJeju 2026-12-14 查證），座標為查證精確點
  { id: 'jeju-myeongjin', name: '明珍鮑魚（명진전복）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '知名餐廳', lat: 33.532478, lng: 126.850134, stayMinutes: 75, openHours: '09:30 - 20:30（週二休）', summary: '東北海岸鮑魚專門店，鮑魚石鍋飯與鮑魚粥是招牌，窗外就是海。', tips: '週二休息', estimatedCostTwd: 600, tags: ['午餐', '晚餐', '海鮮'] },
  // 通堂拉麵小祿本店：那霸市金城5-4-6，11:00起營業至深夜（Tabelog／ぐるなび 2026-12-14 查證），座標約（小祿站旁）
  { id: 'okinawa-tondo', name: '通堂拉麵（小祿本店）', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.1945, lng: 127.678, stayMinutes: 60, openHours: '11:00 起，營業至深夜', summary: '沖繩拉麵名店，豚骨「男人麵」與鹽味「女人麵」雙招牌，離機場近。', estimatedCostTwd: 300, tags: ['午餐', '晚餐'] },
  // 骨付鳥寄鳥味鳥：高松市兵庫町1-24，17:00–22:00 只賣晚餐、公休日各來源不一（Tabelog 2026-12-14 查證），座標約
  { id: 'shikoku-yoridori', name: '骨付鳥 寄鳥味鳥（高松）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 34.3425, lng: 134.0525, stayMinutes: 75, openHours: '17:00 - 22:00', summary: '高松名物骨付鳥專門店，現烤雞腿配啤酒，只賣晚餐。', tips: '只賣晚餐，公休日出發前確認', estimatedCostTwd: 500, tags: ['晚餐', '在地'] },
  // 京都 10 家 2026-12-19 查證補入（來源：Threads @theshirl3ytang 地點文，
  // 時間／地址逐家對官方站或商家列表核對，衝突處採保守寫法並註明；
  // 咖啡甜點歸「景點」不進正餐池，避免生成把抹茶拿鐵當午餐）
  { id: 'kansai-kyoami-shu', name: '清水京あみ（八ツ橋しゅ泡芙）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '景點', lat: 34.995465, lng: 135.78202, stayMinutes: 30, openHours: '10:00 - 18:00（不定休）', summary: '清水坂上的八橋泡芙專賣，抹茶口味餡量適中，逛清水寺順路買一顆。', estimatedCostTwd: 90, tags: ['甜點', '抹茶', '清水寺'] },
  { id: 'kansai-gokago', name: 'GOKAGO（清水抹茶）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '景點', lat: 34.995655, lng: 135.781852, stayMinutes: 45, openHours: '10:30 - 18:00（不定休）', summary: '清水二年坂一帶的日本茶專門店，現刷抹茶做拿鐵，可選甜度與加料。', tips: '常排隊，尖峰時段預留等待時間', estimatedCostTwd: 180, tags: ['抹茶', '咖啡', '清水寺'] },
  { id: 'kansai-here-kiyomizu', name: 'here Kyoto Kiyomizu（抹茶咖啡）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '景點', lat: 34.996076, lng: 135.780929, stayMinutes: 45, openHours: '08:30 - 18:00（不定休）', summary: '清水一帶開門較早的抹茶咖啡，招牌抹茶冰淇淋與阿法奇朵。', estimatedCostTwd: 220, tags: ['抹茶', '咖啡', '清水寺'] },
  { id: 'kansai-riko-kimono-gion', name: '璃光和服 祇園店', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '文化體驗', lat: 35.000941, lng: 135.776446, stayMinutes: 120, openHours: '09:00 - 18:00（17:30 前返卻）', summary: '祇園的和服租借店，含著裝與髮型方案，換好直接逛花見小路與清水一帶。', tips: '建議事先預約，當日也可租但尖峰要等；17:30 前要返卻', bookingUrl: 'https://booking.rikokimono.com/gion/', estimatedCostTwd: 1500, tags: ['和服', '體驗', '祇園'] },
  { id: 'kansai-sagano-tofu', name: '湯豆腐 嵯峨野', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 35.014429, lng: 135.674443, stayMinutes: 75, openHours: '11:00 - 17:30（L.O. 16:30、不定休）', summary: '嵐山庭院式湯豆腐套餐名店，定食含湯豆腐與湯葉料理，現場依序入座。', tips: '豆腐售完提前結束，午餐尖峰建議提早到', estimatedCostTwd: 950, tags: ['午餐', '嵐山'] },
  { id: 'kansai-arabica-arashiyama', name: '% ARABICA 京都嵐山', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '景點', lat: 35.013542, lng: 135.676437, stayMinutes: 30, openHours: '平日 09:00 - 17:00、週末 09:00 - 18:00（不定休）', summary: '渡月橋旁的咖啡名店，拿鐵配桂川河景，嵐山散步順路一杯。', estimatedCostTwd: 150, tags: ['咖啡', '嵐山', '渡月橋'] },
  { id: 'kansai-mamemono-taiyaki', name: 'まめものとたい焼き 嵐山本店', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '景點', lat: 35.015004, lng: 135.677194, stayMinutes: 30, openHours: '10:00 - 17:00（不定休）', summary: '嵐山昇龍苑內的鯛魚燒專賣，紅豆奶油口味是招牌。', estimatedCostTwd: 80, tags: ['甜點', '鯛魚燒', '嵐山'] },
  { id: 'kansai-ramen-daisenso', name: 'ラーメン大戦争 京都河原町店', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 35.007378, lng: 135.76929, stayMinutes: 60, openHours: '11:00 - 23:00（週五、六至 00:00）', summary: '河原町清爽鰹魚醬油拉麵，叉燒片數可選、免費加半球麵，開到深夜。', tips: '只收現金；部分來源載每日至 00:00，出發前建議確認', estimatedCostTwd: 240, tags: ['午餐', '晚餐', '拉麵'] },
  { id: 'kansai-naruto-taiyaki', name: '鳴門鯛焼本舗 三条寺町店', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '景點', lat: 35.008629, lng: 135.767279, stayMinutes: 30, openHours: '11:00 - 23:00（不定休）', summary: '三條寺町薄皮鯛魚燒專賣，紅豆與地瓜餡現烤，逛河原町順路買。', tips: '信用卡不可、QR 決済可，建議備現金', estimatedCostTwd: 70, tags: ['甜點', '鯛魚燒', '河原町'] },
  { id: 'kansai-sticks-coffee', name: 'STICKS COFFEE 京都押小路', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 35.012318, lng: 135.762962, stayMinutes: 60, openHours: '08:00 - 16:00（不定休）', summary: '烏丸御池一帶的早午餐咖啡，手工香腸與法式吐司有名，適合京都市中心早餐。', tips: '官方時間 08:00 - 16:00，部分來源不同，出發前建議確認', estimatedCostTwd: 360, tags: ['早餐', '午餐', '咖啡'] },
  // 比叡山 2026-12-19 她提供路線、查證後入庫（八瀨纜車冬季停駛要提醒）
  { id: 'kansai-enryakuji', name: '比叡山延曆寺（東塔）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '文化體驗', lat: 35.0704, lng: 135.8408, stayMinutes: 180, openHours: '09:00 - 16:00（巡拜受理至 15:45）', summary: '天台宗總本山、世界遺產。根本中堂有燒了 1200 年的不滅法燈（不能拍照），可以敲鐘祈福。參拜 ¥1,000 是東塔西塔橫川共通券。', tips: '京都八瀨纜車＋索道上山來回約 ¥2,000，冬季 30 分一班、末班早；1/4–3 月中八瀨線冬季停駛，改走滋賀坂本纜車。建議早上首班上山人少', estimatedCostTwd: 600, tags: ['世界遺產', '寺廟', '京都'] },
  // 大阪晚餐池 2026-12-19 查證補入（生成完整天晚餐常因池子太薄空掉）
  { id: 'kansai-mizuno', name: '美津の（道頓堀大阪燒）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.668361, lng: 135.503223, stayMinutes: 90, openHours: '11:00 - 22:00（L.O. 21:00）', summary: '道頓堀大阪燒名店，招牌山芋焼不用麵粉、口感鬆軟。', tips: '不能預約，常排隊；臨時休業出發前確認', estimatedCostTwd: 400, tags: ['午餐', '晚餐'] },
  { id: 'kansai-ajinoya', name: '味乃家 本店（難波大阪燒）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.668052, lng: 135.500954, stayMinutes: 75, openHours: '11:00 - 22:00（週一公休）', summary: '難波巷內大阪燒老店，綜合口味與炒麵都是人氣品項。', tips: '週一公休；現場排隊，有付費快速通關可選', estimatedCostTwd: 400, tags: ['午餐', '晚餐'] },
  { id: 'kansai-chibo', name: '千房 千日前本店（大阪燒）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.665369, lng: 135.503955, stayMinutes: 75, openHours: '11:00 - 23:00（L.O. 22:00）', summary: '千日前大阪燒本店，座位多、開得晚，招牌道頓堀焼份量足。', tips: '可預約，三家大阪燒裡相對好排', estimatedCostTwd: 450, tags: ['午餐', '晚餐'] },
  // 奈良午餐池 2026-12-19 查證補入（奈良日午餐原本無店可排）
  { id: 'kansai-shizuka-nara', name: '志津香 公園店（奈良釜飯）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.684287, lng: 135.836926, stayMinutes: 90, openHours: '平日 11:00 - 15:00、週末 11:00 - 16:00（週二公休）', summary: '奈良公園旁釜飯名店，奈良七種釜飯現點現炊，只賣午餐。', tips: '常排隊，11:00 前到較保險；現炊約 20 分鐘，建議備現金', estimatedCostTwd: 400, tags: ['午餐'] },
  { id: 'kansai-kasuga-ninaijaya', name: '春日荷茶屋（奈良萬葉粥）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.682347, lng: 135.843423, stayMinutes: 60, openHours: '10:30 - 16:30（L.O. 16:00，休業日逐月公告）', summary: '春日大社直營庭園茶屋，萬葉粥清淡養生，逛奈良公園順路午餐。', tips: '休業日逐月公告（多為週二），出發前查官方', estimatedCostTwd: 300, tags: ['午餐', '長輩好走'] },
  // 近郊一日遊當地午餐 2026-12-23 查證（店家官網／Tabelog／HotPepper 營業資訊，座標由地址經國土地理院地址檢索換算，到街廓等級）
  { id: 'kansai-himeji-yamayoshi', name: '炭燒穴子 やま義（姬路站前）', nearestStation: '姬路站（JR）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.829098, lng: 134.692093, stayMinutes: 60, openHours: '11:00 - 20:00（L.O. 19:30）', summary: '姬路站前炭火烤穴子（星鰻）飯，去姬路城前後順路吃。', tips: '週末常排隊，提早到', estimatedCostTwd: 650, tags: ['午餐'] },
  { id: 'kansai-himeji-kappatei', name: '灘菊 かっぱ亭（姬路關東煮）', nearestStation: '山陽姬路站', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.828747, lng: 134.693069, stayMinutes: 60, openHours: '11:30 - 13:30／16:30 - 21:00（週六 11:30 - 21:00、週日至 20:00，週三公休）', summary: '灘菊酒造（1910 年創業）直營居酒屋，薑汁醬油沾著吃的姬路關東煮。', tips: '週三公休；平日午餐只到 13:30', estimatedCostTwd: 320, tags: ['午餐'] },
  { id: 'kansai-arima-tosanjin', name: '蕎麥 土山人 有馬店', nearestStation: '有馬溫泉站（神戶電鐵）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.795753, lng: 135.250015, stayMinutes: 60, openHours: '11:00 - 15:00（L.O. 14:30）／17:00 - 20:00（週三公休）', summary: '1998 年蘆屋創業的蕎麥名店有馬分店，酢橘蕎麥麵清爽，泡完湯順路吃。', tips: '週三公休、偶有週四休；午餐不收預約', estimatedCostTwd: 520, tags: ['午餐'] },
  { id: 'kansai-arima-sojiro', name: '竹中肉店 食事處 惣次郎', nearestStation: '有馬溫泉站（神戶電鐵）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.796642, lng: 135.248276, stayMinutes: 60, openHours: '午餐 11:00 - 15:00（L.O. 14:30，週二、週三公休）', summary: '大正初期創業的神戶牛肉舖直營，和牛丼配有馬山椒，就在金之湯旁邊。', tips: '週二、週三公休；晚餐只收預約', estimatedCostTwd: 540, tags: ['午餐'] },
  { id: 'tokyo-fuji-houtou-fudou', name: 'ほうとう不動 河口湖站前店', nearestStation: '河口湖站（富士山麓電氣鐵道）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.49791, lng: 138.768845, stayMinutes: 60, openHours: '11:00 - 19:00（麵賣完提早收）', summary: '河口湖站對面的餺飥（ほうとう）麵，味噌湯頭燉南瓜野菜。', tips: '賣完就收；公休日官網未載，出發前確認', estimatedCostTwd: 300, tags: ['午餐'] },
  { id: 'tokyo-fuji-kosaku', name: '甲州ほうとう 小作 河口湖店', nearestStation: '河口湖站（富士山麓電氣鐵道）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.496143, lng: 138.757141, stayMinutes: 60, openHours: '11:00 - 20:00（L.O. 19:30）', summary: '1972 年創立的甲州餺飥店，鐵鍋上桌的豬肉、南瓜餺飥，離河口湖站約 1 公里。', estimatedCostTwd: 400, tags: ['午餐'] },
  { id: 'tokyo-enoshima-tobiccho', name: 'しらす問屋 とびっちょ（江之島本店）', nearestStation: '片瀨江之島站（小田急）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.301357, lng: 139.482269, stayMinutes: 60, openHours: '11:00 - 21:00（L.O. 平日 20:00、假日 20:30）', summary: '過橋上島左手邊的吻仔魚（しらす）丼名店，海鮮丼也有。', tips: '1 - 3 月禁漁期沒有生吻仔魚；颱風天可能休', estimatedCostTwd: 400, tags: ['午餐'] },
  // 神戶日午晚餐 2026-12-23 查證（店家官網；座標由地址經國土地理院地址檢索換算，到街廓等級）
  { id: 'kansai-kobe-steakland', name: 'ステーキランド 神戶館（神戶牛鐵板燒）', nearestStation: '三宮站（JR／阪急）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.69278, lng: 135.191666, stayMinutes: 60, openHours: '11:00 - 14:00／17:00 - 21:30（L.O. 20:30）', summary: '三宮站旁鐵板燒，師傅在面前煎神戶牛，午間套餐附沙拉、白飯、味噌湯。', tips: '公休日官網未載，出發前確認；年初假期營業時間縮短', estimatedCostTwd: 750, tags: ['午餐', '晚餐'] },
  { id: 'kansai-kobe-grill-ippei', name: 'グリル一平 三宮店（神戶洋食）', nearestStation: '三ノ宮站（JR）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.696129, lng: 135.194733, stayMinutes: 60, openHours: '11:00 - 15:00（L.O. 14:30）／17:00 - 20:30（L.O. 20:00，週三公休）', summary: '1952 年在新開地開業的神戶洋食店，牛菲力炸排與多蜜醬蛋包飯是招牌。', tips: '週三公休；不收預約，門口抽號碼牌', estimatedCostTwd: 450, tags: ['午餐', '晚餐'] },
  // 鎌倉景點 2026-12-23 查證（各寺社官網：營業時間、費用、交通；座標由地址經國土地理院地址檢索換算）。
  // 停留分鐘官方沒寫，是排程用的估計值
  { id: 'tokyo-kamakura-daibutsu', name: '鎌倉大佛（高德院）', nearestStation: '長谷站（江之電）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '文化古蹟', lat: 35.315609, lng: 139.535278, stayMinutes: 40, openHours: '08:00 - 17:00（4 - 9 月至 17:30，閉門前 15 分最終入場）', summary: '露天青銅大佛，鎌倉代表地標，加 50 円可進大佛胎內參觀。', tips: '長谷站步行約 7 - 10 分；部分區域輪椅需有人協助', estimatedCostTwd: 65, tags: ['必訪', '歷史', '鎌倉'] },
  { id: 'tokyo-kamakura-tsurugaoka', name: '鶴岡八幡宮', nearestStation: '鎌倉站（JR／江之電）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '文化古蹟', lat: 35.324554, lng: 139.554749, stayMinutes: 60, openHours: '06:00 - 20:00', summary: '武家古都鎌倉的中心神社，從鎌倉站沿若宮大路走過來。', tips: '鎌倉站東口步行約 10 分；境內免費參拜', estimatedCostTwd: 0, tags: ['神社', '歷史', '鎌倉'] },
  { id: 'tokyo-kamakura-hasedera', name: '長谷寺（鎌倉）', nearestStation: '長谷站（江之電）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '文化古蹟', lat: 35.312553, lng: 139.53392, stayMinutes: 60, openHours: '08:00 - 17:00（4 - 6 月至 17:30，閉門前 30 分最終入場）', summary: '長谷山坡上的觀音寺，展望台看得到相模灣，跟大佛同一站順路。', tips: '長谷站步行約 5 分', estimatedCostTwd: 85, tags: ['寺廟', '海景', '鎌倉'] },
  { id: 'tokyo-kamakura-hokokuji', name: '報國寺（竹寺）', nearestStation: '鎌倉站（JR）轉巴士', cityId: 'tokyo', cityName: '東京', country: '日本', category: '文化古蹟', lat: 35.320282, lng: 139.56958, stayMinutes: 45, openHours: '09:00 - 16:00（竹庭受理，12/29 - 1/3 休）', summary: '竹林庭園的禪寺，竹林旁茶席可喝抹茶配和菓子。', tips: '鎌倉站東口 4 號站牌搭巴士約 12 分到「浄明寺」再走 3 分；抹茶另加 600 円', estimatedCostTwd: 85, tags: ['寺廟', '庭園', '鎌倉'] },
  // 近郊必吃小點心 2026-12-23 查證（觀光協會、rurubu、三ツ森官網；座標由地址經國土地理院地址檢索換算）
  { id: 'tokyo-enoshima-asahi', name: 'あさひ本店（丸燒章魚仙貝）', nearestStation: '片瀨江之島站（小田急）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.300907, lng: 139.480453, stayMinutes: 30, openHours: '09:00 - 18:00（週四公休，天候不佳休）', summary: '江之島參道上整隻章魚壓成的大片仙貝，邊走邊吃的江之島名物。', tips: '常大排長龍；週四公休', estimatedCostTwd: 110, tags: ['甜點', '小吃', '江之島'] },
  { id: 'tokyo-kamakura-chikaramochi', name: '力餅家（權五郎力餅）', nearestStation: '長谷站（江之電）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.309971, lng: 139.533829, stayMinutes: 20, openHours: '09:00 - 18:00（週三公休、第三個週二休）', summary: '御靈神社參道旁江戶時代創業的老店，紅豆餡包麻糬的權五郎力餅，當天要吃完。', tips: '以外帶為主；週三與第三個週二休', estimatedCostTwd: 160, tags: ['甜點', '老店', '鎌倉'] },
  { id: 'kansai-arima-mitsumori', name: '三ツ森本店（有馬炭酸煎餅）', nearestStation: '有馬溫泉站（神戶電鐵）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '景點', lat: 34.798534, lng: 135.246567, stayMinutes: 20, openHours: '09:00 - 20:00（週六至 21:00）', summary: '明治 40 年（1907）前後開發炭酸煎餅的老舖，店內現烤，可試吃剛出爐的。', tips: '營業時間出自店家彙整網站，出發前確認', estimatedCostTwd: 120, tags: ['甜點', '老店', '有馬'] },
  { id: 'kansai-himeji-iseya-tamatsubaki', name: '伊勢屋本店（玉椿）', nearestStation: '姬路站（JR／山陽）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '景點', lat: 34.8325497, lng: 134.6893242, stayMinutes: 20, openHours: '09:00 - 18:00（元旦以外無休）', summary: '元祿年間創業的和菓子老舖，姬路藩家老河合寸翁命名的求肥菓子「玉椿」，站前往姬路城路上順路買。', tips: '以外帶伴手禮為主', estimatedCostTwd: 100, tags: ['甜點', '老店', '姬路'] },
  { id: 'kansai-nara-nakatanidou', name: '中谷堂（高速搗麻糬・艾草麻糬）', nearestStation: '近鐵奈良站', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '景點', lat: 34.6819254, lng: 135.8288568, stayMinutes: 20, openHours: '10:00 - 19:00（賣完提早打烊，不定休）', summary: '1992 年創業，店門口表演高速搗麻糬，現做艾草紅豆麻糬當場吃最軟。', tips: '不定休，公休日公告在官方 Instagram；只收現金', estimatedCostTwd: 50, tags: ['甜點', '小吃', '奈良'] },
  // 海巡補池 2026-12-19：Threads 搜尋撈候選、逐家查證後入庫（首爾晚餐／沖繩／東京晚餐／四國）
  { id: 'seoul-geumdwaeji', name: '金豬食堂（藥水烤肉）', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '知名餐廳', lat: 37.557141, lng: 127.011812, stayMinutes: 90, openHours: '11:30 - 23:00', summary: '藥水站人氣烤肉名店，五花與梅花肉專人代烤。', tips: '常排隊，建議現場候位；公休出發前確認', estimatedCostTwd: 700, tags: ['午餐', '晚餐', '烤肉'] },
  { id: 'seoul-manjok-jokbal', name: '滿足五香豬腳（市廳店）', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '知名餐廳', lat: 37.563651, lng: 126.976299, stayMinutes: 90, openHours: '平日 11:30 - 22:00、週末 12:00 - 22:00', summary: '市廳旁豬腳名店，五香豬腳附年糕餃子湯，份量適合分食。', tips: '常排隊，尖峰提早到', estimatedCostTwd: 500, tags: ['午餐', '晚餐'] },
  { id: 'seoul-keunkiwajip', name: '大瓦房醬蟹（安國）', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '知名餐廳', lat: 37.578777, lng: 126.985428, stayMinutes: 75, openHours: '11:30 - 21:00（休息 15:00 - 17:30）', summary: '安國醬蟹名店，醬油蟹膏濃郁，價格偏高的一餐。', tips: '週一可能公休，出發前確認；晚餐要早吃', estimatedCostTwd: 1350, tags: ['午餐', '晚餐'] },
  { id: 'seoul-seongsu-gamjatang', name: '松林馬鈴薯湯（聖水）', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '知名餐廳', lat: 37.543045, lng: 127.054459, stayMinutes: 75, openHours: '24 小時', summary: '聖水洞 24 小時馬鈴薯排骨湯，一人份湯飯也有。', tips: '全員到齊才入座', estimatedCostTwd: 300, tags: ['午餐', '晚餐', '一人友善'] },
  { id: 'seoul-solsot-hannam', name: 'SOLSOT 釜飯（漢南店）', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '知名餐廳', lat: 37.537046, lng: 127.001665, stayMinutes: 60, openHours: '11:30 - 21:00（L.O. 20:30）', summary: '漢南洞釜飯專賣，牛排與鯛魚干貝釜飯是招牌。', tips: '下午可能休息，尖峰常候位', estimatedCostTwd: 420, tags: ['午餐', '晚餐'] },
  { id: 'seoul-jojo-kalguksu', name: 'JOJO 蛤蜊刀削麵（聖水店）', cityId: 'seoul', cityName: '首爾', country: '韓國', category: '知名餐廳', lat: 37.545206, lng: 127.056813, stayMinutes: 60, openHours: '10:00 - 21:30（L.O. 21:00）', summary: '聖水蛤蜊刀削麵配海鮮蔥餅，清爽順口。', tips: '尖峰候位長，建議先抽號', estimatedCostTwd: 300, tags: ['午餐', '晚餐', '一人友善'] },
  { id: 'okinawa-junglia', name: 'JUNGLIA 沖繩主題樂園', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '景點', lat: 26.642643, lng: 127.971904, stayMinutes: 300, openHours: '10:00 - 17:00（依日期變動，出發前查官方日曆）', summary: '沖繩北部大型主題樂園，叢林探險設施與表演，全日行程。', tips: '熱門設施需整理券，先裝官方 App；票價出發前確認', estimatedCostTwd: 1800, tags: ['主題樂園', '全日行程', '親子'] },
  { id: 'okinawa-shurijo', name: '首里城公園', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '文化古蹟', lat: 26.217395, lng: 127.718537, stayMinutes: 120, openHours: '08:30 - 18:00（4 - 11 月至 19:00）', summary: '琉球王國王城遺址，正殿已重新公開，紅牆與石門是那霸代表景觀。', tips: '進正殿內部需預約時段票，不另收費', estimatedCostTwd: 220, tags: ['世界遺產', '歷史', '那霸'] },
  { id: 'okinawa-shikinaen', name: '識名園', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '文化古蹟', lat: 26.204425, lng: 127.715335, stayMinutes: 60, openHours: '09:00 - 17:30（4 - 9 月至 18:00，最終入園閉園前 30 分鐘，週三公休）', summary: '琉球王家別邸庭園，池塘與六角堂是招牌，首里城南方約 2 公里，世界遺產。', tips: '週三公休（逢假日改翌日）；最終入園為閉園前 30 分鐘', estimatedCostTwd: 80, tags: ['世界遺產', '庭園', '那霸'] },
  { id: 'okinawa-tamaudun', name: '玉陵', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '文化古蹟', lat: 26.218326, lng: 127.714476, stayMinutes: 45, openHours: '09:00 - 18:00（最終入園 17:30，年中無休）', summary: '第二尚氏王統的石造陵墓，世界遺產，就在首里城對面，順路一起看。', tips: '年中無休；最終入園 17:30', estimatedCostTwd: 60, tags: ['世界遺產', '歷史', '那霸'] },
  { id: 'okinawa-shuri-soba', name: '首里そば', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.21755, lng: 127.72285, stayMinutes: 45, openHours: '11:30 - 14:00（賣完就收，週四、週日公休）', summary: '首里城附近的沖繩麵名店，手打麵配清澈柴魚湯，只賣午餐、賣完就收。', tips: '週四、週日公休；只賣午餐，賣完提早收', estimatedCostTwd: 160, tags: ['沖繩麵', '午餐', '那霸'] },
  { id: 'okinawa-manzamo', name: '万座毛', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '海景散步', lat: 26.505382, lng: 127.850353, stayMinutes: 45, openHours: '08:00 - 19:00（3 - 10 月至 20:00）', summary: '恩納村象鼻岩海景展望，遊步道短程好走，可與琉球村串連。', estimatedCostTwd: 30, tags: ['海景', '展望台'] },
  // 2026-12-23 依 Threads 沖繩冬季攻略線索查證補入（官方營業時間＋OSM 座標）
  { id: 'okinawa-nakijin', name: '今歸仁城跡', localName: '今帰仁城跡', localAddress: '沖縄県国頭郡今帰仁村今泊5101', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '文化古蹟', lat: 26.6922083, lng: 127.9279191, stayMinutes: 90, openHours: '08:00 - 18:00（5 - 8 月至 19:00，最終入場閉場前 30 分鐘，年中無休）', summary: '琉球三山時代北山王城遺址，石牆沿山勢蜿蜒，1 - 2 月寒緋櫻季是賞櫻名所。', tips: '年中無休；城內石階多，穿好走的鞋', estimatedCostTwd: 210, tags: ['世界遺產', '歷史', '賞櫻'], checkedAt: '2026-12-23' },
  { id: 'okinawa-bise-fukugi', name: '備瀨福木林道', localName: '備瀬のフクギ並木', localAddress: '沖縄県国頭郡本部町備瀬', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '自然景觀', lat: 26.7028431, lng: 127.88057, stayMinutes: 60, openHours: '全天開放（住宅區，白天造訪、放低音量）', summary: '美麗海水族館旁的福木綠色隧道，沿聚落散步到備瀨崎看伊江島。', tips: '免費；是居民住宅區，不要進私宅庭院', estimatedCostTwd: 0, tags: ['散步', '海景', '親子'], checkedAt: '2026-12-23' },
  { id: 'okinawa-tsuboya', name: '壺屋陶器街（やちむん通り）', localName: '壺屋やちむん通り', localAddress: '沖縄県那覇市壺屋1丁目', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '美食商圈', lat: 26.2129114, lng: 127.6918066, stayMinutes: 90, openHours: '多數店家 10:00 - 18:00（各店公休不同）', summary: '國際通南側約 400 公尺石板路，窯元與陶器店林立，買風獅爺和器皿的好地方。', tips: '各店營業時間不同，傍晚多半關門，白天去', estimatedCostTwd: 500, tags: ['購物', '陶器', '那霸'], checkedAt: '2026-12-23' },
  { id: 'okinawa-okimu', name: '沖繩縣立博物館・美術館（おきみゅー）', localName: '沖縄県立博物館・美術館', localAddress: '沖縄県那覇市おもろまち3丁目1番1号', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '景點', lat: 26.2271587, lng: 127.6937179, stayMinutes: 120, openHours: '09:00 - 18:00（週五、週六至 20:00，最終入館閉館前 30 分鐘，週一公休）', summary: '那霸新都心的綜合博物館與美術館，自然、歷史、藝術一次看，雨天備案。', tips: '週一公休（逢假日改翌平日）；年末 12/29 - 1/3 休館', estimatedCostTwd: 160, tags: ['博物館', '雨天室內', '那霸'], checkedAt: '2026-12-23' },
  { id: 'okinawa-hamabe-chaya', name: '濱邊茶屋（浜辺の茶屋）', localName: '浜辺の茶屋', localAddress: '沖縄県南城市玉城字玉城2-1', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.133533, lng: 127.78464, stayMinutes: 75, openHours: '08:00 - 18:00（週六、週日至 19:00，年中無休）', summary: '南城海岸邊的元祖海景咖啡，窗外就是海，沖繩世界順路午餐。', tips: '年中無休；假日中午常排隊', estimatedCostTwd: 350, tags: ['午餐', '海景'], checkedAt: '2026-12-23' },
  { id: 'okinawa-itoman-gyomin', name: '糸満漁民食堂', localName: '糸満漁民食堂', localAddress: '沖縄県糸満市西崎町4-17', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.13941, lng: 127.65978, stayMinutes: 75, openHours: '11:30 - 15:00、18:00 - 22:00（週二公休）', summary: '糸滿漁港旁的海鮮食堂，招牌奶油煎魚定食，南部行程的午餐選擇。', tips: '週二公休；不能預約，午餐尖峰要排隊', estimatedCostTwd: 450, tags: ['午餐', '晚餐', '海鮮'], checkedAt: '2026-12-23' },
  { id: 'okinawa-southeast-botanical', name: '東南植物樂園', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '景點', lat: 26.375637, lng: 127.806442, stayMinutes: 90, openHours: '09:30 - 17:00（燈飾期間夜間至 22:00，依日曆）', summary: '沖繩市熱帶植物園，冬季南國燈飾是夜間亮點。', tips: '燈飾為季節限定，出發前查官方日曆', estimatedCostTwd: 550, tags: ['庭園', '夜景', '親子'] },
  { id: 'okinawa-ryukyu-mura', name: '琉球村', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '文化體驗', lat: 26.4295, lng: 127.7753, stayMinutes: 120, openHours: '09:30 - 17:00（最終受付 16:00）', summary: '恩納村琉球傳統村落，每日四場太鼓舞表演與手作體驗。', estimatedCostTwd: 450, tags: ['文化體驗', '親子'] },
  { id: 'okinawa-chanya', name: 'Ramen Chanya（那霸宵夜拉麵）', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.215568, lng: 127.685318, stayMinutes: 45, openHours: '20:00 - 02:00（週五六至 05:00、週日公休）', summary: '牧志深夜蝦湯頭拉麵，20:00 才開門的宵夜型小店。', tips: '宵夜型，20:00 前沒開；出發前確認時間', estimatedCostTwd: 300, tags: ['晚餐', '拉麵'] },
  { id: 'okinawa-motobu-yakiniku', name: '燒肉本部牧場 國際通店', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.2135, lng: 127.6811, stayMinutes: 90, openHours: '11:30 - 22:30（L.O. 21:30，不定休）', summary: '國際通本部牛燒肉，套餐一次吃到多部位。', tips: '可預約，建議先訂位', estimatedCostTwd: 1600, tags: ['午餐', '晚餐', '燒肉'] },
  { id: 'okinawa-buchi', name: '炭火燒肉 Buchi 久茂地店', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.21513, lng: 127.681596, stayMinutes: 90, openHours: '17:00 - 22:00（L.O. 21:30，週三公休）', summary: '久茂地黑毛和牛炭火燒肉，只賣晚餐。', tips: '週三公休；可預約，90 分鐘制', estimatedCostTwd: 850, tags: ['晚餐', '燒肉'] },
  // 2026-12-23 Threads 線索逐家查證補入（官方/地圖營業時間與座標）
  { id: 'okinawa-manmaru', name: '甘味處萬丸（那霸早餐）', localName: '甘味処 万丸 那覇泉崎店', localAddress: '沖縄県那覇市泉崎1-9-7', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.212668, lng: 127.678027, stayMinutes: 45, openHours: '07:00 - 15:00（週六、週日公休）', summary: '泉崎名古屋式早餐，飲料附吐司紅豆泥，本地人排隊的平日早餐店。', tips: '週末公休，平日早上常滿席', estimatedCostTwd: 150, tags: ['早餐', '咖啡', '那霸'], checkedAt: '2026-12-23' },
  { id: 'okinawa-hamaya', name: '浜屋沖繩麵（北谷）', localName: '沖縄そば専門店 浜屋', localAddress: '沖縄県中頭郡北谷町宮城2-99', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.329435, lng: 127.744272, stayMinutes: 45, openHours: '10:00 - 17:30（L.O. 17:00，不定休）', summary: '北谷宮城海岸旁沖繩麵名店，軟骨豬肉入口即化，美國村順路午餐。', tips: '只賣到傍晚，現金售票機點餐', estimatedCostTwd: 220, tags: ['午餐', '沖繩麵'], checkedAt: '2026-12-23' },
  { id: 'okinawa-mochi-tokeshi', name: 'Mochi no Tokeshi（北谷麻糬）', localName: 'おもちのとけし', localAddress: '沖縄県中頭郡北谷町浜川204-1', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '景點', lat: 26.329909, lng: 127.747697, stayMinutes: 30, openHours: '10:00 - 18:00（週三公休）', summary: '北谷浜川和菓子店，現做麻糬與大福，浜屋吃完順路買甜點。', tips: '週三公休，賣完提早收', estimatedCostTwd: 150, tags: ['甜點', '小吃'], checkedAt: '2026-12-23' },
  { id: 'okinawa-blueseal-av', name: 'Blue Seal 美國村店', localName: 'ブルーシール アメリカンビレッジ店', localAddress: '沖縄県中頭郡北谷町美浜9-7', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '景點', lat: 26.3158, lng: 127.7572, stayMinutes: 30, openHours: '11:00 - 21:00', summary: '沖繩代表冰淇淋，美國村店有周邊商品，紅芋與鹽味餅乾口味最受歡迎。', estimatedCostTwd: 160, tags: ['甜點', '冰淇淋'], checkedAt: '2026-12-23' },
  { id: 'okinawa-hamanoya', name: '海鮮料理浜之家（恩納村）', localName: '海鮮料理 浜の家', localAddress: '沖縄県国頭郡恩納村字仲泊2097', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.43581, lng: 127.79225, stayMinutes: 75, openHours: '11:00 - 21:30（L.O. 20:00，年中無休）', summary: '恩納村海鮮食堂，奶油烤整尾魚是招牌，萬座毛順路午晚餐。', tips: '可預約，尖峰常排隊', estimatedCostTwd: 600, tags: ['午餐', '晚餐', '海鮮'], checkedAt: '2026-12-23' },
  { id: 'okinawa-mayonaka', name: '真夜中 Sweets（國際通）', localName: '真夜中スイーツ 国際通り店', localAddress: '沖縄県那覇市久茂地3-29-65', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '景點', lat: 26.215077, lng: 127.684141, stayMinutes: 45, openHours: '10:00 - 01:00', summary: '國際通鬆餅與義式冰淇淋店，開到凌晨一點，晚餐後甜點好去處。', estimatedCostTwd: 350, tags: ['甜點', '那霸'], checkedAt: '2026-12-23' },
  { id: 'okinawa-potama', name: '豬肉蛋飯糰牧志市場店', localName: 'ポーたま 牧志市場店', localAddress: '沖縄県那覇市松尾2-8-35', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.215169, lng: 127.687933, stayMinutes: 30, openHours: '07:00 - 20:00（年中無休）', summary: '沖繩靈魂食物豬肉蛋飯糰，牧志市場旁，早上七點就開，常排隊。', tips: '可手機點餐省排隊', estimatedCostTwd: 150, tags: ['早餐', '午餐', '小吃', '那霸'], checkedAt: '2026-12-23' },
  { id: 'okinawa-nakamoto', name: '中本鮮魚炸物店（奧武島）', localName: '中本鮮魚てんぷら店', localAddress: '沖縄県南城市玉城字奥武9', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.131269, lng: 127.772196, stayMinutes: 40, openHours: '10:30 - 18:00（週四公休，賣完就收）', summary: '奧武島天婦羅名店，水雲與魚天婦羅現炸，南部行程順路小吃。', tips: '週四公休；假日排隊長', estimatedCostTwd: 200, tags: ['午餐', '小吃', '海鮮'], checkedAt: '2026-12-23' },
  { id: 'okinawa-shimaneko', name: 'Gelato Pudding 奧武島島貓布丁', localName: 'GELATOPUDDINGCAFE 奥武島しまねこぷりん', localAddress: '沖縄県南城市玉城奥武232-1', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '景點', lat: 26.127765, lng: 127.772573, stayMinutes: 40, openHours: '10:00 - 17:30（週一至 18:00）', summary: '奧武島生布丁與義式冰淇淋咖啡，貓咪造型布丁，吃完天婦羅來一份。', estimatedCostTwd: 200, tags: ['甜點', '咖啡'], checkedAt: '2026-12-23' },
  { id: 'okinawa-minatogawa', name: '港川外人住宅區', localName: '港川ステイツサイドタウン', localAddress: '沖縄県浦添市港川2丁目', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '美食商圈', lat: 26.2625, lng: 127.7185, stayMinutes: 90, openHours: '多數店家 11:00 - 18:00（各店公休不同，週二、週三休的店多）', summary: '舊美軍宿舍改的文青小店聚落，咖啡、麵包、雜貨散步拍照，離那霸不遠。', tips: '白天去，傍晚多半關門；停車位少', estimatedCostTwd: 400, tags: ['購物', '咖啡', '散步'], checkedAt: '2026-12-23' },
  { id: 'okinawa-torikizoku', name: '鳥貴族安里店', localName: '鳥貴族 安里店', localAddress: '沖縄県那覇市安里9-1', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.21888, lng: 127.695561, stayMinutes: 90, openHours: '17:00 - 01:00', summary: '安里站旁均一價燒鳥居酒屋，晚餐宵夜都方便，價格好抓。', tips: '只賣晚餐，可預約', estimatedCostTwd: 450, tags: ['晚餐', '居酒屋', '那霸'], checkedAt: '2026-12-23' },
  { id: 'okinawa-aw', name: 'A&W 牧港店', localName: 'A&W 牧港店', localAddress: '沖縄県浦添市牧港4-9-1', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.266997, lng: 127.728447, stayMinutes: 60, openHours: '06:00 - 02:00（年中無休）', summary: '沖繩限定美式漢堡老店，牧港店有得來速點餐與親子遊戲區，麥根沙士可續杯。', estimatedCostTwd: 350, tags: ['早餐', '午餐', '晚餐', '親子'], checkedAt: '2026-12-23' },
  { id: 'okinawa-kouri-shrimp', name: '古宇利蝦蝦飯 KOURI SHRIMP', localName: 'KOURI SHRIMP', localAddress: '沖縄県国頭郡今帰仁村古宇利314', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.697027, lng: 128.019684, stayMinutes: 60, openHours: '11:00 - 16:00（無休，臨時休業看官方公告）', summary: '古宇利島蒜香奶油蝦飯名店，看得到古宇利大橋，只賣午餐時段。', tips: '下午四點就關，北部行程午餐排這裡', estimatedCostTwd: 400, tags: ['午餐', '海鮮'], checkedAt: '2026-12-23' },
  { id: 'okinawa-ginji', name: '目利銀次新都心店', localName: '目利きの銀次 新都心店', localAddress: '沖縄県那覇市天久1-9-19', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.230129, lng: 127.69289, stayMinutes: 90, openHours: '17:00 - 23:00（週五、週六至 24:00，週三公休）', summary: '新都心海鮮居酒屋，坐在大酒桶包廂裡吃，生魚片與沖繩料理都齊。', tips: '週三公休；熱門，建議先訂位', estimatedCostTwd: 700, tags: ['晚餐', '居酒屋', '海鮮', '那霸'], checkedAt: '2026-12-23' },
  { id: 'okinawa-miyazato-soba', name: '宮里そば（名護沖繩麵）', localName: '宮里そば', localAddress: '沖縄県名護市宮里1-27-2', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.593978, lng: 127.970713, stayMinutes: 45, openHours: '10:00 - 16:30（週日公休）', summary: '名護在地人排隊的沖繩麵老店，軟骨豬肉麵配吐司是奇妙招牌，北部行程午餐。', tips: '週日公休；只賣到下午，現金點餐', estimatedCostTwd: 200, tags: ['午餐', '沖繩麵'], checkedAt: '2026-12-23' },
  { id: 'okinawa-sinmay', name: 'The Sinmay（今歸仁生黑糖咖啡）', localName: 'THE SINMAY', localAddress: '沖縄県国頭郡今帰仁村玉城292-2', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '景點', lat: 26.6815, lng: 127.9665, stayMinutes: 40, openHours: '10:00 - 16:30（L.O. 16:20，不定休）', summary: '今歸仁咖啡站，現刨生黑糖拿鐵是招牌，美麗海往古宇利島順路停一杯。', tips: '不定休，出發前看官方公告；外帶為主', estimatedCostTwd: 180, tags: ['咖啡', '甜點'], checkedAt: '2026-12-23' },
  { id: 'okinawa-motobu-farm', name: '燒肉本部牧場 本部店', localName: '焼肉もとぶ牧場 もとぶ店', localAddress: '沖縄県国頭郡本部町字大浜881-1', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.657836, lng: 127.885427, stayMinutes: 90, openHours: '11:30 - 15:00、17:00 - 22:00（不定休）', summary: '美麗海水族館附近的本部牛燒肉本店，平日午餐套餐划算，看完水族館來吃。', tips: '午餐套餐平日限定；可預約', estimatedCostTwd: 1200, tags: ['午餐', '晚餐', '燒肉'], checkedAt: '2026-12-23' },
  { id: 'okinawa-camel', name: 'CAMEL 三明治（本部町早餐）', localName: 'CAMEL SANDWICH & SMOOTHIE', localAddress: '沖縄県国頭郡本部町浦崎278-1', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.676507, lng: 127.891187, stayMinutes: 40, openHours: '07:00 - 14:00（不定休）', summary: '本部町早上七點開的三明治果昔店，份量大，去美麗海前先吃早餐。', tips: '只賣到下午；現金付款', estimatedCostTwd: 300, tags: ['早餐', '午餐', '親子'], checkedAt: '2026-12-23' },
  { id: 'okinawa-heart-rock', name: '古宇利島心型岩（ティーヌ浜）', localName: 'ハートロック', localAddress: '沖縄県国頭郡今帰仁村古宇利', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '海景散步', lat: 26.713886, lng: 128.014762, stayMinutes: 45, openHours: '全天開放（天然海灘，白天造訪）', summary: '古宇利島北側蒂努海灘的心型礁岩，退潮時兩岩之間更像愛心，蝦蝦飯順路。', tips: '停車場走下沙灘一段路，穿好走的鞋；退潮比較好拍', estimatedCostTwd: 0, tags: ['海景', '拍照'], checkedAt: '2026-12-23' },
  { id: 'tokyo-bazooka-f', name: '燒肉 Bazooka F 新宿總本店', nearestStation: '新宿西口站（都營大江戶線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.69538, lng: 139.697245, stayMinutes: 90, openHours: '16:00 - 24:00（L.O. 23:00）', summary: '新宿燒肉名店，招牌橫膈膜肉開到深夜。', tips: '可預約，晚餐尖峰先訂位', estimatedCostTwd: 1500, tags: ['晚餐', '燒肉'] },
  { id: 'tokyo-jojoen-soramachi', name: '敘敘苑 晴空塔 Solamachi 店', nearestStation: '押上站（東京地鐵半藏門線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.71004, lng: 139.80946, stayMinutes: 90, openHours: '10:30 - 23:00（L.O. 21:30，不定休）', summary: '晴空塔 30 樓燒肉夜景座位，奢侈一餐的選擇。', tips: '可預約；另加服務費', estimatedCostTwd: 2100, tags: ['午餐', '晚餐', '燒肉'] },
  { id: 'tokyo-kagari-ginza', name: '銀座 篝 本店（雞白湯拉麵）', nearestStation: '銀座站（東京地鐵丸之內線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.671078, lng: 139.761213, stayMinutes: 60, openHours: '11:00 - 21:30（不定休）', summary: '銀座雞白湯拉麵名店，濃厚湯頭配季節蔬菜。', tips: '不能預約，常排隊 20 分鐘以上', estimatedCostTwd: 430, tags: ['午餐', '晚餐', '拉麵'] },
  { id: 'tokyo-imahan-ningyocho', name: '人形町今半 本店（壽喜燒）', nearestStation: '人形町站（東京地鐵日比谷線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.685734, lng: 139.78364, stayMinutes: 90, openHours: '平日 11:00 - 15:00／17:00 - 22:00、週末 11:00 - 22:00', summary: '人形町壽喜燒老店（與淺草今半不同公司），專人桌邊服務。', tips: '強烈建議事先預約', estimatedCostTwd: 2300, tags: ['午餐', '晚餐'] },
  { id: 'tokyo-kiwamiya-shibuya', name: '極味屋 澀谷 Parco 店（漢堡排）', nearestStation: '澀谷站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.661989, lng: 139.698784, stayMinutes: 75, openHours: '平日 11:30 - 23:00、週末 11:00 - 22:30', summary: '澀谷自己煎的漢堡排名店，鐵板現煎配白飯。', tips: '受付截止約平日 21:00／週末 20:30，要提早到排隊', estimatedCostTwd: 450, tags: ['午餐', '晚餐'] },
  { id: 'tokyo-fuji-oishi-park', name: '大石公園（河口湖）', nearestStation: '河口湖自然生活館巴士站（河口湖周遊巴士紅線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.5223, lng: 138.7473, stayMinutes: 60, openHours: '00:00 - 24:00', summary: '河口湖北岸，湖面與富士山同框，薰衣草與掃帚草季節最美；園內河口湖自然生活館的藍莓霜淇淋是必吃名物。', tips: '東京出發單程約 2 小時，建議排一整天富士山行程', estimatedCostTwd: 0, tags: ['富士山', '河口湖', '經典'] },
  { id: 'tokyo-fuji-arakura', name: '新倉山淺間公園（五重塔）', nearestStation: '下吉田站（富士急行線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.5013, lng: 138.8014, stayMinutes: 60, openHours: '00:00 - 24:00', summary: '五重塔配富士山的經典構圖，要爬約 400 階，櫻花季最熱門。', tips: '下吉田站步行約 10 分鐘；早上能見度較好', estimatedCostTwd: 0, tags: ['富士山', '經典', '櫻花'] },
  { id: 'tokyo-fuji-oshino', name: '忍野八海', nearestStation: '忍野八海巴士站（富士急巴士）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.4603, lng: 138.8328, stayMinutes: 60, openHours: '09:00 - 17:00（各池周邊店家不同）', summary: '富士山雪水湧泉的清泉村落，八個池子配茅草屋。', estimatedCostTwd: 0, tags: ['富士山', '村落', '散步'] },
  { id: 'tokyo-fuji-ropeway', name: '富士山全景纜車（天上山）', nearestStation: '遊覽船・纜車入口巴士站（河口湖周遊巴士紅線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.5049, lng: 138.7728, stayMinutes: 60, openHours: '09:00 - 17:00（冬季末班上行 16:20）', summary: '3 分鐘上天上山，河口湖與富士山全景，來回 ¥1,200。', tips: '強風結冰可能停駛；12 月有年度檢修停駛，出發前查官網', estimatedCostTwd: 250, tags: ['富士山', '纜車', '河口湖'] },
  { id: 'tokyo-fuji-iyashi', name: '西湖療癒之里根場', nearestStation: '西湖療癒之里根場巴士站（西湖周遊巴士綠線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.5050, lng: 138.6615, stayMinutes: 60, openHours: '09:30 - 16:30（3–11月至 17:00）', summary: '茅草屋聚落重建的古民家村，門票 ¥500，富士山當背景。', estimatedCostTwd: 105, tags: ['富士山', '古民家', '散步'] },
  { id: 'tokyo-fuji-kawaguchiko-station', name: '河口湖站', nearestStation: '河口湖站（富士急行線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '交通樞紐', lat: 35.4983, lng: 138.7688, stayMinutes: 20, openHours: '00:00 - 24:00', summary: '富士山一日遊的門戶，新宿高速巴士約 1 小時 45 分，站前可拍富士山。', tips: '回程巴士假日易客滿，建議先訂位', estimatedCostTwd: 0, tags: ['富士山', '交通'] },
  { id: 'shikoku-tamamo-park', name: '史跡高松城跡・玉藻公園', cityId: 'shikoku', cityName: '四國', country: '日本', category: '文化古蹟', lat: 34.3503, lng: 134.05162, stayMinutes: 90, openHours: '約 06:00 - 18:00（依季節不同，12/29 - 31 休園）', summary: 'JR 高松站旁海城遺跡，護城河引海水，步行約 5 分鐘。', estimatedCostTwd: 65, tags: ['歷史', '庭園'] },
  { id: 'shikoku-engiya', name: '人情味酒場 Engiya（高松居酒屋）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 34.34552, lng: 134.0491, stayMinutes: 90, openHours: '17:00 - 23:00（不定休）', summary: '高松在地居酒屋，骨付鳥與瀨戶內海鮮，只賣晚餐。', tips: '座位少，熱門時段先訂位；備現金', estimatedCostTwd: 750, tags: ['晚餐'] },
  { id: 'shikoku-yashima', name: '屋島山上（屋島寺・展望台）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '文化古蹟', lat: 34.35792, lng: 134.10125, stayMinutes: 180, openHours: '境內自由參拜（交流館 09:00 - 17:00，週二休）', summary: '高松屋島山上寺院與瀨戶內海展望，半日行程。', tips: '電車屋島站轉接駁巴士上山', estimatedCostTwd: 300, tags: ['歷史', '展望台'] },
  { id: 'shikoku-sugidama-takamatsu', name: '杉玉 JR 高松站店（壽司居酒屋）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 34.35128, lng: 134.04662, stayMinutes: 75, openHours: '11:30 - 14:30／17:00 - 23:00', summary: '高松站直結壽司居酒屋，抵達日或雨天的方便晚餐。', tips: '可預約', estimatedCostTwd: 650, tags: ['午餐', '晚餐'] },
  // 四國多據點補松山池 2026-12-19 查證入庫
  { id: 'shikoku-o-kaido', name: '大街道商店街（松山）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '美食商圈', lat: 33.8388, lng: 132.77, stayMinutes: 75, openHours: '依各店營業時間', summary: '松山最熱鬧的拱廊商店街，逛街吃飯都在這一帶。', estimatedCostTwd: 300, tags: ['購物', '商店街'] },
  { id: 'shikoku-saka-no-ue', name: '坂上之雲博物館', cityId: 'shikoku', cityName: '四國', country: '日本', category: '文化古蹟', lat: 33.84177, lng: 132.76921, stayMinutes: 75, openHours: '09:00 - 18:30（週一休館）', summary: '安藤忠雄設計的文學博物館，松山城下散步順路。', tips: '週一休館，臨時休館查官方月曆', estimatedCostTwd: 110, tags: ['博物館', '歷史', '雨天室內'] },
  { id: 'shikoku-bansuisou', name: '萬翠莊', cityId: 'shikoku', cityName: '四國', country: '日本', category: '文化古蹟', lat: 33.84244, lng: 132.76822, stayMinutes: 50, openHours: '09:00 - 18:00（週一休館）', summary: '松山城下的法式洋館，與坂上之雲博物館步行約 2 分鐘。', tips: '週一休館', estimatedCostTwd: 90, tags: ['歷史', '建築'] },
  { id: 'shikoku-asuka-no-yu', name: '道後溫泉別館 飛鳥乃湯泉', cityId: 'shikoku', cityName: '四國', country: '日本', category: '文化體驗', lat: 33.85227, lng: 132.78467, stayMinutes: 90, openHours: '06:00 - 23:00（最後入館 22:30）', summary: '道後溫泉別館，飛鳥時代風格浴場，泡湯加休憩約 90 分鐘。', estimatedCostTwd: 280, tags: ['溫泉', '長輩好走', '雨天室內'] },
  { id: 'shikoku-isaniwa', name: '伊佐爾波神社', cityId: 'shikoku', cityName: '四國', country: '日本', category: '文化古蹟', lat: 33.85066, lng: 132.78892, stayMinutes: 40, openHours: '06:00 - 18:00（朱印至 17:00）', summary: '道後溫泉旁的朱紅神社，登 135 階石段俯瞰溫泉街。', tips: '石段較陡，長輩量力而為', estimatedCostTwd: 0, tags: ['神社', '歷史'] },
  { id: 'shikoku-goshiki', name: '五志喜（松山鯛魚麵線）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 33.83813, lng: 132.76869, stayMinutes: 80, openHours: '11:00 - 14:00／17:00 - 21:00（不定休）', summary: '愛媛鄉土料理名店，招牌鯛魚麵線。', tips: '可預約，晚餐建議先訂位', estimatedCostTwd: 550, tags: ['午餐', '晚餐'] },
  { id: 'shikoku-kotori', name: 'Kotori 鍋燒烏龍麵（松山）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 33.8362, lng: 132.76962, stayMinutes: 45, openHours: '10:00 - 14:00（週三公休，賣完提早結束）', summary: '松山鍋燒烏龍麵老店，只賣午餐的在地味道。', tips: '只收現金，尖峰排隊；公休出發前確認', estimatedCostTwd: 180, tags: ['午餐'] },
  { id: 'shikoku-duet', name: 'Duet 肉醬義大利麵（松山市駅前）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 33.83635, lng: 132.76357, stayMinutes: 60, openHours: '11:00 - 15:30／17:00 - 21:30（週二公休）', summary: '松山人從小吃到大的肉醬麵，份量驚人，小份約一人份。', tips: '週二公休；只收現金，尖峰常排隊', estimatedCostTwd: 260, tags: ['午餐', '晚餐'] },
  // 松山晚餐池補充 2026-12-19 查證入庫（晚餐池 3→9 家）
  { id: 'shikoku-gansui', name: '丸水本店（宇和島鯛魚飯）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 33.84398, lng: 132.77185, stayMinutes: 70, openHours: '11:00 - 15:00／17:00 - 20:30（不定休）', summary: '宇和島式鯛魚飯名店，生鯛魚片拌蛋黃醬油蓋飯。', tips: '不可預約，鯛賣完提早打烊，晚餐別太晚去', estimatedCostTwd: 580, tags: ['午餐', '晚餐'] },
  { id: 'shikoku-sushimaru', name: 'Sushimaru 本店（松山鮓）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 33.83917, lng: 132.77053, stayMinutes: 80, openHours: '11:00 - 14:00／16:30 - 22:00', summary: '松山鮓與瀨戶內海壽司老店，市中心好排。', tips: '可預約，晚餐建議訂位；臨時休業查官方月曆', estimatedCostTwd: 500, tags: ['午餐', '晚餐'] },
  { id: 'shikoku-hyota', name: '瓢太拉麵（松山中華そば）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 33.83839, lng: 132.76129, stayMinutes: 50, openHours: '11:30 - 14:00／18:00 - 23:00（週日公休）', summary: '松山人宵夜愛店，中華拉麵配關東煮，夜間像居酒屋。', tips: '週日公休；備現金較保險', estimatedCostTwd: 250, tags: ['午餐', '晚餐'] },
  { id: 'shikoku-akiyoshi-dogo', name: '秋嘉道後店（松山鯛魚飯）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 33.8508, lng: 132.78517, stayMinutes: 80, openHours: '11:00 - 14:30／17:00 - 20:30（週三公休）', summary: '道後溫泉街的松山式鯛魚飯，土鍋現炊。', tips: '週三公休；現炊需等約 30 分，鯛賣完提早結束', estimatedCostTwd: 520, tags: ['午餐', '晚餐'] },
  { id: 'shikoku-shichifukujin', name: '七福神道後本店（鄉土料理）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 33.85174, lng: 132.78596, stayMinutes: 80, openHours: '11:00 - 15:00／17:00 - 22:00', summary: '道後溫泉本館斜對面，鯛魚飯、じゃこ天、せんざんき一次吃齊。', tips: '可預約，晚餐建議訂位', estimatedCostTwd: 600, tags: ['午餐', '晚餐'] },
  { id: 'shikoku-tengu', name: '天狗的隱れ家燒鳥（松山）', cityId: 'shikoku', cityName: '四國', country: '日本', category: '知名餐廳', lat: 33.83802, lng: 132.77137, stayMinutes: 90, openHours: '17:30 - 23:00', summary: '無招牌燒鳥老店，只賣晚餐，媛っこ地鶏串是招牌。', tips: '只賣晚餐；可預約，建議訂位', estimatedCostTwd: 950, tags: ['晚餐'] },
  // 每週海巡補池 2026-12-22：濟州（22 站最薄）＋沖繩（24 站次薄）＋釜山（25 站），Threads 推薦文候選逐家查證入庫
  { id: 'busan-huinnyeoul', name: '白淺灘文化村（影島）', cityId: 'busan', cityName: '釜山', country: '韓國', category: '海景散步', lat: 35.078, lng: 129.0449, stayMinutes: 90, openHours: '村落全天開放（遊客中心 10:00 - 18:00）', summary: '影島懸崖邊的白色小屋巷弄，海景咖啡廳一路排開，南浦站轉公車過橋就到。', tips: '居民區請小聲；巷弄陡坡階梯多，穿好走的鞋；下方海岸步道施工部分開放 09:00 - 16:00', estimatedCostTwd: 200, tags: ['海景', '散步', '咖啡'] },
  { id: 'busan-lee-jaemo-pizza', name: '李在模披薩 本店（南浦洞）', cityId: 'busan', cityName: '釜山', country: '韓國', category: '知名餐廳', lat: 35.102108, lng: 129.030653, stayMinutes: 75, openHours: '10:00 - 21:00（週六 09:30 開、最後點餐 20:20，週日公休）', summary: '南浦洞排隊名店，起司給超多的芝心披薩，適合多人分食。', tips: '週日公休；尖峰候位很久，先登記候位再去逛', estimatedCostTwd: 400, tags: ['午餐', '晚餐', '披薩'] },
  { id: 'busan-subyeon-gukbap', name: '水邊最高豬肉湯飯 民樂本店（廣安里）', cityId: 'busan', cityName: '釜山', country: '韓國', category: '知名餐廳', lat: 35.156766, lng: 129.134274, stayMinutes: 60, openHours: '00:00 - 24:00（24 小時，全年無休）', summary: '廣安里民樂水邊公園旁的豬肉湯飯名店，招牌是松阪豬部位的湯飯，24 小時都吃得到。', tips: '尖峰要排隊，可用候位 App 先登記', estimatedCostTwd: 280, tags: ['午餐', '晚餐', '豬肉湯飯'] },
  { id: 'busan-31cm-kalguksu', name: '海雲台 31cm 海鮮刀削麵（海雲台市場）', cityId: 'busan', cityName: '釜山', country: '韓國', category: '知名餐廳', lat: 35.16214, lng: 129.163049, stayMinutes: 60, openHours: '10:50 - 14:30／16:00 - 21:30（最後點餐 20:40，週一公休）', summary: '海雲台傳統市場裡的刀削麵，31 公分大碗堆滿貝類，一人一份。', tips: '週一公休；下午休息；泡菜很辣', estimatedCostTwd: 240, tags: ['午餐', '晚餐', '海鮮'] },
  { id: 'busan-jayeondo-saltbread', name: '自然島鹽麵包（海雲台尾浦）', cityId: 'busan', cityName: '釜山', country: '韓國', category: '景點', lat: 35.160338, lng: 129.170654, stayMinutes: 40, openHours: '09:00 - 22:00', summary: '尾浦天空膠囊列車站對面的鹽麵包專賣店，只賣一種麵包、4 個一袋，搭車前順路買。', tips: '一天出爐 6 次，熱門時段要排隊；賣完提早打烊', estimatedCostTwd: 260, tags: ['麵包', '咖啡', '打卡'] },
  { id: 'jeju-yeondong-bonga', name: '連洞本家（牛排骨湯）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '知名餐廳', lat: 33.490214, lng: 126.488065, stayMinutes: 60, openHours: '10:00 - 22:00', summary: '濟州市連洞的排骨湯小店，湯頭濃、肉給得大方，機場附近順路吃。', estimatedCostTwd: 350, tags: ['午餐', '晚餐', '排骨湯'] },
  { id: 'jeju-podowon', name: '葡萄園黑豬肉（漢拏樹木園旁）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '知名餐廳', lat: 33.469843, lng: 126.48988, stayMinutes: 90, openHours: '11:00 - 22:00（最後點餐 21:00）', summary: '漢拏樹木園旁的黑豬肉專門店，五層肉是招牌，濟州市區不用跑遠。', tips: '公休資訊各來源不一（有寫每月第 2、4 週三休），出發前先確認', estimatedCostTwd: 700, tags: ['午餐', '晚餐', '黑豬肉'] },
  { id: 'jeju-audrant-bakery', name: 'Audrant Bakery（咸德大蒜麵包）', cityId: 'jeju', cityName: '濟州島', country: '韓國', category: '景點', lat: 33.539932, lng: 126.670584, stayMinutes: 45, openHours: '07:00 - 22:00', summary: '咸德海邊的麵包店，招牌大蒜法國麵包（마농바게트），早上 7 點就開，適合當早餐站。', tips: '熱門麵包晚去會賣完', estimatedCostTwd: 160, tags: ['麵包', '咖啡', '早餐'] },
  { id: 'okinawa-naminoue', name: '波上宮（那霸海邊神社）', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '文化古蹟', lat: 26.220828, lng: 127.671007, stayMinutes: 60, openHours: '09:00 - 17:00（境內全天可參拜，授與所至 16:45）', summary: '那霸市區懸崖上的神社，底下就是波之上海灘，國際通走路約 20 分鐘。', tips: '買御守、御朱印要在授與所關門前到', estimatedCostTwd: 100, tags: ['神社', '那霸', '海景'] },
  { id: 'okinawa-matsumoto-agu', name: '食彩酒房まつもと（阿古豬涮涮鍋）', cityId: 'okinawa', cityName: '沖繩', country: '日本', category: '知名餐廳', lat: 26.217084, lng: 127.678145, stayMinutes: 90, openHours: '17:00 - 22:00（只賣晚餐、不定休）', summary: '那霸松山的阿古豬涮涮鍋名店，肉片擺成玫瑰花盤，配海葡萄與水雲。', tips: '只接受電話預約，熱門時段常一個月前就滿，行程定了先訂', estimatedCostTwd: 1300, tags: ['晚餐', '阿古豬', '那霸'] },
  // 京阪神餐廳 2026-12-23 查證補入（來源線索：Threads @wangyuanyuan4053 大阪關西9家美食，
  // 逐家對官網／商家列表核對；甜點外帶類不進正餐池。座標由地址定位）
  // Kusaka Curry 本店：官網 kusakacurry.com 載南船場3-11-27、11:30-16:00（L.O.15:45）、
  // 週二週三公休、7 席吧台、2016 年洋食店創業 2019 年轉歐風咖哩專門（2026-12-23 查證）
  { id: 'kansai-kusaka-curry', name: 'Kusaka Curry 本店（心齋橋歐風咖哩）', nearestStation: '心齋橋站（大阪地鐵御堂筋線）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.676579, lng: 135.501083, stayMinutes: 60, openHours: '11:30 - 16:00（L.O. 15:45，週二、週三公休）', summary: '2016 年創業的歐風咖哩專門店，招牌豬排咖哩可換蒜香奶油飯、加蛋，心齋橋逛街順路午餐。', tips: '週二、週三公休；只有 7 個吧台位，尖峰要排隊，官網可訂位', estimatedCostTwd: 350, tags: ['午餐', '咖哩', '心齋橋'] },
  // 九州らーめん亀王 道頓堀店：道頓堀2-2-17，NAVITIME（ぐるなび資料）載
  // 週一至四 11:00-翌02:30、週五至日與假日前一天至翌04:30、年中無休（2026-12-23 查證）；
  // openHours 寫「營業至深夜」避免跨午夜時段被餐別判定誤讀，確切時間放 tips
  { id: 'kansai-kiou-dotonbori', name: '九州らーめん亀王 道頓堀店（番茄起司拉麵）', nearestStation: '難波站（大阪地鐵御堂筋線）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.668594, lng: 135.499491, stayMinutes: 60, openHours: '11:00 起，營業至深夜（年中無休）', summary: '道頓堀的番茄拉麵名店，濃厚番茄湯加起司、辣度可選，吃完麵把飯拌進湯裡像燉飯。', tips: '平日開到凌晨 2:30、週五至週日與假日前一天到凌晨 4:30，出發前建議確認', estimatedCostTwd: 240, tags: ['午餐', '晚餐', '拉麵'] },
  // ごちそう焼むすびおにまる 京都四条河原町店：官網 onimaru-net.com 載下京區御旅宮本町7；
  // 營業 10:00-21:00 每日、二樓可內用（多來源一致，2026-12-23 查證）
  { id: 'kansai-onimaru-kawaramachi', name: 'おにまる 京都四条河原町店（烤飯糰）', nearestStation: '京都河原町站（阪急）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 35.003862, lng: 135.767305, stayMinutes: 45, openHours: '10:00 - 21:00', summary: '河原町的烤飯糰專賣，鰻魚、午餐肉蛋等配料堆在炭烤飯糰上，二樓可內用配熱茶。', tips: '二樓內用座位；尖峰要排隊，外帶也方便', estimatedCostTwd: 220, tags: ['午餐', '晚餐', '飯糰'] },
  // 京都北山・市區補站 2026-12-23 查證補入（來源線索：Threads @wangyuanyuan4053 12/17 京都三日，
  // 逐站對官方／京都觀光 Navi 核對後重寫；市區已有站不重複，嵯峨野小火車屬預約制交通體驗、
  // 冬季停駛，已含在嵐山站敘述不另設站）
  // 琉璃光院：官方 rurikoin.komyoji.com／京都觀光 Navi 載春夏秋特別拝観限定
  // （2026 年 4/15–5/31、7/1–8/17、10/1–12/13，10:00–17:00、16:30 最後入場，拝観料 ¥2,000；
  // 秋季紅葉尖峰 11/13–12/6 需事前預約，其餘期間免預約），座標由地址定位（2026-12-23 查證）
  { id: 'kansai-rurikoin', name: '琉璃光院（八瀨）', nearestStation: '八瀬比叡山口站（叡山電車）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '文化古蹟', lat: 35.063636, lng: 135.808535, stayMinutes: 60, openHours: '10:00 - 17:00（僅春夏秋特別拝観期間，16:30 最後入場）', summary: '八瀨山腳的寺院，書院桌面倒映窗外楓樹與苔庭是招牌畫面，青楓季和紅葉季都值得專程來。', tips: '只在春夏秋特別拝観期間開放，期間外不開放，去之前先查官方日期；秋季紅葉尖峰要事前預約，拝観料 ¥2,000', estimatedCostTwd: 400, tags: ['京都', '寺廟', '賞楓', '庭園'], localName: '瑠璃光院', localAddress: '京都府京都市左京区上高野東山55', checkedAt: '2026-12-23', openMonths: [4, 5, 7, 8, 10, 11, 12] },
  // 三千院：官方 sanzenin.or.jp 載 3–10 月 9:00–17:00、11 月 8:45–16:45、12–2 月 9:00–16:30，
  // 無休、拝観料 ¥700，京都バス「大原」下車步行約 10 分（2026-12-23 查證）
  { id: 'kansai-sanzenin', name: '大原三千院', nearestStation: '大原巴士站（京都巴士）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '文化古蹟', lat: 35.119286, lng: 135.834438, stayMinutes: 90, openHours: '09:00 - 17:00（11月 08:45 - 16:45、12–2月至 16:30）', summary: '大原山里的天台宗門跡寺院，杉木林下的苔庭和童子地藏慢慢看，往生極樂院有國寶阿彌陀三尊。', tips: '京都站搭巴士約 70 分、國際會館站轉巴士約 20 分；參道是上坡，拝観料 ¥700', estimatedCostTwd: 140, tags: ['京都', '寺廟', '庭園', '賞楓'], localName: '三千院', localAddress: '京都府京都市左京区大原来迎院町540', checkedAt: '2026-12-23' },
  // 貴船神社：官方 kifunejinja.jp 載本宮 5/1–11/30 6:00–20:00、12/1–4/30 6:00–18:00，
  // 授與所 9:00–17:00、參拜免費；貴船口站轉京都バス 33 系統「貴船」下車步行約 5 分（2026-12-23 查證）
  { id: 'kansai-kifune-jinja', name: '貴船神社', nearestStation: '貴船口站（叡山電車）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '文化古蹟', lat: 35.122002, lng: 135.762976, stayMinutes: 75, openHours: '06:00 - 20:00（12–4月至 18:00，授與所 09:00 - 17:00）', summary: '貴船川旁的水神總本宮，朱紅燈籠石階是招牌，水占卜把籤紙放進水裡字才浮出來。', tips: '貴船口站轉巴士到「貴船」下車步行約 5 分，步行上山約 30 分；石階多，穿好走的鞋；本宮、結社、奧宮三社巡完約 1.5 小時', estimatedCostTwd: 100, tags: ['京都', '神社', '賞楓'], localName: '貴船神社', localAddress: '京都府京都市左京区鞍馬貴船町180', checkedAt: '2026-12-23' },
  // 志野松門：大原勝林院町109，古民家野菜午餐；商家列表載 11:00–14:30、週三休
  // （官網 sino-shoumon.com 未載時間，部分來源寫法不同，tips 提醒確認；2026-12-23 查證）
  { id: 'kansai-ohara-shino-shoumon', name: '志野松門（大原野菜午餐）', nearestStation: '大原巴士站（京都巴士）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 35.120513, lng: 135.830499, stayMinutes: 60, openHours: '11:00 - 14:30（週三公休）', summary: '三千院附近古民家餐廳，用大原當地野菜做午餐定食，逛完三千院順路吃。', tips: '週三公休；營業時間各來源寫法不一，出發前建議確認', estimatedCostTwd: 400, tags: ['午餐', '大原'], localName: '志野松門', localAddress: '京都府京都市左京区大原勝林院町109', checkedAt: '2026-12-23' },
  // 北野天滿宮：官方 kitanotenmangu.or.jp 載境內參拜免費、開門約 7:00–17:00（季節與活動日不同），
  // 梅苑・楓苑為季節限定另收費；嵐電北野白梅町站步行約 5 分（2026-12-23 查證）
  { id: 'kansai-kitano-tenmangu', name: '北野天滿宮', nearestStation: '北野白梅町站（嵐電）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '文化古蹟', lat: 35.030418, lng: 135.735725, stayMinutes: 60, openHours: '07:00 - 17:00（季節與活動日不同）', summary: '學問之神菅原道真的總本社，摸撫牛求聰明，2–3 月梅苑、秋天楓苑都是季節限定。', tips: '境內參拜免費，梅苑和楓苑另收費；每月 25 日有天神市集；和金閣寺同一帶可串連', estimatedCostTwd: 0, tags: ['京都', '神社', '賞梅', '賞楓'], localName: '北野天満宮', localAddress: '京都府京都市上京区馬喰町', checkedAt: '2026-12-23' },
  // 花見小路：祇園主街（東山區祇園町南側），石板路茶屋街景，座標由地址定位（2026-12-23 查證）
  { id: 'kansai-hanamikoji', name: '祇園花見小路', nearestStation: '祇園四條站（京阪）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '海景散步', lat: 35.002206, lng: 135.774744, stayMinutes: 45, openHours: '全天可散步', summary: '祇園的石板主街，兩旁茶屋格子窗和燈籠，傍晚燈亮時最有味道，運氣好能遇見藝妓。', tips: '茶屋是會員制不能隨意進去，巷弄多為私人道路，拍照先看告示、不要追著藝妓拍', estimatedCostTwd: 0, tags: ['京都', '祇園', '老街', '夜景'], localName: '花見小路', localAddress: '京都府京都市東山区祇園町南側', checkedAt: '2026-12-23' },
  // 鴨川四條大橋河岸：橋座標北緯35度0分13.84秒 東経135度46分17.52秒換算（2026-12-23 查證）
  { id: 'kansai-kamogawa-shijo', name: '鴨川河岸（四條大橋）', nearestStation: '祇園四條站（京阪）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '海景散步', lat: 35.003844, lng: 135.771533, stayMinutes: 45, openHours: '全天可散步', summary: '四條大橋下河岸草地，傍晚坐在河邊看東山和先斗町燈火，是京都人日常的散步路線。', tips: '夏天先斗町一側有納涼床；河岸風大，傍晚帶件外套', estimatedCostTwd: 0, tags: ['京都', '散步', '夜景'], localName: '鴨川・四条大橋', localAddress: '京都府京都市東山区四条大橋', checkedAt: '2026-12-23' },
  // 京都 4 天懶人包補池 2026-12-24（來源線索：Threads @wang.wang998 京都 4 天篇，
  // 整理型帳號只當線索，逐站對官方查證後重寫；二三年坂已含清水寺站、渡月橋與竹林
  // 已含嵐山站、嵯峨野小火車預約制加冬季停駛不另設站，優惠券尾巴不補）
  // 天龍寺：官方 tenryuji.com 庭園 8:30–17:00、¥500，諸堂另加 ¥300（2026-12-24 查證）
  { id: 'kansai-tenryuji', name: '天龍寺（曹源池庭園）', nearestStation: '嵐山站（嵐電）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '文化古蹟', lat: 35.015964, lng: 135.673772, stayMinutes: 60, openHours: '08:30 - 17:00（受付至 16:50）', summary: '嵐山腳下的世界遺產禪寺，曹源池庭園借嵐山為景，北門出去就是竹林小徑，串嵐山散步最順。', tips: '庭園拝觀料 ¥500，諸堂另加 ¥300；從北門進出接竹林不用繞回大門', estimatedCostTwd: 100, tags: ['京都', '寺廟', '世界遺產', '庭園', '嵐山'], localName: '天龍寺', localAddress: '京都府京都市右京区嵯峨天龍寺芒ノ馬場町68', checkedAt: '2026-12-24' },
  // 野宮神社：京都市官方観光Navi 9:00–17:00（受付至 16:30）、境内無料（2026-12-24 查證）
  { id: 'kansai-nonomiya', name: '野宮神社（竹林裡的緣結神社）', nearestStation: '嵯峨嵐山站（JR）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '文化古蹟', lat: 35.01778, lng: 135.67417, stayMinutes: 20, openHours: '09:00 - 17:00（受付至 16:30）', summary: '竹林小徑旁的小神社，樹皮沒剝的黑木鳥居很有辨識度，求緣結和安產，逛竹林順路參拜。', tips: '境内免費、範圍不大，10 分鐘看完；假日竹林人多，早點到比較清靜', estimatedCostTwd: 0, tags: ['京都', '神社', '嵐山', '竹林'], localName: '野宮神社', localAddress: '京都府京都市右京区嵯峨野々宮町1', checkedAt: '2026-12-24' },
  // 京都御所：宮内庁官方通年公開、免費、週一休止，時間依季節（2026-12-24 查證）
  { id: 'kansai-kyoto-gosho', name: '京都御所（免費參觀）', nearestStation: '今出川站（京都地鐵烏丸線）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '文化古蹟', lat: 35.024098, lng: 135.762144, stayMinutes: 60, openHours: '09:00 - 16:00（10–2月，入場至 15:20；4–8月至 17:00，週一公休）', summary: '明治遷都前的天皇居所，紫宸殿和御池庭免費開放，御苑本身就是大片綠地，市中心散步很舒服。', tips: '免費免預約，從清所門進、入場要安檢；週一公休（假日順延），行事日也可能休止，出發前查官方日曆', estimatedCostTwd: 0, tags: ['京都', '皇室', '庭園', '免費景點'], localName: '京都御所', localAddress: '京都府京都市上京区京都御苑内', checkedAt: '2026-12-24' },
  // 月桂冠大倉紀念館：官方 gekkeikan.co.jp 9:30–16:30、20 歲以上 ¥600 含試飲 3 種、
  // 盂蘭盆與年末年始休館、完全無現金（2026-12-24 查證）
  { id: 'kansai-gekkeikan', name: '月桂冠大倉紀念館（伏見清酒試飲）', nearestStation: '中書島站（京阪）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '文化體驗', lat: 34.929086, lng: 135.761651, stayMinutes: 60, openHours: '09:30 - 16:30（受付至 16:00，盂蘭盆與年末年始休館）', summary: '伏見酒藏街的清酒博物館，看釀酒工具和月桂冠歷史，最後從約 10 種酒裡挑 3 種試飲。', tips: '入館 ¥600 含試飲與紀念酒杯；完全無現金，刷卡或行動支付；官網可先預約時段優先入場', estimatedCostTwd: 120, tags: ['京都', '伏見', '清酒', '博物館', '雨天室內'], localName: '月桂冠大倉記念館', localAddress: '京都府京都市伏見区南浜町247', checkedAt: '2026-12-24' },
  // 平等院：官方 byodoin.or.jp 庭園 8:45–17:30 年中無休、¥700，鳳凰堂內部另加 ¥300（2026-12-24 查證）
  { id: 'kansai-byodoin', name: '平等院鳳凰堂（宇治）', nearestStation: '宇治站（京阪宇治線）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '文化古蹟', lat: 34.88944, lng: 135.80778, stayMinutes: 75, openHours: '08:45 - 17:30（入場至 17:15，年中無休）', summary: '宇治的世界遺產，十圓硬幣上的鳳凰堂倒映在池水裡，庭園加鳳翔館博物館一起看約一小時。', tips: '庭園加博物館 ¥700；鳳凰堂內部另加 ¥300、當日現場登記時段，先到先得，想進去一開門先登記', estimatedCostTwd: 140, tags: ['京都', '宇治', '寺廟', '世界遺產', '庭園'], localName: '平等院', localAddress: '京都府宇治市宇治蓮華116', checkedAt: '2026-12-24' },
  // 宇治橋：宇治川上的橋，連接京阪宇治站與平等院參道，全天可散步（2026-12-24 查證）
  { id: 'kansai-ujibashi', name: '宇治橋與宇治川河岸', nearestStation: '宇治站（京阪宇治線）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '海景散步', lat: 34.8919, lng: 135.8053, stayMinutes: 30, openHours: '全天可散步', summary: '日本三古橋之一，橋上看宇治川和朝霧橋方向的山景，從京阪宇治站往平等院的路上順道停一下。', tips: '傍晚河面光線最柔；橋頭有紫式部像，源氏物語宇治十帖舞台就在這一帶', estimatedCostTwd: 0, tags: ['京都', '宇治', '散步', '河景'], localName: '宇治橋', localAddress: '京都府宇治市宇治', checkedAt: '2026-12-24' },
  // 中村藤吉本店：官方 tokichi.jp 10:00–17:30、無定休（年末年始除外），1854 年創業（2026-12-24 查證）
  { id: 'kansai-nakamura-tokichi', name: '中村藤吉本店（宇治抹茶甜點）', nearestStation: '宇治站（JR奈良線）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '景點', lat: 34.889492, lng: 135.80175, stayMinutes: 60, openHours: '10:00 - 17:30（咖啡廳最後受理 16:00）', summary: '1854 年創業的宇治茶老舖本店，生茶果凍和抹茶聖代是招牌，JR 宇治站出來走一分鐘就到。', tips: '咖啡廳不能預約，假日常要等位，先抽號再去逛平等院；最後受理 16:00，別排太晚', estimatedCostTwd: 300, tags: ['京都', '宇治', '抹茶', '甜點', '老店'], localName: '中村藤吉本店', localAddress: '京都府宇治市宇治壱番10', checkedAt: '2026-12-24' },
  // 京都晚餐池補強 2026-12-24（來源美食頁提京都拉麵；京都站東側兩家老店，
  // 官方查證：第一旭 6:00–25:00 週四公休、新福菜館 9:00–20:00 週三公休只收現金）
  { id: 'kansai-daiichi-asahi', name: '本家第一旭 本店（京都拉麵）', nearestStation: '京都站（JR）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.9863, lng: 135.7619, stayMinutes: 60, openHours: '06:00 - 01:00（週四公休）', summary: '京都站旁的豚骨醬油拉麵老店，湯頭清爽、叉燒給得大方，開到深夜，晚班機或夜車前都能吃。', tips: '週四公休；常排隊，避開用餐尖峰', estimatedCostTwd: 220, tags: ['午餐', '晚餐', '拉麵', '京都站'], localName: '本家第一旭 本店', localAddress: '京都府京都市下京区東塩小路向畑町845', checkedAt: '2026-12-24' },
  { id: 'kansai-shinpuku-saikan', name: '新福菜館 本店（黑醬油拉麵）', nearestStation: '京都站（JR）', cityId: 'kansai', cityName: '京阪神', country: '日本', category: '知名餐廳', lat: 34.9866, lng: 135.7615, stayMinutes: 60, openHours: '09:00 - 20:00（L.O. 19:30，週三公休）', summary: '1938 年創業的京都拉麵元祖之一，漆黑醬油湯配炒飯是定番，就在第一旭旁邊，兩家排哪家看當天隊伍。', tips: '週三公休、只收現金；每月另有不定期休業，出發前查官方公告', estimatedCostTwd: 220, tags: ['午餐', '晚餐', '拉麵', '京都站'], localName: '新福菜館 本店', localAddress: '京都府京都市下京区東塩小路向畑町569', checkedAt: '2026-12-24' },
  // 北海道池 2026-12-23 新建（來源線索：Threads @wangyuanyuan4053 北海道 7 天篇，
  // 整理型帳號只當線索，逐站對官方／觀光協會／NAVITIME 查證後重寫；座標為代表點。
  // 季節站用 openMonths 守門：風之花園・五郎的石屋・麓鄉之森・上野農場冬季關閉、
  // 大湯沼冬季封路、天狗山滑雪場僅雪季；雪祭／流冰／冰瀑祭是日期活動不入池，
  // 在大通公園與薄野 tips 標期間。2026-12-26 官方查證冬季活動補 tips：
  // 札幌雪祭 2027/2/4–2/11（snowfes.com FAQ・札幌市）、小樽雪燈路
  // 2027/2/6–2/13 17:00–21:00（主辦單位公布）、函館冬花火 2027 年 2 月
  // 每週五六 18:00 約 10 分綠之島施放（Hakodate Winter Lights 執行委員會／
  // 函館市觀光站はこぶら）。雪地換飯店寄行李：宅急便可寄到下一間住宿，
  // 須在入住前一天送達、部分住宿不收或收保管費，先問住宿（ヤマト運輸 FAQ）；
  // 中間只拎小包，別在雪地拖大箱換飯店。2026-12-26 札幌路線線索補池：
  // 二条市場（官方 nijomarket.com 7:00–17:00 年中無休、大通站步行約 5–7 分）、
  // 札幌場外市場（官方 jyogaishijyo.com 6:00–17:00 年中無休、二十四軒站
  // 5 號出口步行 7 分）、小樽三角市場（小樽観光協会 6:00–17:00、食堂
  // 7:00–17:00、年中無休、小樽站步行 1 分；北海道観光機構寫 1/1 休，
  // 元日出發前確認）。JR INN 札幌市區有三館（JRイン札幌＝札幌站西改札
  // 步行 4 分、JRイン札幌駅南口＝南口步行 7 分、JRイン札幌北2条），
  // 官方皆 15:00 入住／10:00 退房；飯店不入景點池（會被排成景點），
  // 住札幌站一帶搭地下鐵去大通、薄野都順，寫攻略選住宿時用。
  // 洞爺湖展望台名稱有歧義，入池的是有珠山纜車
  // （山頂洞爺湖展望台），サイロ展望台無可靠大眾運輸不入池）
  // 札幌
  { id: 'hokkaido-sapporo-tv-tower', name: '札幌電視塔', nearestStation: '大通站（地下鐵）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.06109, lng: 141.35643, stayMinutes: 45, openHours: '09:00 - 22:00（最終入場 21:50，1/1 休）', summary: '大通公園東端地標，展望台正對公園軸線，雪祭和燈飾期看下去最壯觀。', tips: '展望台 ¥1,200；設備點檢日休館，出發前建議確認', estimatedCostTwd: 240, tags: ['札幌', '展望台', '夜景'], localName: 'さっぽろテレビ塔', checkedAt: '2026-12-23' },
  { id: 'hokkaido-odori-park', name: '大通公園', nearestStation: '大通站（地下鐵）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 43.0597, lng: 141.34646, stayMinutes: 60, openHours: '全天開放', summary: '札幌市中心東西向的帶狀公園，電視塔、狸小路、薄野都在步行圈，2 月雪祭主會場。', tips: '地下鐵大通站各出口直達公園各丁目；雪祭 2027/2/4–2/11 大通會場（另有薄野冰雕、つどーむ會場），入場免費，大通點燈至 22:00；11 月下旬起白色燈飾；夏天有啤酒花園', estimatedCostTwd: 0, tags: ['札幌', '公園', '散步', '雪祭'], localName: '大通公園', checkedAt: '2026-12-26' },
  { id: 'hokkaido-tanukikoji', name: '狸小路商店街', nearestStation: '薄野站（地下鐵）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '美食商圈', lat: 43.05717, lng: 141.35215, stayMinutes: 90, openHours: '各店不同（多數約 10:00 - 20:00）', summary: '1–7 丁目約 900 公尺全拱廊商店街、約 200 店，藥妝、伴手禮、餐廳一路排開，下雪天也能逛。', tips: '全段有屋頂，雨雪不怕；3–5 丁目藥妝與伴手禮最集中；大通站步行約 5 分、薄野站就在南邊；各店時間不同', estimatedCostTwd: 300, tags: ['札幌', '逛街', '藥妝'], localName: '狸小路商店街', localAddress: '北海道札幌市中央区南2・3条西1-7丁目', checkedAt: '2026-12-26' },
  { id: 'hokkaido-university', name: '北海道大學（札幌校區）', nearestStation: '札幌站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 43.07142, lng: 141.34685, stayMinutes: 60, openHours: '校園全天可散步（綜合博物館 10:00 - 17:00，週一休）', summary: '札幌站北口走路就到的綠色校園，銀杏並木和白楊林蔭道秋天最美，博物館免費。', tips: '教學建築不能進去；建議白天參觀；博物館週一休', estimatedCostTwd: 0, tags: ['札幌', '散步', '賞楓'], localName: '北海道大学', checkedAt: '2026-12-23' },
  { id: 'hokkaido-moiwa', name: '藻岩山纜車（札幌夜景）', nearestStation: '纜車入口站（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.03163, lng: 141.33312, stayMinutes: 90, openHours: '10:30 - 22:00（12–3月 11:00 開，上行最終 21:30）', summary: '纜車加迷你纜車上山頂，札幌市區夜景一覽無遺，和函館山、小樽天狗山並列北海道三大夜景。', tips: '來回 ¥2,100；12/31、1/1 休，每年 3 月底–4 月下旬點檢全休；市電下車有免費接駁', estimatedCostTwd: 420, bestTime: 'evening', tags: ['札幌', '夜景', '展望台'], localName: '藻岩山ロープウェイ', checkedAt: '2026-12-23' },
  { id: 'hokkaido-shiroi-koibito', name: '白色戀人公園', nearestStation: '宮之澤站（地下鐵東西線）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.08869, lng: 141.27161, stayMinutes: 90, openHours: '10:00 - 18:00（付費區最終入館 16:30）', summary: '白色戀人餅乾的工廠主題園區，看生產線、做餅乾體驗，庭園和商店免費逛。', tips: '付費區 ¥1,200；冬季燈飾期間開到 19:00；宮之澤站步行約 5–7 分', estimatedCostTwd: 240, tags: ['札幌', '甜點', '親子'], localName: '白い恋人パーク', checkedAt: '2026-12-23' },
  { id: 'hokkaido-jingu', name: '北海道神宮', nearestStation: '圓山公園站（地下鐵東西線）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '文化古蹟', lat: 43.05474, lng: 141.30736, stayMinutes: 60, openHours: '06:00 - 17:00（冬季 07:00 - 16:00，授與所 09:00 起）', summary: '圓山公園深處的北海道總鎮守，參道兩旁原始林，春天櫻花和梅花一起開。', tips: '大通站換東西線到圓山公園站，出站過馬路就是圓山公園，穿過公園步行約 15 分到神宮；冬天 16:00 就閉門，別太晚去', estimatedCostTwd: 100, tags: ['札幌', '神社', '賞櫻'], localName: '北海道神宮', localAddress: '北海道札幌市中央区宮ケ丘474', checkedAt: '2026-12-26' },
  { id: 'hokkaido-susukino', name: '薄野（すすきの）', nearestStation: '薄野站（地下鐵）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '美食商圈', lat: 43.05569, lng: 141.35328, stayMinutes: 60, openHours: '夜間餐飲街區（各店不同）', summary: '札幌夜生活的中心，薄野十字路口的 NIKKA 鬍子大叔看板是拍照地標，拉麵橫丁、成吉思汗、居酒屋集中，晚上才是主場。', tips: 'NIKKA 看板在薄野站出口旁的十字路口，2026 年 4 月更新、日落前點燈，入夜拍最有氣氛；白天多數店還沒開，排晚上；雪祭薄野會場冰雕 2027/2/4–2/11，點燈至 23:00（最終日 22:00）', estimatedCostTwd: 300, tags: ['札幌', '夜景', '美食'], localName: 'すすきの', checkedAt: '2026-12-26' },
  { id: 'hokkaido-nijo-market', name: '二条市場（海鮮丼）', nearestStation: '大通站（地下鐵）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.058201, lng: 141.358445, stayMinutes: 60, openHours: '07:00 - 17:00（年中無休，各店不同，飲食店街至 21:00 左右）', summary: '大通公園旁步行就到的市中心海鮮市場，海鮮丼、螃蟹、干貝現吃，狸小路 1 丁目走 1 分鐘就到。', tips: '市中心方便但價格偏觀光價，想吃便宜海鮮丼可比較場外市場；大通站 34 號出口步行約 5 分', estimatedCostTwd: 700, bestTime: 'morning', tags: ['早餐', '午餐', '海鮮', '市場', '札幌'], localName: '二条市場', localAddress: '北海道札幌市中央区南3条東1-2丁目', checkedAt: '2026-12-26' },
  { id: 'hokkaido-jogai-market', name: '札幌場外市場（海鮮丼）', nearestStation: '二十四軒站（地下鐵東西線）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.070168, lng: 141.321403, stayMinutes: 75, openHours: '06:00 - 17:00（年中無休，各店不同，15:00 後陸續打烊）', summary: '中央批發市場旁的場外市場，鮮魚、青果、食堂約 60 店，海鮮丼比市中心實惠，在地人也來採買。', tips: '二十四軒站 5 號出口步行 7 分、JR 桑園站步行約 9 分；排早上到中午，15:00 後店陸續收', estimatedCostTwd: 600, bestTime: 'morning', tags: ['早餐', '午餐', '海鮮', '市場', '札幌'], localName: '札幌市中央卸売市場 場外市場', localAddress: '北海道札幌市中央区北11条西21丁目', checkedAt: '2026-12-26' },
  // 札幌餐廳（來源無具名餐廳，2026-12-23 另查基本池：正餐可內用、官網核對）
  { id: 'hokkaido-daruma', name: '成吉思汗だるま 本店（薄野）', nearestStation: '薄野站（地下鐵）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.05379, lng: 141.35247, stayMinutes: 75, openHours: '17:00 - 23:59（營業至深夜，只賣晚餐）', summary: '成吉思汗烤羊肉專門店，14 席吧台圍著炭火鍋，薄野夜晚排隊名店。', tips: '只賣晚餐、不能訂位；實際開到凌晨 5 點（12/31–1/2 休）', estimatedCostTwd: 700, tags: ['晚餐', '成吉思汗', '札幌'], localName: '成吉思汗だるま本店', checkedAt: '2026-12-23' },
  { id: 'hokkaido-hanamaru', name: '根室花まる JR Tower 店（迴轉壽司）', nearestStation: '札幌站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.06795, lng: 141.35015, stayMinutes: 60, openHours: '11:00 - 22:00（L.O. 21:30）', summary: '札幌站大樓 6 樓的根室直送迴轉壽司，北海道海鮮當季有什麼吃什麼。', tips: '尖峰候位很久，先抽號碼牌再去逛；隨 JR Tower 年末休館', estimatedCostTwd: 600, tags: ['午餐', '晚餐', '壽司', '札幌'], localName: '回転寿司 根室花まる JRタワーステラプレイス店', checkedAt: '2026-12-23' },
  { id: 'hokkaido-ichigen', name: '一幻拉麵 總本店（蝦湯拉麵）', nearestStation: '薄野站（地下鐵）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.0513, lng: 141.34555, stayMinutes: 60, openHours: '11:00 - 23:59（營業至深夜）', summary: '甜蝦頭熬的濃厚蝦湯拉麵，湯底和鹹度可選，薄野吃宵夜的代表。', tips: '實際開到凌晨 3 點（12/31、1/1 休）；尖峰要排隊', estimatedCostTwd: 240, tags: ['午餐', '晚餐', '拉麵', '札幌'], localName: 'えびそば一幻 総本店', checkedAt: '2026-12-23' },
  { id: 'hokkaido-garaku', name: 'Soup Curry GARAKU 札幌本店', nearestStation: '大通站（地下鐵）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.05841, lng: 141.3589, stayMinutes: 60, openHours: '11:30 - 15:30／17:00 - 21:00', summary: '札幌湯咖哩代表店，整隻雞腿和北海道蔬菜泡在香料湯裡，二條市場旁新址。', tips: '2025 年 10 月搬到南3條東2丁目，別跑去舊址；湯賣完提早打烊', estimatedCostTwd: 350, tags: ['午餐', '晚餐', '湯咖哩', '札幌'], localName: 'スープカレーGARAKU', checkedAt: '2026-12-23' },
  { id: 'hokkaido-okushiba', name: '奧芝商店 駅前創成寺（湯咖哩）', nearestStation: '札幌站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.06673, lng: 141.35433, stayMinutes: 60, openHours: '11:00 - 15:00／17:00 - 21:00', summary: '蝦湯底湯咖哩專門店，札幌站前走路就到，漢堡排和雞腿口味最受歡迎。', tips: '營業時間各來源寫法不一，出發前建議確認', estimatedCostTwd: 350, tags: ['午餐', '晚餐', '湯咖哩', '札幌'], localName: '奥芝商店 駅前創成寺', checkedAt: '2026-12-23' },
  { id: 'hokkaido-kani-honke', name: '札幌螃蟹本家 札幌站前本店', nearestStation: '札幌站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.06564, lng: 141.35257, stayMinutes: 90, openHours: '11:30 - 22:00（L.O. 21:30）', summary: '螃蟹料理專門店，帝王蟹、毛蟹、松葉蟹套餐一次吃齊，適合犒賞自己的一餐。', tips: '建議訂位；午餐套餐比較划算', estimatedCostTwd: 1800, tags: ['午餐', '晚餐', '螃蟹', '札幌'], localName: '札幌かに本家 札幌駅前本店', checkedAt: '2026-12-23' },
  { id: 'hokkaido-beer-garden', name: '札幌啤酒園（成吉思汗）', nearestStation: '東區役所前站（地下鐵東豐線）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.07124, lng: 141.36897, stayMinutes: 90, openHours: '11:30 - 21:00（L.O. 20:40）', summary: '紅磚開拓使館裡吃成吉思汗配現拉啤酒，園區還有啤酒博物館免費逛。', tips: '午餐也供應；尖峰建議訂位', estimatedCostTwd: 800, tags: ['午餐', '晚餐', '成吉思汗', '札幌'], localName: 'サッポロビール園', checkedAt: '2026-12-23' },
  // 小樽
  { id: 'hokkaido-otaru-canal', name: '小樽運河', nearestStation: '小樽站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 43.19908, lng: 141.00208, stayMinutes: 60, openHours: '全天可散步（冬季點燈至 22:30）', summary: '石造倉庫沿運河排開，傍晚煤氣燈亮起最有氣氛，札幌搭 JR 約 35 分鐘就到。', tips: '小樽站步行約 8–10 分；雪燈路 2027/2/6–2/13 每晚 17:00–21:00 在運河與舊手宮線點燭光，免費；冬季另有「青の運河」點燈', estimatedCostTwd: 0, tags: ['小樽', '運河', '散步', '夜景', '雪燈路'], localName: '小樽運河', checkedAt: '2026-12-26' },
  { id: 'hokkaido-otaru-sankaku', name: '小樽三角市場（海鮮丼）', nearestStation: '小樽站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.199033, lng: 140.993877, stayMinutes: 60, openHours: '06:00 - 17:00（食堂 07:00 - 17:00，年中無休，各店不同）', summary: '小樽站旁步行 1 分鐘的坡道市場，16 店擠在細長通路兩側，海鮮丼和現買現烤，搭車前後順路吃。', tips: '小樽站出站左轉上小階梯就是入口；通路是坡道，雪天注意腳下；元日營業各來源寫法不一，出發前確認', estimatedCostTwd: 700, bestTime: 'morning', tags: ['早餐', '午餐', '海鮮', '市場', '小樽'], localName: '小樽三角市場', localAddress: '北海道小樽市稲穂3丁目10-16', checkedAt: '2026-12-26' },
  { id: 'hokkaido-kitaichi', name: '北一硝子三號館（北一ホール）', nearestStation: '南小樽站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.19222, lng: 141.00734, stayMinutes: 60, openHours: '09:00 - 17:30（L.O. 17:00）', summary: '堺町通的玻璃工藝老店，三號館咖啡廳點著 167 盞油燈，坐下來喝杯咖啡看燈火。', tips: '油燈早上約 9:00–9:30 逐盞點；入館免費', estimatedCostTwd: 200, tags: ['小樽', '玻璃', '咖啡'], localName: '北一硝子三号館', checkedAt: '2026-12-23' },
  { id: 'hokkaido-otaru-music-box', name: '小樽音樂盒堂 本館', nearestStation: '南小樽站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.19058, lng: 141.00783, stayMinutes: 45, openHours: '09:00 - 18:00', summary: '歷史建築裡擺滿音樂盒，門口蒸氣鐘每 15 分鐘鳴笛，堺町通逛街的起點。', tips: '免費入館；南小樽站步行約 7 分', estimatedCostTwd: 200, tags: ['小樽', '音樂盒', '逛街'], localName: '小樽オルゴール堂本館', checkedAt: '2026-12-23' },
  { id: 'hokkaido-otaru-crossroads', name: '童話十字路口（堺町）', nearestStation: '南小樽站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 43.19085, lng: 141.00722, stayMinutes: 30, openHours: '全天可散步', summary: '音樂盒堂、北一硝子等歷史建築圍著的五叉路口，堺町通散步的中心點。', tips: '和音樂盒堂、北一硝子同一帶一起逛', estimatedCostTwd: 0, tags: ['小樽', '老街', '散步'], localName: 'メルヘン交差点', checkedAt: '2026-12-23' },
  { id: 'hokkaido-asari-station', name: '朝里站（海邊小站）', nearestStation: '朝里站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 43.17686, lng: 141.06439, stayMinutes: 30, openHours: '依列車班次', summary: '月台緊貼石狩灣的無人小站，札幌往小樽途中下車拍海，冬天雪景最熱門。', tips: '班次約每小時 2 班，先查回程時刻再下車；乘車另購票', estimatedCostTwd: 100, tags: ['小樽', '海景', '車站'], localName: '朝里駅', checkedAt: '2026-12-23' },
  { id: 'hokkaido-tenguyama-ropeway', name: '小樽天狗山纜車', nearestStation: '小樽站（JR）轉巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.17767, lng: 140.97528, stayMinutes: 75, openHours: '09:00 - 20:00（夏季至 21:00）', summary: '纜車上天狗山頂俯瞰小樽港和石狩灣，夜景是北海道三大夜景之一。', tips: '來回約 ¥2,000（以當期官網為準）；小樽站前搭巴士約 17–20 分；季節交替有停駛期', estimatedCostTwd: 400, bestTime: 'evening', tags: ['小樽', '夜景', '展望台'], localName: '天狗山ロープウェイ', checkedAt: '2026-12-23' },
  { id: 'hokkaido-tenguyama-ski', name: '天狗山滑雪場', nearestStation: '小樽站（JR）轉巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.17806, lng: 140.97333, stayMinutes: 180, openHours: '09:00 - 16:00（僅雪季 12 月下旬 - 3 月下旬）', summary: '面海的滑雪場，滑下來正對石狩灣，離小樽市區巴士約 20 分鐘。', tips: '僅雪季營業，3 月只開週末假日；一日券約 ¥3,500，滑雪用吊椅和觀光纜車不同', estimatedCostTwd: 700, tags: ['小樽', '滑雪', '冬季'], localName: '天狗山スキー場', checkedAt: '2026-12-23', openMonths: [12, 1, 2, 3] },
  { id: 'hokkaido-otaru-masazushi', name: '小樽政壽司 本店', nearestStation: '小樽站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.19434, lng: 141.0001, stayMinutes: 60, openHours: '11:00 - 15:00／17:00 - 21:00（週三公休）', summary: '小樽壽司通的代表店，吧台現捏北海道海鮮，午餐套餐相對親民。', tips: '週三公休；尖峰要排隊', estimatedCostTwd: 900, tags: ['午餐', '晚餐', '壽司', '小樽'], localName: 'おたる政寿司本店', checkedAt: '2026-12-23' },
  { id: 'hokkaido-otaru-naruto', name: '若雞時代 Naruto 本店（炸半雞）', nearestStation: '小樽站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.2004, lng: 140.99512, stayMinutes: 60, openHours: '11:00 - 21:00（L.O. 20:30）', summary: '小樽名物炸半雞的本店，外皮酥脆肉汁多，配啤酒或白飯定食都行。', tips: '無午休；尖峰要排隊', estimatedCostTwd: 400, tags: ['午餐', '晚餐', '炸雞', '小樽'], localName: '若鶏時代なると本店', checkedAt: '2026-12-23' },
  // 旭川
  { id: 'hokkaido-asahiyama-zoo', name: '旭山動物園', nearestStation: '旭川站（JR）轉巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.7687, lng: 142.47959, stayMinutes: 180, openHours: '09:30 - 17:15（冬季 10:30 - 15:30）', summary: '行動展示聞名的動物園，企鵝散步、北極熊跳水，冬天反而是旺季。', tips: '成人 ¥1,000（2027/4/29 起 ¥1,400）；旭川站搭巴士約 40 分；冬季 15:30 就關，企鵝散步約 11:00、14:30', estimatedCostTwd: 280, tags: ['旭川', '動物園', '親子'], localName: '旭山動物園', checkedAt: '2026-12-23' },
  { id: 'hokkaido-tokiwa-park', name: '常磐公園（旭川）', nearestStation: '旭川站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 43.77568, lng: 142.35751, stayMinutes: 45, openHours: '全天開放', summary: '旭川站步行可到的市民公園，池塘和綠地，順路散步休息剛好。', tips: '免費；旭川站步行約 15–25 分', estimatedCostTwd: 0, tags: ['旭川', '公園', '散步'], localName: '常磐公園', checkedAt: '2026-12-23' },
  { id: 'hokkaido-ramen-village', name: '旭川拉麵村', nearestStation: '南永山站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.78182, lng: 142.4143, stayMinutes: 60, openHours: '11:00 - 20:00（各店不同）', summary: '旭川拉麵名店集合的美食村，醬油湯底配細捲麵，一次比較多家。', tips: '入場免費；各店公休不同；南永山站步行約 7 分', estimatedCostTwd: 240, tags: ['旭川', '拉麵', '美食'], localName: 'あさひかわラーメン村', checkedAt: '2026-12-23' },
  { id: 'hokkaido-ueno-farm', name: '上野農場（旭川）', nearestStation: '櫻岡站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.80836, lng: 142.48564, stayMinutes: 75, openHours: '10:00 - 17:00（僅 4 月下旬 - 10 月中旬）', summary: '北海道花園的代表，射干、薰衣草和宿根草花境，6–9 月花季最美。', tips: '成人 ¥1,200；冬季休園；櫻岡站步行約 15 分', estimatedCostTwd: 240, tags: ['旭川', '花園', '賞花'], localName: '上野ファーム', checkedAt: '2026-12-23', openMonths: [4, 5, 6, 7, 8, 9, 10] },
  { id: 'hokkaido-romantic-street', name: '浪漫街道（神樂岡梧桐並木）', nearestStation: '神樂岡站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 43.75056, lng: 142.36639, stayMinutes: 45, openHours: '全天可散步', summary: '神樂岡一帶約 3 公里的梧桐林蔭道，教會、餐廳、菓子店沿路，座標為神樂岡公園代表點。', tips: '道路景觀無門票；神樂岡站步行約 10 分', estimatedCostTwd: 0, tags: ['旭川', '散步', '林蔭道'], localName: 'ロマンティック街道', checkedAt: '2026-12-23' },
  { id: 'hokkaido-santouka', name: '山頭火拉麵 旭川本店', nearestStation: '旭川站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.76487, lng: 142.36006, stayMinutes: 45, openHours: '11:00 - 21:30（L.O. 21:00）', summary: '鹽味拉麵名店山頭火的本店，旭川站步行約 3–4 分鐘，搭車前順路吃。', tips: '公休資訊各來源不一，出發前建議確認', estimatedCostTwd: 240, tags: ['午餐', '晚餐', '拉麵', '旭川'], localName: 'らーめん山頭火 旭川本店', checkedAt: '2026-12-23' },
  { id: 'hokkaido-jiyuken', name: '自由軒（旭川洋食老店）', nearestStation: '旭川站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.77026, lng: 142.36199, stayMinutes: 60, openHours: '11:30 - 14:00／17:00 - 20:30（週日公休）', summary: '旭川站附近的洋食老店，炸物和漢堡排定食份量實在，在地人午餐據點。', tips: '週日公休', estimatedCostTwd: 300, tags: ['午餐', '晚餐', '洋食', '旭川'], localName: '自由軒', checkedAt: '2026-12-23' },
  // 美瑛・富良野
  { id: 'hokkaido-shikisai', name: '四季彩之丘（美瑛）', nearestStation: '美馬牛站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.52918, lng: 142.46503, stayMinutes: 75, openHours: '08:40 - 17:30（冬季約 09:10 - 16:30）', summary: '15 公頃花田鋪滿丘陵，夏天彩色花毯、冬天雪原活動，一年四季都開。', tips: '只有 7–9 月收費 ¥800，其餘月份免費；美馬牛站步行約 25–30 分，多數人自駕或跟團', estimatedCostTwd: 160, tags: ['美瑛', '花田', '賞花'], localName: '四季彩の丘', checkedAt: '2026-12-23' },
  { id: 'hokkaido-aoiike', name: '白金青池（美瑛）', nearestStation: '美瑛站（JR）轉巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.49348, lng: 142.61417, stayMinutes: 45, openHours: '全天可到訪（冬季點燈日落 - 21:00）', summary: '枯立木站在藍色池水裡的夢幻景色，冬天池面結冰靠夜間點燈。', tips: '美瑛站搭巴士約 20–22 分；冬季白天看不到藍色；回程末班約 18:05', estimatedCostTwd: 100, tags: ['美瑛', '青池', '夜景'], localName: '白金青い池', checkedAt: '2026-12-23' },
  { id: 'hokkaido-patchwork-road', name: '拼布之路（美瑛丘陵）', nearestStation: '美瑛站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 43.60876, lng: 142.46406, stayMinutes: 60, openHours: '全天可散步', summary: '美瑛站西北的丘陵農道網，座標為 Ken & Mary 之木代表點，田野像拼布一樣鋪開。', tips: '名木周邊是私有農地，禁止走進田裡；冬季部分農道未除雪', estimatedCostTwd: 0, tags: ['美瑛', '丘陵', '散步'], localName: 'パッチワークの路', checkedAt: '2026-12-23' },
  { id: 'hokkaido-christmas-tree', name: '聖誕樹之木（美瑛）', nearestStation: '美瑛站（JR）轉接駁巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.55437, lng: 142.44427, stayMinutes: 30, openHours: '全天可看（路邊景觀）', summary: '雪原裡一棵孤零零的雲杉，冬天最受歡迎的拍照點，沒有停車場和廁所。', tips: '冬季車輛管制期間各來源不一，需查美瑛町公告；觀光協會接駁巴士需預約', estimatedCostTwd: 100, tags: ['美瑛', '雪景', '拍照'], localName: 'クリスマスツリーの木', checkedAt: '2026-12-23' },
  { id: 'hokkaido-shirahige-falls', name: '白鬚瀑布（美瑛）', nearestStation: '美瑛站（JR）轉巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.47467, lng: 142.63919, stayMinutes: 30, openHours: '全天可看（點燈日落 - 21:00）', summary: '地下水從岩壁湧出像白鬍子垂進藍色美瑛川，從橋上俯瞰，冬天部分結成冰瀑。', tips: '美瑛站搭巴士約 26 分到白金溫泉步行約 3 分；和青池同一條巴士線', estimatedCostTwd: 0, tags: ['美瑛', '瀑布', '夜景'], localName: '白ひげの滝', checkedAt: '2026-12-23' },
  { id: 'hokkaido-ningle-terrace', name: '森林精靈露台（富良野）', nearestStation: '富良野站（JR）轉巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.32322, lng: 142.35623, stayMinutes: 60, openHours: '11:00 - 20:45（冬季 12:00 開）', summary: '新富良野王子飯店旁的森林小木屋聚落，傍晚燈亮時像童話場景，冬天最美。', tips: '免費；每年 11 月維修休業約 3 週；富良野站巴士或計程車約 10–15 分', estimatedCostTwd: 200, tags: ['富良野', '夜景', '散步'], localName: 'ニングルテラス', checkedAt: '2026-12-23' },
  { id: 'hokkaido-farm-tomita', name: '富田農場（中富良野）', nearestStation: '中富良野站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.41887, lng: 142.4266, stayMinutes: 90, openHours: '08:30 - 17:30（冬季 10:00 - 16:00）', summary: '富良野薰衣草的代表農場，夏天紫色花田和彩色花海，冬天雪地加溫室。', tips: '免費；冬天沒有薰衣草；中富良野站步行約 25 分，夏季有臨時站', estimatedCostTwd: 200, tags: ['富良野', '薰衣草', '花田'], localName: 'ファーム富田', checkedAt: '2026-12-23' },
  { id: 'hokkaido-kaze-garden', name: '風之花園（富良野）', nearestStation: '富良野站（JR）轉巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.33354, lng: 142.35672, stayMinutes: 60, openHours: '08:00 - 17:00（僅 4 月下旬 - 10 月中旬）', summary: '新富良野王子飯店的英式花園，電視劇《風之花園》取景地，季節限定開放。', tips: '成人 ¥1,200；冬季完全關閉；搭園方接駁車入園', estimatedCostTwd: 240, tags: ['富良野', '花園', '賞花'], localName: '風のガーデン', checkedAt: '2026-12-23', openMonths: [4, 5, 6, 7, 8, 9, 10] },
  { id: 'hokkaido-cheese-factory', name: '富良野起司工房', nearestStation: '富良野站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.32068, lng: 142.37711, stayMinutes: 60, openHours: '09:00 - 17:00（11–3月至 16:00）', summary: '看起司製作、體驗手作奶油和冰淇淋，披薩工房用自家起司現烤。', tips: '入場免費、手作另付；冬季週一可能休，出發前查官網', estimatedCostTwd: 300, tags: ['富良野', '起司', '體驗'], localName: '富良野チーズ工房', checkedAt: '2026-12-23' },
  { id: 'hokkaido-goro-stone-house', name: '五郎的石屋（麓鄉）', nearestStation: '富良野站（JR）轉巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.31509, lng: 142.56325, stayMinutes: 45, openHours: '09:30 - 17:30（僅 4 月中旬 - 11 月下旬）', summary: '電視劇《北國之戀》主角親手蓋的石屋，麓鄉三設施之一，劇迷朝聖點。', tips: '成人 ¥500；冬季關閉且不可遠望；大眾運輸很不方便，實務上自駕或計程車', estimatedCostTwd: 100, tags: ['富良野', '電視劇', '麓鄉'], localName: '五郎の石の家', checkedAt: '2026-12-23', openMonths: [4, 5, 6, 7, 8, 9, 10, 11] },
  { id: 'hokkaido-rokugo-forest', name: '麓鄉之森（富良野）', nearestStation: '富良野站（JR）轉巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.31243, lng: 142.54053, stayMinutes: 45, openHours: '09:30 - 17:30（僅 4 月中旬 - 11 月下旬）', summary: '《北國之戀》拍攝用的森林木屋聚落，和五郎的石屋買共通券一起逛。', tips: '成人 ¥500、共通券 ¥1,200；冬季關閉；富良野站開車約 25 分', estimatedCostTwd: 100, tags: ['富良野', '電視劇', '麓鄉'], localName: '麓郷の森', checkedAt: '2026-12-23', openMonths: [4, 5, 6, 7, 8, 9, 10, 11] },
  { id: 'hokkaido-yuiga-dokuson', name: '唯我獨尊（富良野咖哩）', nearestStation: '富良野站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.34493, lng: 142.38943, stayMinutes: 60, openHours: '11:00 - 21:00（L.O. 20:30）', summary: '富良野站步行約 5 分鐘的咖哩名店，招牌蛋包香腸咖哩，喊「ルールル」可免費加醬。', tips: '公休資訊各來源不一，出發前建議確認', estimatedCostTwd: 300, tags: ['午餐', '晚餐', '咖哩', '富良野'], localName: '唯我独尊', checkedAt: '2026-12-23' },
  { id: 'hokkaido-kumagera', name: 'くまげら（富良野鄉土料理）', nearestStation: '富良野站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.34501, lng: 142.39101, stayMinutes: 60, openHours: '11:30 - 21:30（L.O. 21:00，週三公休）', summary: '富良野站旁的鄉土料理店，和牛烤牛肉丼和山賊鍋是招牌。', tips: '週三公休', estimatedCostTwd: 500, tags: ['午餐', '晚餐', '鄉土料理', '富良野'], localName: 'くまげら', checkedAt: '2026-12-23' },
  { id: 'hokkaido-junpei', name: '洋食 Junpei（美瑛炸蝦丼）', nearestStation: '美瑛站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.58926, lng: 142.46807, stayMinutes: 60, openHours: '11:00 - 15:00（週一公休，只賣午餐）', summary: '美瑛站步行約 7–10 分鐘的洋食店，炸蝦丼堆得像小山，旺季排隊。', tips: '週一公休；只賣午餐，售完提早打烊', estimatedCostTwd: 350, tags: ['午餐', '洋食', '美瑛'], localName: '洋食とCafe じゅんぺい', checkedAt: '2026-12-23' },
  // 登別・洞爺湖
  { id: 'hokkaido-jigokudani', name: '登別地獄谷', nearestStation: '登別溫泉巴士總站', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 42.49762, lng: 141.14866, stayMinutes: 60, openHours: '全天開放（步道點燈至 21:30）', summary: '火山爆裂火口冒著白煙和硫磺味，登別溫泉的源頭，溫泉街步行約 10 分鐘。', tips: '免費；夜間「鬼火之路」點燈；積雪時步道可能局部封閉', estimatedCostTwd: 0, tags: ['登別', '地獄谷', '溫泉'], localName: '登別地獄谷', checkedAt: '2026-12-23' },
  { id: 'hokkaido-bear-park', name: '登別熊牧場', nearestStation: '登別溫泉巴士總站', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 42.49026, lng: 141.15922, stayMinutes: 90, openHours: '09:00 - 17:00（冬季 09:30 - 16:30）', summary: '搭纜車上山看棕熊，座標為山頂園區、入口纜車站在溫泉街，倶多楽湖展望也在山頂。', tips: '大人 ¥3,200 含纜車來回；只能搭纜車上山；強風停駛', estimatedCostTwd: 640, tags: ['登別', '熊牧場', '親子'], localName: 'のぼりべつクマ牧場', checkedAt: '2026-12-23' },
  { id: 'hokkaido-noboribetsu-onsen-street', name: '登別溫泉街（極樂通）', nearestStation: '登別溫泉巴士總站', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 42.49502, lng: 141.14408, stayMinutes: 60, openHours: '街道全天（各店不同）', summary: '溫泉旅館和伴手禮店集中的極樂通，閻魔堂定時變臉表演，往上走就是地獄谷。', tips: 'JR 登別站搭巴士約 15 分；閻魔堂表演時刻出發前確認', estimatedCostTwd: 200, tags: ['登別', '溫泉街', '散步'], localName: '登別温泉・極楽通り', checkedAt: '2026-12-23' },
  { id: 'hokkaido-gensen-park', name: '泉源公園（登別）', nearestStation: '登別溫泉巴士總站', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 42.49489, lng: 141.14364, stayMinutes: 30, openHours: '全天開放', summary: '溫泉街中心的間歇泉公園，約每 3 小時噴發一次，順路停留看運氣。', tips: '免費；噴發時刻沒有固定時刻表，別為了等它排死時間', estimatedCostTwd: 0, tags: ['登別', '間歇泉', '溫泉'], localName: '泉源公園', checkedAt: '2026-12-23' },
  { id: 'hokkaido-oyunuma', name: '大湯沼（登別）', nearestStation: '登別溫泉巴士總站', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 42.50254, lng: 141.14762, stayMinutes: 45, openHours: '全天可看（冬季封路）', summary: '周長約 1 公里的硫磺沼澤，表面冒泡像沸騰，經地獄谷步道走過去。', tips: '冬季道路封閉（約 11 月中旬–4 月中旬）不要排；溫泉街步行經地獄谷約 20 分', estimatedCostTwd: 0, tags: ['登別', '沼澤', '溫泉'], localName: '大湯沼', checkedAt: '2026-12-23', openMonths: [4, 5, 6, 7, 8, 9, 10, 11] },
  { id: 'hokkaido-marine-park-nixe', name: '登別尼克斯海洋公園', nearestStation: '登別站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 42.45515, lng: 141.18252, stayMinutes: 150, openHours: '09:00 - 17:00（最終入園 16:30）', summary: '城堡外觀的水族館，企鵝遊行和海豚表演，在 JR 登別站旁不在溫泉街上。', tips: '大人 ¥3,200；登別站步行約 5 分；每年 4 月有約 5 天點檢休館', estimatedCostTwd: 640, tags: ['登別', '水族館', '親子'], localName: '登別マリンパークニクス', checkedAt: '2026-12-23' },
  { id: 'hokkaido-date-jidaimura', name: '登別伊達時代村', nearestStation: '登別站（JR）轉巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 42.46365, lng: 141.15984, stayMinutes: 150, openHours: '09:00 - 17:00（冬季至 16:00）', summary: '江戶時代街景主題園，忍者秀和花魁道中表演，在登別站和溫泉街之間。', tips: '大人 ¥3,300；登別站搭巴士約 6 分；冬季 16:00 閉村', estimatedCostTwd: 660, tags: ['登別', '主題園', '表演'], localName: '登別伊達時代村', checkedAt: '2026-12-23' },
  { id: 'hokkaido-lake-toya', name: '洞爺湖（溫泉街湖畔）', nearestStation: '洞爺站（JR）轉巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 42.56417, lng: 140.81778, stayMinutes: 60, openHours: '湖畔全天（各店不同）', summary: '南岸溫泉街沿湖散步，正對中島和羊蹄山，座標為溫泉街代表點。', tips: 'JR 洞爺站搭巴士約 20 分，回程末班約 18:50；夏季每晚有湖上花火，看完要住溫泉街或叫車', estimatedCostTwd: 100, tags: ['洞爺湖', '湖畔', '溫泉'], localName: '洞爺湖温泉', checkedAt: '2026-12-23' },
  { id: 'hokkaido-usuzan-ropeway', name: '有珠山纜車（洞爺湖展望台）', nearestStation: '洞爺湖溫泉轉巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 42.53899, lng: 140.8604, stayMinutes: 75, openHours: '09:00 - 16:00（季節不同）', summary: '纜車上山頂同時看洞爺湖、昭和新山和太平洋，座標為山麓站。', tips: '來回 ¥2,000；冬季有點檢停駛期，出發前查官網；往昭和新山巴士班次稀疏', estimatedCostTwd: 400, tags: ['洞爺湖', '展望台', '纜車'], localName: '有珠山ロープウェイ', checkedAt: '2026-12-23' },
  { id: 'hokkaido-aji-no-daio', name: '味之大王 登別溫泉店（地獄拉麵）', nearestStation: '登別溫泉巴士總站', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 42.4926, lng: 141.14326, stayMinutes: 45, openHours: '11:30 - 15:00（只賣午餐）', summary: '溫泉街名物地獄拉麵，辣度用「丁目」選，不敢吃辣也有味噌咖哩拉麵。', tips: '只賣午餐；公休資訊各來源不一，出發前建議確認', estimatedCostTwd: 240, tags: ['午餐', '拉麵', '登別'], localName: '味の大王 登別温泉店', checkedAt: '2026-12-23' },
  { id: 'hokkaido-onsen-ichiba', name: '登別溫泉市場', nearestStation: '登別溫泉巴士總站', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 42.49422, lng: 141.14385, stayMinutes: 60, openHours: '11:00 - 21:00', summary: '閻魔堂旁的海鮮市場餐廳，海鮮丼和登別名物閻魔炒麵，午餐時段最寬的保底選擇。', tips: '營業時間各來源寫法不一，出發前建議確認', estimatedCostTwd: 500, tags: ['午餐', '晚餐', '海鮮', '登別'], localName: '温泉市場', checkedAt: '2026-12-23' },
  { id: 'hokkaido-boyotei', name: '望羊蹄（洞爺湖洋食老店）', nearestStation: '洞爺湖溫泉巴士站', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 42.56522, lng: 140.81902, stayMinutes: 60, openHours: '11:00 - 14:30／17:00 - 19:30', summary: '洞爺湖溫泉街的洋食老店，漢堡排和焗烤是招牌，湖畔散步順路吃。', tips: '公休資訊未確認，出發前建議確認', estimatedCostTwd: 350, tags: ['午餐', '晚餐', '洋食', '洞爺湖'], localName: '望羊蹄', checkedAt: '2026-12-23' },
  // 函館
  { id: 'hokkaido-mount-hakodate', name: '函館山纜車（夜景）', nearestStation: '十字街電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 41.76089, lng: 140.71415, stayMinutes: 90, openHours: '10:00 - 21:00（夏季下山末班 22:00）', summary: '纜車 3 分鐘上山頂，扇形市區燈火夾在兩片海之間，座標為山麓站。', tips: '來回 ¥1,800；每年秋季檢修停駛約 3 週；日落前上山卡位', estimatedCostTwd: 360, bestTime: 'evening', tags: ['函館', '夜景', '展望台'], localName: '函館山ロープウェイ', checkedAt: '2026-12-23' },
  { id: 'hokkaido-hakodate-asaichi', name: '函館朝市', nearestStation: '函館站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '美食商圈', lat: 41.77249, lng: 140.72555, stayMinutes: 75, openHours: '05:00 - 14:00（冬季 06:00 開，各店不同）', summary: '函館站旁的海鮮市場，海鮮丼、活烏賊釣、夕張哈密瓜，早餐午餐一起解決。', tips: '下午多數店就收了，排早上；函館站步行約 1 分', estimatedCostTwd: 600, bestTime: 'morning', tags: ['函館', '朝市', '海鮮'], localName: '函館朝市', checkedAt: '2026-12-23' },
  { id: 'hokkaido-hachimanzaka', name: '八幡坂（函館）', nearestStation: '末廣町電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 41.76391, lng: 140.71181, stayMinutes: 30, openHours: '全天可散步（冬季點燈至 22:00）', summary: '石板坡道直通港口，函館最經典的拍照角度，元町散步順路經過。', tips: '冬天坡道結冰很滑，穿防滑鞋', estimatedCostTwd: 0, tags: ['函館', '坡道', '拍照'], localName: '八幡坂', checkedAt: '2026-12-23' },
  { id: 'hokkaido-kanemori', name: '金森紅磚倉庫', nearestStation: '十字街電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '美食商圈', lat: 41.76649, lng: 140.71638, stayMinutes: 75, openHours: '09:30 - 19:00', summary: '港邊紅磚倉庫群改的商場，伴手禮、雜貨、啤酒館，傍晚燈亮最有氣氛。', tips: '十字街電停步行約 5 分；函館站步行約 15 分；冬花火 2027 年 2 月每週五六 18:00 約 10 分，綠之島施放、在倉庫前看，惡天候可能取消', estimatedCostTwd: 300, tags: ['函館', '逛街', '紅磚倉庫'], localName: '金森赤レンガ倉庫', checkedAt: '2026-12-26' },
  { id: 'hokkaido-motomachi', name: '元町（函館洋館坡道區）', nearestStation: '末廣町電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 41.76503, lng: 140.70894, stayMinutes: 75, openHours: '街道全天（各設施不同）', summary: '教會和洋館散布的坡道街區，座標為舊函館區公會堂代表點，和八幡坂一起散步。', tips: '坡道多，穿好走的鞋；公會堂入館 ¥300、12/31–1/3 休', estimatedCostTwd: 100, tags: ['函館', '元町', '洋館', '散步'], localName: '元町', checkedAt: '2026-12-23' },
  { id: 'hokkaido-goryokaku', name: '五稜郭公園・五稜郭塔', nearestStation: '五稜郭公園前電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 41.79467, lng: 140.75391, stayMinutes: 90, openHours: '09:00 - 18:00（塔，公園全天可散步）', summary: '星形要塞公園，塔上看星形全景，春天櫻花、冬天星形點燈。', tips: '塔成人 ¥1,200（2027/4/1 起 ¥1,500）；市電下車步行約 10–15 分', estimatedCostTwd: 240, tags: ['函館', '五稜郭', '賞櫻'], localName: '五稜郭公園・五稜郭タワー', checkedAt: '2026-12-23' },
  { id: 'hokkaido-lucky-pierrot', name: '幸運小丑漢堡 海灣區本店', nearestStation: '末廣町電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 41.76574, lng: 140.71486, stayMinutes: 60, openHours: '10:00 - 21:00（L.O. 20:30）', summary: '函館限定的漢堡店，招牌中華雞腿堡現點現做，金森倉庫旁本店最方便。', tips: '尖峰要排隊；只有函館有分店', estimatedCostTwd: 240, tags: ['午餐', '晚餐', '漢堡', '函館'], localName: 'ラッキーピエロ ベイエリア本店', checkedAt: '2026-12-23' },
  { id: 'hokkaido-kantaro', name: '函太郎 宇賀浦本店（迴轉壽司）', nearestStation: '函館站（JR）轉巴士', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 41.7708, lng: 140.74547, stayMinutes: 60, openHours: '11:00 - 21:00（L.O. 20:45）', summary: '函館在地迴轉壽司本店，津輕海峽海鮮新鮮，離朝市和五稜郭都不遠。', tips: '公休資訊未確認，出發前建議確認', estimatedCostTwd: 600, tags: ['午餐', '晚餐', '壽司', '函館'], localName: '函太郎 宇賀浦本店', checkedAt: '2026-12-23' },
  { id: 'hokkaido-asari-sukiyaki', name: '阿佐利本店（壽喜燒）', nearestStation: '寶來町電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 41.76054, lng: 140.71996, stayMinutes: 90, openHours: '11:00 - 14:00／16:00 - 21:00（週三公休）', summary: '壽喜燒專門店，木造老建築裡吃黑毛和牛，午餐套餐相對划算。', tips: '週三公休；建議預約；營業時間出發前建議確認', estimatedCostTwd: 1200, tags: ['午餐', '晚餐', '壽喜燒', '函館'], localName: 'すき焼き阿さ利本店', checkedAt: '2026-12-23' },
  { id: 'hokkaido-shiyoken', name: '滋養軒（函館鹽味拉麵）', nearestStation: '函館站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 41.77308, lng: 140.73084, stayMinutes: 45, openHours: '11:00 - 13:30（週二至週四公休，只賣午餐）', summary: '函館站附近的鹽味拉麵老店，清澈湯頭配細麵，湯賣完就打烊。', tips: '只賣午餐、週二至週四公休；售完提早結束', estimatedCostTwd: 200, tags: ['午餐', '拉麵', '函館'], localName: '滋養軒', checkedAt: '2026-12-23' },
  { id: 'hokkaido-hakodate-beer-hall', name: '函館啤酒館（金森倉庫）', nearestStation: '十字街電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 41.76656, lng: 140.71705, stayMinutes: 75, openHours: '11:30 - 21:30（L.O. 21:00）', summary: '金森紅磚倉庫裡的啤酒館，自家釀啤酒配成吉思汗和海鮮，逛完倉庫順路晚餐。', tips: '假日 11:00 開；和金森倉庫同一棟', estimatedCostTwd: 700, tags: ['午餐', '晚餐', '啤酒', '函館'], localName: '函館ビヤホール', checkedAt: '2026-12-23' },
  // 函館補池（2026-12-23 Threads 線索逐家查證：自由市場／各店官網或官方 IG／函館・七飯町觀光資料）
  { id: 'hokkaido-coffee-marche', name: 'Coffee Marche（函館自由市場）', nearestStation: '新川町電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 41.7733, lng: 140.73447, stayMinutes: 60, openHours: '07:00 - 15:00（週日公休，依自由市場營業日）', summary: '自由市場裡的喫茶食堂，早上就能吃市場海鮮定食，逛在地市場順路解決早午餐。', tips: '市場週日休；店家時間各來源寫法不一，出發前建議確認', estimatedCostTwd: 350, bestTime: 'morning', tags: ['早餐', '午餐', '海鮮', '函館', '自由市場'], localName: 'コーヒーマルシェ', checkedAt: '2026-12-23' },
  { id: 'hokkaido-cafe-ruska', name: 'CAFE Ruska（末廣町）', nearestStation: '十字街電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 41.7649, lng: 140.71849, stayMinutes: 45, openHours: '09:30 - 16:00（週三、週四、週日公休）', summary: '金森倉庫附近的小咖啡店，熱三明治和肉桂捲配自家咖啡，逛元町中途歇腳。', tips: '座位很少；營業日以官方 IG 公告為準', estimatedCostTwd: 250, tags: ['函館', '咖啡', '甜點'], localName: 'CAFE Ruska', checkedAt: '2026-12-23' },
  { id: 'hokkaido-petite-merveille', name: 'Petite Merveille 金森倉庫店', nearestStation: '十字街電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 41.7667, lng: 140.71746, stayMinutes: 45, openHours: '09:30 - 19:00（依金森倉庫營業日）', summary: '函館洋菓子店，一口大小的舒芙蕾起司蛋糕和南瓜布丁最有名，店內可坐著吃。', tips: '在 BAY 函館內；咖啡座時間較短，出發前建議確認', estimatedCostTwd: 250, tags: ['函館', '甜點', '起司蛋糕'], localName: 'プティ・メルヴィーユ 赤レンガ倉庫BAYはこだて店', checkedAt: '2026-12-23' },
  { id: 'hokkaido-rokkatei-goryokaku', name: '六花亭 五稜郭店', nearestStation: '五稜郭公園前電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 41.79637, lng: 140.75328, stayMinutes: 60, openHours: '09:30 - 17:30（喫茶室 10:30 - 16:00，週四公休）', summary: '五稜郭公園旁的六花亭直營店，買伴手禮還能坐喫茶室吃鬆餅和季節甜點。', tips: '喫茶室週四休、最後點餐 15:30；賣場照常營業', estimatedCostTwd: 300, tags: ['函館', '五稜郭', '甜點', '伴手禮'], localName: '六花亭 五稜郭店', checkedAt: '2026-12-23' },
  { id: 'hokkaido-tachimachi-cape', name: '立待岬', nearestStation: '谷地頭電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 41.74456, lng: 140.72098, stayMinutes: 45, openHours: '全天可散步（冬季車輛通行止，步行可入）', summary: '函館山東南端的斷崖海岬，正對津輕海峽，天氣好能望見青森半島。', tips: '谷地頭電停步行約 15 分上坡；冬季坡道結冰穿防滑鞋', estimatedCostTwd: 0, tags: ['函館', '海景', '散步'], localName: '立待岬', checkedAt: '2026-12-23' },
  { id: 'hokkaido-onuma-park', name: '大沼國定公園', nearestStation: '大沼公園站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '海景散步', lat: 41.985, lng: 140.67, stayMinutes: 150, openHours: '公園全天（遊覽船約 4 月中旬 - 11 月末）', summary: '駒岳腳下的湖沼公園，散策路穿過小島，春到秋可搭島巡遊覽船，冬天湖面結冰。', tips: '函館站搭 JR 約 28–47 分；大沼公園站步行約 5 分到湖邊，別下錯大沼站', estimatedCostTwd: 300, tags: ['函館', '大沼', '湖畔', '散步'], localName: '大沼国定公園', checkedAt: '2026-12-23' },
  { id: 'hokkaido-yamakawa-farm', name: '山川牧場 Milk Plant（大沼）', nearestStation: '大沼站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 41.97207, lng: 140.67822, stayMinutes: 45, openHours: '09:00 - 17:00（11–3月 10:00 - 16:00、週四公休）', summary: '大沼旁的牧場直營店，鮮奶、霜淇淋和牛肉便當，去大沼公園順路停。', tips: '大沼站步行約 10 分；冬季週四休', estimatedCostTwd: 250, tags: ['函館', '大沼', '牧場', '甜點'], localName: '山川牧場ミルクプラント', checkedAt: '2026-12-23' },
  { id: 'hokkaido-king-bear', name: 'KING BEAR 函館站前店（湯咖哩）', nearestStation: '函館站前電停（市電）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 41.77177, lng: 140.72719, stayMinutes: 60, openHours: '11:30 - 15:00／17:30 - 21:00（週三公休）', summary: '函館站旁的湯咖哩店，雞腿和北海道蔬菜泡在香料湯裡，搭車前後都方便。', tips: '公休資訊各來源不一，出發前建議確認', estimatedCostTwd: 350, tags: ['午餐', '晚餐', '湯咖哩', '函館'], localName: 'KING BEAR 函館駅前店', checkedAt: '2026-12-23' },
  // 北海道美食清單補池（2026-12-23 Threads 線索逐家查證官方／店家頁）
  { id: 'hokkaido-yoichiya-otaru', name: 'うに専門店世壱屋 小樽運河店', nearestStation: '南小樽站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.1923, lng: 141.0076, stayMinutes: 60, openHours: '10:00 - 17:00（L.O. 16:30）', summary: '海膽專門店的小樽分店，五種海膽吃比丼是招牌，堺町通逛街順路午餐。', tips: '只賣到傍晚；海膽價格依產地浮動', estimatedCostTwd: 1200, tags: ['午餐', '海膽', '小樽'], localName: 'うに専門店世壱屋 小樽運河店', localAddress: '北海道小樽市堺町2-18', checkedAt: '2026-12-23' },
  { id: 'hokkaido-katsuissen', name: '活一鮮 南3条店（迴轉壽司）', nearestStation: '薄野站（地下鐵）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.0552, lng: 141.3528, stayMinutes: 60, openHours: '11:30 - 15:00／16:00 - 23:00（週末 11:00 起，不定休）', summary: '薄野 NORBESA 地下樓的迴轉壽司，職人現捏北海道海鮮，不能訂位要現場候位。', tips: '不能訂位；尖峰候位久', estimatedCostTwd: 600, tags: ['午餐', '晚餐', '壽司', '札幌'], localName: '回転すし 活一鮮 南3条店', localAddress: '北海道札幌市中央区南3条西5-1-1 ノルベサB1F', checkedAt: '2026-12-23' },
  { id: 'hokkaido-yakitori-bancho', name: 'やきとり番長 札幌大通店', nearestStation: '大通站（地下鐵）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.059558, lng: 141.349561, stayMinutes: 75, openHours: '16:00 - 23:30（週日、假日公休）', summary: '大通站地下直結的燒鳥居酒屋，信州燒鳥配關東煮和日本酒，只賣晚餐。', tips: '週日公休；可訂位', estimatedCostTwd: 700, tags: ['晚餐', '燒鳥', '札幌'], localName: 'やきとり番長 札幌大通り店', localAddress: '北海道札幌市中央区大通西5丁目8 昭和ビルB1F', checkedAt: '2026-12-23' },
  { id: 'hokkaido-kinotoya-farm', name: 'きのとやファーム店（清田）', nearestStation: '清田區役所巴士站', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.00094, lng: 141.44285, stayMinutes: 45, openHours: '10:00 - 20:00（咖啡廳至 19:00，1/1 休）', summary: '札幌洋菓子名店的清田農場店，限定甜點和霜淇淋，離市中心一段路、自駕順路。', tips: '不在市中心，大眾運輸要搭巴士', estimatedCostTwd: 250, tags: ['札幌', '甜點', '咖啡'], localName: 'きのとやファーム店', localAddress: '北海道札幌市清田区清田1条4丁目4-25', checkedAt: '2026-12-23' },
  { id: 'hokkaido-furanoya', name: 'カレーのふらのや（富良野湯咖哩）', nearestStation: '富良野站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '知名餐廳', lat: 43.342983, lng: 142.382594, stayMinutes: 60, openHours: '11:30 - 20:00（不定休）', summary: '富良野湯咖哩名店，道產蔬菜配帶骨雞腿，富良野站步行約 13 分。', tips: '不能訂位；尖峰排隊', estimatedCostTwd: 350, tags: ['午餐', '晚餐', '湯咖哩', '富良野'], localName: 'カレーのふらのや', localAddress: '北海道富良野市弥生町1-46', checkedAt: '2026-12-23' },
  { id: 'hokkaido-tomita-melon', name: 'とみたメロンハウス（中富良野）', nearestStation: '中富良野站（JR）', cityId: 'hokkaido', cityName: '北海道', country: '日本', category: '景點', lat: 43.417917, lng: 142.426522, stayMinutes: 40, openHours: '09:00 - 17:00（僅 5 月中旬 - 10 月中旬）', summary: '富田農場旁的哈密瓜直賣所，切片哈密瓜和哈密瓜霜淇淋，夏天限定。', tips: '冬季休業；和富田農場同一帶', estimatedCostTwd: 300, tags: ['富良野', '甜點', '哈密瓜'], localName: 'とみたメロンハウス', localAddress: '北海道空知郡中富良野町宮町3-32', checkedAt: '2026-12-23', openMonths: [5, 6, 7, 8, 9, 10] },
  // 東京美食清單補池 2026-12-25 逐家查證官方（官網／官方 IG／店家更新資料；座標為地址定位）
  // 早餐
  { id: 'tokyo-pelican-cafe', name: 'Pelican CAFE 淺草店（厚切炭烤吐司）', nearestStation: '田原町站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.707012, lng: 139.791083, stayMinutes: 60, openHours: '09:00 - 17:00（週日公休）', summary: '淺草老舖麵包店的咖啡店，3 公分厚切炭烤吐司與炸火腿三明治是招牌。', tips: '週日公休；三明治平日 11:00 起供應', estimatedCostTwd: 300, tags: ['早餐', '午餐', '咖啡', '淺草'], localName: 'ペリカンカフェ 浅草店', localAddress: '東京都台東区寿3-9-11', checkedAt: '2026-12-25' },
  { id: 'tokyo-february-cafe', name: 'FEBRUARY CAFE（淺草駒形）', nearestStation: '淺草站（都營淺草線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.708304, lng: 139.794653, stayMinutes: 60, openHours: '08:15 - 16:30（不定休）', summary: '用淺草老舖 Pelican 麵包做的厚切吐司，起司吐司、紅豆奶油吐司配焦糖硬布丁。', tips: '已搬到駒形，別去雷門舊址；不定休，出發前看官方 IG', estimatedCostTwd: 300, tags: ['早餐', '午餐', '咖啡', '淺草'], localName: 'フェブラリーカフェ', localAddress: '東京都台東区駒形1-9-8', checkedAt: '2026-12-25' },
  { id: 'tokyo-ginza-brazil', name: '銀座ブラジル 淺草支店（豬排三明治）', nearestStation: '淺草站（筑波快線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.712242, lng: 139.794535, stayMinutes: 60, openHours: '09:00 - 15:00（週三、週四公休）', summary: '不在銀座、在淺草新仲見世通的老喫茶店，元祖里肌豬排三明治與起司吐司有名。', tips: '週三、週四公休；只賣到下午三點', estimatedCostTwd: 350, tags: ['早餐', '午餐', '咖啡', '淺草'], localName: '銀座ブラジル 浅草支店', localAddress: '東京都台東区浅草1-28-2', checkedAt: '2026-12-25' },
  { id: 'tokyo-cafe-aaliya', name: 'CAFE AALIYA（新宿法式吐司）', nearestStation: '新宿三丁目站（東京地鐵丸之內線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.690474, lng: 139.704754, stayMinutes: 60, openHours: '09:00 - 20:30（僅 1/1 公休）', summary: '新宿三丁目地下樓的銅板煎法式吐司名店，配虹吸咖啡，早上九點就開。', tips: '在 B1 容易錯過；假日排隊', estimatedCostTwd: 350, tags: ['早餐', '午餐', '咖啡', '新宿'], localName: 'カフェ アリヤ', localAddress: '東京都新宿区新宿3-1-17', checkedAt: '2026-12-25' },
  { id: 'tokyo-misojyu', name: 'MISOJYU 淺草本店（豚汁飯糰定食）', nearestStation: '淺草站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.711618, lng: 139.793745, stayMinutes: 60, openHours: '08:00 - 16:00（無定休）', summary: '淺草味噌湯專門店，大塊蔬菜角煮豚汁配飯糰，早餐時段 8 點就開。', tips: '只賣到下午四點；尖峰排隊', estimatedCostTwd: 350, tags: ['早餐', '午餐', '淺草'], localName: 'MISOJYU 浅草本店', localAddress: '東京都台東区浅草1-7-5', checkedAt: '2026-12-25' },
  { id: 'tokyo-katsuo-shokudo', name: 'かつお食堂（澀谷現削柴魚飯）', nearestStation: '澀谷站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.654128, lng: 139.702104, stayMinutes: 60, openHours: '08:30 - 13:00（週三、週四公休）', summary: '澀谷鶯谷町的柴魚專門食堂，現削本枯鰹節蓋飯配一番出汁味噌汁，就這一套定食。', tips: '週三、週四與每月 1 日休；只賣早上到中午，可先預約', estimatedCostTwd: 400, tags: ['早餐', '午餐', '澀谷'], localName: 'かつお食堂', localAddress: '東京都渋谷区鶯谷町7-12', checkedAt: '2026-12-25' },
  // 天婦羅・炸豬排・壽喜燒・烏龍麵
  { id: 'tokyo-funabashiya', name: '天ぷら船橋屋 新宿本店', nearestStation: '新宿三丁目站（東京地鐵丸之內線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.69108, lng: 139.703288, stayMinutes: 75, openHours: '11:30 - 21:00（不定休）', summary: '新宿天婦羅老店，胡麻油炸的巨無霸什錦天婦羅是招牌，全天通し營業。', tips: '午餐定食相對划算', estimatedCostTwd: 700, tags: ['午餐', '晚餐', '天婦羅', '新宿'], localName: '天ぷら船橋屋 新宿本店', localAddress: '東京都新宿区新宿3-28-14', checkedAt: '2026-12-25' },
  { id: 'tokyo-tempura-abe', name: '天ぷら阿部 銀座本店', nearestStation: '銀座站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.672081, lng: 139.764529, stayMinutes: 75, openHours: '平日 11:30 - 14:00／17:00 - 21:00、週末 11:30 - 15:00／17:00 - 21:00', summary: '銀座地下樓天婦羅名店，平日午餐大海老天丼性價比高，晚餐是吧台套餐。', tips: '平日午餐常排隊，早點到', estimatedCostTwd: 800, tags: ['午餐', '晚餐', '天婦羅', '銀座'], localName: '天ぷら 阿部 銀座本店', localAddress: '東京都中央区銀座4-3-7', checkedAt: '2026-12-25' },
  { id: 'tokyo-kogane-meguro', name: 'とんかつ目黒こがね（炸豬排）', nearestStation: '目黑站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.63395, lng: 139.71804, stayMinutes: 60, openHours: '11:00 - 14:30／17:30 - 21:30（不定休）', summary: '目黑站旁的炸豬排店，千葉林 SPF 豬里肌厚切多汁，午晚餐分開營業。', tips: '下午休息，別撲空', estimatedCostTwd: 550, tags: ['午餐', '晚餐', '炸豬排', '目黑'], localName: 'とんかつ目黒こがね', localAddress: '東京都品川区上大崎3-3-4', checkedAt: '2026-12-25' },
  { id: 'tokyo-tonkatsu-jp', name: 'tonkatsu.jp 表參道（銘柄豬炸豬排）', nearestStation: '表參道站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.664417, lng: 139.710004, stayMinutes: 75, openHours: '11:30 - 15:30／17:30 - 21:00（週一、週二公休）', summary: '表參道炸豬排名店，全國銘柄豬輪替供應，里肌與腰內都吃得到不同品種。', tips: '週一、週二公休（假日可能調整）', estimatedCostTwd: 900, tags: ['午餐', '晚餐', '炸豬排', '表參道'], localName: 'tonkatsu.jp表参道', localAddress: '東京都港区北青山3-9-9', checkedAt: '2026-12-25' },
  { id: 'tokyo-tarekatsu', name: '新潟カツ丼 タレカツ 本店（水道橋）', nearestStation: '水道橋站（JR 中央線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.699545, lng: 139.755688, stayMinutes: 45, openHours: '11:00 - 22:00（無定休）', summary: '新潟式醬汁豬排丼，薄豬排浸甘辛醬油不沾蛋，平價好吃、全天營業。', estimatedCostTwd: 300, tags: ['午餐', '晚餐', '炸豬排'], localName: '新潟カツ丼 タレカツ 本店', localAddress: '東京都千代田区西神田2-8-9', checkedAt: '2026-12-25' },
  { id: 'tokyo-marugo', name: '丸五（秋葉原炸豬排）', nearestStation: '秋葉原站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.699129, lng: 139.769706, stayMinutes: 75, openHours: '11:30 - 15:00／17:00 - 21:00（週一、週二公休）', summary: '秋葉原百名店炸豬排，厚切低溫慢炸的特里肌與特腰內，只收現金不能訂位。', tips: '週一、週二公休；只收現金，常排隊', estimatedCostTwd: 700, tags: ['午餐', '晚餐', '炸豬排', '秋葉原'], localName: 'とんかつ丸五', localAddress: '東京都千代田区外神田1-8-14', checkedAt: '2026-12-25' },
  { id: 'tokyo-yonekyu', name: '米久本店（淺草牛鍋壽喜燒）', nearestStation: '淺草站（筑波快線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.71592, lng: 139.79371, stayMinutes: 90, openHours: '12:00 - 21:00（週三公休）', summary: '淺草ひさご通的牛鍋老店，只賣上與トク兩種肉的壽喜燒，飯和味噌汁另點。', tips: '週三公休；中午才開', estimatedCostTwd: 1200, tags: ['午餐', '晚餐', '壽喜燒', '淺草'], localName: '米久本店', localAddress: '東京都台東区浅草2-17-10', checkedAt: '2026-12-25' },
  { id: 'tokyo-hachinoki', name: 'しゃぶしゃぶ鉢の木（上野涮涮鍋）', nearestStation: '上野御徒町站（都營大江戶線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.709155, lng: 139.774235, stayMinutes: 90, openHours: '平日 11:30 - 15:30／17:00 - 22:30、週末 11:30 - 22:30', summary: '上野御徒町的和牛涮涮鍋，松阪牛、山形牛配自家製芝麻醬，午餐套餐 CP 值高。', tips: '午餐套餐划算，建議訂位', estimatedCostTwd: 1000, tags: ['午餐', '晚餐', '涮涮鍋', '上野'], localName: 'しゃぶしゃぶ 鉢の木', localAddress: '東京都台東区上野4-7-3', checkedAt: '2026-12-25' },
  { id: 'tokyo-imahan-honten', name: '今半本店（淺草壽喜燒）', nearestStation: '淺草站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.71174, lng: 139.796756, stayMinutes: 90, openHours: '11:30 - 20:30（15:00 - 17:00 休息，週二公休）', summary: '雷門旁新仲見世通的壽喜燒專門店，和國際通的淺草今半是不同公司，別搞混。', tips: '週二公休；下午休息兩小時，個室可預約', estimatedCostTwd: 1800, tags: ['午餐', '晚餐', '壽喜燒', '淺草'], localName: 'すき焼き 今半本店', localAddress: '東京都台東区浅草1-19-7', checkedAt: '2026-12-25' },
  { id: 'tokyo-shabutatsu', name: 'しゃぶ辰 西巣鴨店（一人鍋）', nearestStation: '西巣鴨站（都營三田線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.744117, lng: 139.72881, stayMinutes: 60, openHours: '11:30 - 13:30／17:00 - 19:20（週三、週四公休）', summary: '孤獨美食家出現過的一人鍋壽喜燒涮涮鍋定食，國產牛配飯味噌汁烏龍麵可續。', tips: '週三、週四公休；只收現金，晚餐收得早', estimatedCostTwd: 450, tags: ['午餐', '晚餐', '壽喜燒'], localName: 'しゃぶ辰 西巣鴨店', localAddress: '東京都豊島区西巣鴨4-13-15', checkedAt: '2026-12-25' },
  { id: 'tokyo-shinbori-udon', name: 'うどん屋新堀（代代木烏龍麵）', nearestStation: '代代木站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.684069, lng: 139.70354, stayMinutes: 60, openHours: '平日 11:30 - 15:30／17:30 - 20:30、週六 11:30 - 15:30（週日公休）', summary: '代代木現打烏龍麵，釜玉明太子奶油加帕瑪森是招牌，親子天婦羅拌麵也熱門。', tips: '週日公休；週六只賣午餐', estimatedCostTwd: 400, tags: ['午餐', '晚餐', '烏龍麵'], localName: 'うどん屋 新堀', localAddress: '東京都渋谷区千駄ヶ谷5-23-9', checkedAt: '2026-12-25' },
  { id: 'tokyo-yamacho-udon', name: 'うどん山長（惠比壽烏龍麵）', nearestStation: '惠比壽站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.648244, lng: 139.711051, stayMinutes: 75, openHours: '11:30 - 15:30／17:00 - 22:00（無定休）', summary: '惠比壽柴魚問屋高湯烏龍麵，山長套餐有前菜天婦羅炊飯，粗細麵可選。', tips: '晚餐時段也適合小酌配烏龍麵', estimatedCostTwd: 600, tags: ['午餐', '晚餐', '烏龍麵', '惠比壽'], localName: 'うどん山長', localAddress: '東京都渋谷区恵比寿1-1-5', checkedAt: '2026-12-25' },
  // 甜點咖啡（歸景點，不當正餐）
  { id: 'tokyo-chavaty', name: 'CHAVATY 表參道（茶拿鐵司康）', nearestStation: '表參道站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.668558, lng: 139.712299, stayMinutes: 60, openHours: '10:00 - 20:00（無定休）', summary: '表參道茶專門店，Uva 茶拿鐵、抹茶焙茶拿鐵配司康沾鹽奶油與蜂蜜堅果。', tips: '假日排隊，司康外帶也方便', estimatedCostTwd: 350, tags: ['甜點', '咖啡', '表參道'], localName: 'CHAVATY 表参道', localAddress: '東京都渋谷区神宮前4-6-9', checkedAt: '2026-12-25' },
  { id: 'tokyo-neel', name: 'neel 神宮前（可麗餅咖啡）', nearestStation: '北參道站（東京地鐵副都心線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.673653, lng: 139.710736, stayMinutes: 60, openHours: '10:00 - 20:30（不定休）', summary: '神宮前小巷咖啡，糖奶油可麗餅與腰內豬排三明治有名，梨子茶也受歡迎。', tips: '巷子裡容易錯過；尖峰排隊', estimatedCostTwd: 350, tags: ['甜點', '咖啡', '原宿'], localName: 'neel神宮前', localAddress: '東京都渋谷区神宮前2-19-2', checkedAt: '2026-12-25' },
  { id: 'tokyo-sucre-rie', name: 'シュークリー（人形町泡芙）', nearestStation: '人形町站（東京地鐵日比谷線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.685318, lng: 139.781571, stayMinutes: 40, openHours: '09:30 - 18:00（週日公休）', summary: '人形町泡芙專門店，黑白芝麻脆片泡芙每天三次限量出爐，賣完就沒。', tips: '週日公休；9:30、12:00、17:00 三次販售，外帶為主', estimatedCostTwd: 200, tags: ['甜點', '人形町'], localName: 'シュークリー', localAddress: '東京都中央区日本橋人形町1-5-5', checkedAt: '2026-12-25' },
  { id: 'tokyo-vinefru-ginza', name: 'Vinefru銀座（水果醋刨冰）', nearestStation: '銀座一丁目站（東京地鐵有樂町線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.672342, lng: 139.770159, stayMinutes: 60, openHours: '11:00 - 18:00（週三公休）', summary: '銀座刨冰名店，自家製水果醋加泡沫醬，草莓開心果與黃豆粉求肥刨冰是招牌。', tips: '週三公休；夏天排隊久', estimatedCostTwd: 400, tags: ['甜點', '刨冰', '銀座'], localName: 'ビネフル銀座', localAddress: '東京都中央区銀座1-20-10', checkedAt: '2026-12-25' },
  { id: 'tokyo-le-cafe-v', name: 'LE CAFE V（LV 銀座咖啡廳）', nearestStation: '銀座站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.670076, lng: 139.761934, stayMinutes: 75, openHours: '11:00 - 20:00（不定休）', summary: 'Louis Vuitton 銀座並木通店 7 樓咖啡廳，Monogram 拉花拿鐵配巧克力甜點。', tips: '不能預約，假日要候位', estimatedCostTwd: 900, tags: ['甜點', '咖啡', '銀座'], localName: 'ル・カフェ・ヴィー', localAddress: '東京都中央区銀座7-6-1', checkedAt: '2026-12-25' },
  { id: 'tokyo-le-coin-vert', name: 'Le Coin Vert 神樂坂（可頌）', nearestStation: '飯田橋站（東京地鐵有樂町線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.699899, lng: 139.740629, stayMinutes: 40, openHours: '12:00 - 19:00（週二、週三公休）', summary: '神樂坂法式甜點麵包店，Isigny 奶油可頌與巧克力可頌是招牌，外帶專門。', tips: '週二、週三公休；中午才開，外帶為主', estimatedCostTwd: 250, tags: ['甜點', '麵包', '神樂坂'], localName: 'ル・コワンヴェール神楽坂', localAddress: '東京都新宿区神楽坂2-20-14', checkedAt: '2026-12-25' },
  { id: 'tokyo-kura-coffee', name: '炭火焼珈琲蔵（池袋喫茶店）', nearestStation: '池袋站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.732733, lng: 139.709669, stayMinutes: 60, openHours: '09:00 - 23:30（僅 1/1、1/2 公休）', summary: '池袋西口老喫茶店，炭煎綜合咖啡與水出冰咖啡，開到深夜。', tips: '全席可吸菸，怕煙味的人斟酌', estimatedCostTwd: 250, tags: ['咖啡', '甜點', '池袋'], localName: '炭火焼珈琲 蔵', localAddress: '東京都豊島区西池袋1-39-1', checkedAt: '2026-12-25' },
  { id: 'tokyo-hatou', name: '茶亭羽當（澀谷喫茶店）', nearestStation: '澀谷站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.660475, lng: 139.702593, stayMinutes: 60, openHours: '11:00 - 23:00（無定休）', summary: '澀谷東口老喫茶店，依客人選杯子，戚風蛋糕與南瓜布丁配自家綜合咖啡。', tips: '在 2 樓；假日排隊', estimatedCostTwd: 350, tags: ['咖啡', '甜點', '澀谷'], localName: '茶亭 羽當', localAddress: '東京都渋谷区渋谷1-15-19', checkedAt: '2026-12-25' },
  { id: 'tokyo-mariage-freres', name: 'Mariage Frères 銀座松屋通り店', nearestStation: '銀座站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.671611, lng: 139.76617, stayMinutes: 75, openHours: '11:30 - 20:00（無定休，茶室時間）', summary: '法國紅茶名店的銀座茶室，Marco Polo 紅茶配司康與紅茶果醬，舊本店移遷中改來這家。', tips: '舊銀座本店茶室已結束，別跑錯；這家在松屋通 2 樓', estimatedCostTwd: 700, tags: ['甜點', '紅茶', '銀座'], localName: 'マリアージュ フレール 銀座松屋通り店', localAddress: '東京都中央区銀座4-6-1', checkedAt: '2026-12-25' },
  // 東京免預約 12 家清單補池 2026-12-25 逐家查證（官網／官方社群／店家更新頁；座標為地址定位）
  { id: 'tokyo-roast-beef-ohno', name: 'ローストビーフ大野 秋葉原店（和牛烤牛肉丼）', nearestStation: '秋葉原站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.698418, lng: 139.770601, stayMinutes: 60, openHours: '週一至週六 11:00 - 23:00、週日假日 11:00 - 22:00（無定休）', summary: '黑毛和牛低溫熟成烤牛肉堆成小山，配蛋黃與山葵，飯可免費加大。', tips: '不能訂位，尖峰排隊；地下 1 樓', estimatedCostTwd: 500, tags: ['午餐', '晚餐', '牛肉丼', '秋葉原'], localName: 'ローストビーフ大野 秋葉原店', localAddress: '東京都千代田区外神田1-2-3', checkedAt: '2026-12-25' },
  { id: 'tokyo-menchirashi', name: '麺散（原宿讚岐烏龍麵）', nearestStation: '明治神宮前站（東京地鐵千代田線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.666488, lng: 139.705055, stayMinutes: 60, openHours: '11:30 - 22:00（不定休）', summary: '原宿現打現切現煮讚岐烏龍麵，培根蛋黃起司的カルボナーラ烏龍麵是名物。', tips: '不能訂位，常排隊；年末年始休業', estimatedCostTwd: 350, tags: ['午餐', '晚餐', '烏龍麵', '原宿'], localName: '麺散', localAddress: '東京都渋谷区神宮前6-13-7', checkedAt: '2026-12-25' },
  { id: 'tokyo-asakusa-ushimitsu', name: '浅草牛光（和牛肉壽司御膳）', nearestStation: '淺草站（東武伊勢崎線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.71149, lng: 139.798589, stayMinutes: 75, openHours: '11:30 - 15:30／17:30 - 21:00（不定休）', summary: '淺草站旁黑毛和牛低溫調理肉壽司與肉まぶし御膳，最後還能做茶泡飯。', tips: '可訂位；下午休息，週二出發前先確認有沒有開', estimatedCostTwd: 800, tags: ['午餐', '晚餐', '和牛', '淺草'], localName: '浅草牛光', localAddress: '東京都台東区花川戸1-2-8', checkedAt: '2026-12-25' },
  { id: 'tokyo-center-beef', name: 'センタービーフ 澀谷店（牛排飯）', nearestStation: '澀谷站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.65749, lng: 139.70459, stayMinutes: 60, openHours: '平日 11:00 - 15:00／17:30 - 22:00、週末 11:00 - 22:00（不定休）', summary: '牛排飯專門店，肉量從 S 到メガ自己選，蒜香奶油飯免費，配蒜片一起吃。', tips: '不能訂位；已搬到澀谷 3 丁目，別去宮益坂舊址', estimatedCostTwd: 450, tags: ['午餐', '晚餐', '牛排飯', '澀谷'], localName: 'ステーキライスの店 センタービーフ 渋谷店', localAddress: '東京都渋谷区渋谷3-7-7', checkedAt: '2026-12-25' },
  { id: 'tokyo-masuya-ikebukuro', name: 'ます家 池袋北口店（燒鳥黑關東煮）', nearestStation: '池袋站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.73179, lng: 139.71033, stayMinutes: 90, openHours: '平日 15:00 - 23:30、週末假日 12:00 - 23:00（無定休）', summary: '池袋北口大眾居酒屋，炭火燒鳥焼きとん配關東風黑關東煮與もつ煮，便宜熱鬧。', tips: '不能訂位；站飲為主有少量桌席，全席可吸菸、未成年不可入店', estimatedCostTwd: 600, tags: ['晚餐', '居酒屋', '燒鳥', '池袋'], localName: 'ます家 池袋北口店', localAddress: '東京都豊島区西池袋1-24-3', checkedAt: '2026-12-25' },
  { id: 'tokyo-sidewalk-stand', name: 'SIDEWALK STAND 中目黑（牛肉三明治咖啡）', nearestStation: '中目黑站（東急東橫線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.646921, lng: 139.696697, stayMinutes: 45, openHours: '09:00 - 19:00（無定休）', summary: '目黑川旁自家焙煎咖啡小店，煙燻牛肉起司熱壓魯本三明治配咖啡，散步順路。', tips: '座位很少，外帶沿目黑川走也好；只收無現金支付，時間出發前看官方 IG', estimatedCostTwd: 350, tags: ['咖啡', '三明治', '中目黑'], localName: 'SIDEWALK COFFEE STAND 中目黒店', localAddress: '東京都目黒区青葉台1-23-14', checkedAt: '2026-12-25' },
  { id: 'tokyo-shirotae', name: '西洋菓子しろたえ 赤坂（生起司蛋糕）', nearestStation: '赤坂見附站（東京地鐵銀座線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.676655, lng: 139.735454, stayMinutes: 60, openHours: '週二至週五 10:30 - 19:30、週六 10:30 - 19:00（週一、週日公休；2 樓喫茶至 18:00）', summary: '赤坂老牌洋菓子店，丹麥奶油起司做的生起司蛋糕是招牌，2 樓可以坐著吃。', tips: '週一、週日公休；喫茶不能訂位要排隊，只收現金', estimatedCostTwd: 300, tags: ['甜點', '咖啡', '赤坂'], localName: '西洋菓子 しろたえ', localAddress: '東京都港区赤坂4-1-4', checkedAt: '2026-12-25' },
  { id: 'tokyo-jiichiro-kitte', name: '治一郎 KITTE丸之內店（年輪蛋糕布丁）', nearestStation: '東京站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.679785, lng: 139.764847, stayMinutes: 60, openHours: '11:00 - 21:00（1/1 與法定點檢日休）', summary: '東京站旁 KITTE 裡的年輪蛋糕名店，有咖啡吧台可內用，布丁外帶當伴手禮。', tips: '布丁是外帶品項，店內吃的是年輪蛋糕盤等甜點；舊エキュート東京店已閉店', estimatedCostTwd: 400, tags: ['甜點', '咖啡', '東京站'], localName: '治一郎 ＫＩＴＴＥ丸の内店', localAddress: '東京都千代田区丸の内2-7-2', checkedAt: '2026-12-25' },
  { id: 'tokyo-long-track-foods', name: 'DAILY by LONG TRACK FOODS（鎌倉冰淇淋三明治）', nearestStation: '鎌倉站（JR 橫須賀線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.316977, lng: 139.551202, stayMinutes: 30, openHours: '10:00 - 17:00（週一公休，假日營業）', summary: '鎌倉農協市場裡的小店，厚餅乾夾冰淇淋的三明治是招牌，另有美式大餅乾與司康。', tips: '僅外帶；冰淇淋三明治約 4 月下旬到 10 月末才有，冬天買不到', estimatedCostTwd: 200, tags: ['甜點', '鎌倉'], localName: 'DAILY by LONG TRACK FOODS', localAddress: '神奈川県鎌倉市小町1-13-10', checkedAt: '2026-12-25', openMonths: [5, 6, 7, 8, 9, 10] },
  // 東京甜點補池 2026-12-25（靖雯轉貼觀光客甜點整理，只當線索逐家查證後重寫；
  // 甜點歸景點不進正餐池。不推薦的安東尼蛋撻、gelato pique 可麗餅不補；
  // 治一郎已由同日東京補池加入 KITTE 丸之內店，不重複）
  // Fuuto：富士吉田市官方観光ガイド載下吉田3-12-3、11:00–17:00、週一週二休；
  // 元和菓子職人店主、豆腐屋改建，卡士達布丁 ¥600（2026-12-25 查證）
  { id: 'tokyo-fuji-fuuto', name: 'Fuuto Coffee & Bakeshop（下吉田布丁咖啡）', nearestStation: '下吉田站（富士急行線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.49246, lng: 138.80256, stayMinutes: 45, openHours: '11:00 - 17:00（週一、週二公休）', summary: '下吉田老豆腐店改建的咖啡店，老闆是前和菓子職人，卡士達布丁淋咖啡不淋焦糖，甜度低、口感偏 Q，配手沖剛好。', tips: '週一、週二公休；下吉田站步行約 8 分，爬完新倉山淺間公園下來順路歇腳', estimatedCostTwd: 250, tags: ['富士山', '甜點', '咖啡', '布丁'], localName: 'FUUTO COFFEE AND BAKE SHOP', localAddress: '山梨県富士吉田市下吉田3-12-3', checkedAt: '2026-12-25' },
  // DEPOT：官方 classic-inc.jp／グランスタ載東京站 B1 改札外、平日週六 7:00–23:00、
  // 週日假日 7:00–22:00、無休；懐かしほろ苦プリン ¥700（2026-12-25 查證）
  { id: 'tokyo-depot', name: 'DEPOT（東京車站懷舊布丁）', nearestStation: '東京站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.682222, lng: 139.767384, stayMinutes: 45, openHours: '07:00 - 23:00（週日、假日至 22:00，無定休）', summary: '東京車站地下街的懷舊喫茶吧，招牌是方形的硬式布丁，焦糖帶咖啡苦味不死甜，早上 7 點就開。', tips: '在グランスタ地下北口改札外；布丁假日會賣完，想吃別排太晚', estimatedCostTwd: 250, tags: ['甜點', '咖啡', '布丁', '東京站'], localName: 'Depot', localAddress: '東京都千代田区丸の内1-9-1', checkedAt: '2026-12-25' },
  // 追分だんご本舗：官方 oiwakedango.co.jp 載新宿3-1-22、販賣 10:30–19:00、
  // 喫茶平日 12:00–18:00 週末假日 11:30–18:00（L.O. 17:30）、1/1・1/2 休（2026-12-25 查證）
  { id: 'tokyo-oiwake-dango', name: '追分團子本鋪 新宿本店（傳統糰子）', nearestStation: '新宿三丁目站（東京地鐵丸之內線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.690433, lng: 139.705228, stayMinutes: 40, openHours: '10:30 - 19:00（喫茶平日 12:00 - 18:00、週末假日 11:30 - 18:00，1/1、1/2 休）', summary: '新宿三丁目旁的糰子老店，口味很多，甜醬油、紅豆、七味粉都值得試，喫茶室可以坐著慢慢吃。', tips: '賣完會提早打烊；喫茶室不能訂位，假日先有排隊心理準備', estimatedCostTwd: 200, tags: ['甜點', '糰子', '新宿', '老店'], localName: '追分だんご本舗 新宿本店', localAddress: '東京都新宿区新宿3-1-22', checkedAt: '2026-12-25' },
  // Rockado Factory：商家列表載築地2-14-4、10:00–18:30 賣完為止、不定休；
  // 香草與奶油泡芙招牌（2026-12-25 查證）
  { id: 'tokyo-rockado-factory', name: 'Rockado Factory（築地泡芙）', nearestStation: '築地站（東京地鐵日比谷線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.66753, lng: 139.770891, stayMinutes: 30, openHours: '10:00 - 18:30（賣完提早打烊，不定休）', summary: '築地站旁的泡芙專賣，餅皮烤得酥脆，香草奶油餡給得很滿，現點現灌，吃的時候小心爆餡。', tips: '不定休、賣完就收，築地吃完午餐順路買，別拖到傍晚', estimatedCostTwd: 180, tags: ['甜點', '泡芙', '築地'], localName: 'ロッカドウ ファクトリー', localAddress: '東京都中央区築地2-14-4', checkedAt: '2026-12-25' },
  // 嵐山茶寮：官方 arashiyamasaryo.ikeeiseika.co.jp／商家列表載銀座5-14-5、
  // 週一至週六 8:00–17:30、週日假日 10:00–17:30（L.O. 17:00）；三種烤麻糬、
  // 抹茶提拉米蘇、飯糰與早餐定食（2026-12-25 查證）
  { id: 'tokyo-arashiyama-saryo', name: '嵐山茶寮（銀座烤麻糬抹茶甜點）', nearestStation: '東銀座站（東京地鐵日比谷線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.668762, lng: 139.767413, stayMinutes: 60, openHours: '08:00 - 17:30（週日、假日 10:00 開，L.O. 17:00）', summary: '東銀座的和風茶寮，三種口味烤麻糬一次吃到，抹茶提拉米蘇也推；早上還有飯糰和烤魚早餐定食。', tips: '週日、假日 10 點才開，沒有早餐時段；下午茶時段人多', estimatedCostTwd: 350, tags: ['甜點', '抹茶', '銀座', '早餐'], localName: '嵐山茶寮', localAddress: '東京都中央区銀座5-14-5', checkedAt: '2026-12-25' },
  // コクリコクレープ：商家列表載雪ノ下1-6-4、週一至週六 10:30–18:00、
  // 週日 10:30–17:30、無休、只收現金；1972 年創業小町通排隊名店（2026-12-25 查證）
  { id: 'tokyo-kamakura-coquelicot', name: 'コクリコのクレープ（鎌倉小町通可麗餅）', nearestStation: '鎌倉站（JR 橫須賀線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.32258, lng: 139.55293, stayMinutes: 30, openHours: '10:30 - 18:00（週日、假日至 17:30，無定休）', summary: '小町通 1972 年開到現在的可麗餅名店，蕎麥粉餅皮現點現煎，口味幾十種，檸檬砂糖這種簡單的反而最耐吃。', tips: '常排隊、只收現金；鎌倉站東口步行約 5 分，逛小町通順路買', estimatedCostTwd: 150, tags: ['甜點', '可麗餅', '鎌倉'], localName: 'コクリコクレープ店', localAddress: '神奈川県鎌倉市雪ノ下1-6-4', checkedAt: '2026-12-25' },
  // 鎌倉補池 2026-12-25 查證（小町商店會官方：300+店、無統一公休週二至週四較多休；
  // 豐島屋官網本店 09:00-19:00 週三不定休；鎌倉市平交道引導頁：不要停車道人行道）
  { id: 'tokyo-kamakura-komachi', name: '小町通商店街', nearestStation: '鎌倉站（JR 橫須賀線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '美食商圈', lat: 35.3215, lng: 139.5535, stayMinutes: 90, openHours: '各店不同（多 10:00 - 18:00，無統一公休）', summary: '鎌倉站到鶴岡八幡宮的老街商店街，300 多家店，小吃、甜點、伴手禮邊走邊吃。', tips: '週二到週四公休的店比較多；傍晚很多店就收，排白天逛', estimatedCostTwd: 400, tags: ['商店街', '美食', '伴手禮', '鎌倉'], localName: '小町通り', localAddress: '神奈川県鎌倉市小町・雪ノ下', checkedAt: '2026-12-25' },
  { id: 'tokyo-kamakura-toshimaya', name: '豐島屋本店（鴿子餅乾）', nearestStation: '鎌倉站（JR 橫須賀線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.320366, lng: 139.552702, stayMinutes: 20, openHours: '09:00 - 19:00（週三不定休，假日營業）', summary: '鎌倉代表伴手禮鳩サブレー鴿子奶油餅乾的本店，本店限定的鴿子周邊也只有這裡有。', tips: '週三可能休；若宮大路旁、鎌倉站東口步行約 4 分，逛小町通順路買', estimatedCostTwd: 250, tags: ['伴手禮', '甜點', '鎌倉'], localName: '豊島屋 本店', localAddress: '神奈川県鎌倉市小町2-11-19', checkedAt: '2026-12-25' },
  { id: 'tokyo-kamakura-kokomae', name: '鎌倉高校前平交道', nearestStation: '鎌倉高校前站（江之電）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '海景散步', lat: 35.3067, lng: 139.5008, stayMinutes: 20, openHours: '全天（公共道路平交道）', summary: '灌籃高手片頭的海邊平交道，江之電經過配湘南海岸，拍照停一下就走。', tips: '不要站在車道、人行道或鐵軌上拍照，市府引導到車站旁腰越海獺公園；學校不開放參觀', estimatedCostTwd: 0, tags: ['海景', '拍照', '鎌倉', '江之島'], localName: '鎌倉高校前駅 踏切', localAddress: '神奈川県鎌倉市腰越1丁目', checkedAt: '2026-12-25' },
  // 東京 5 天遊記補池 2026-12-26 逐家查證（官網／官方發布優先；遊記只當線索，
  // 店名站序查證後重寫。聖誕市集只在 11–12 月，openMonths 守門非季節不排）
  { id: 'tokyo-kamotonegi-shinjuku', name: 'らーめん鴨to葱 新宿西口店（鴨湯拉麵）', nearestStation: '新宿西口站（都營大江戶線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.6951, lng: 139.6984, stayMinutes: 60, openHours: '10:00 - 04:00（不定休）', summary: '只用鴨、蔥、水熬湯的鴨拉麵，清爽不膩，名物還有「飲める親子丼」，新宿西口店開到凌晨四點。', tips: 'JR 新宿站改札內另有イイトルミネ店，沒搭車要買入場券；西口店在站外比較好進', estimatedCostTwd: 350, tags: ['午餐', '晚餐', '拉麵', '新宿'], localName: 'らーめん鴨to葱 新宿西口店', localAddress: '東京都新宿区西新宿7-9-12', checkedAt: '2026-12-26' },
  { id: 'tokyo-gyutan-ara-shinjuku', name: '牛たん 荒 新宿西口店（仙台牛舌）', nearestStation: '新宿站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.6889, lng: 139.6980, stayMinutes: 75, openHours: '11:30 - 14:00／17:00 - 23:00（週末假日晚餐至 22:00，年末年始休）', summary: '仙台牛舌專門店，炭火厚切熟成牛舌定食配麥飯、山藥泥和牛尾湯。', tips: '在地下 2 樓；年末年始休業天數各來源不一，跨年先確認', estimatedCostTwd: 700, tags: ['午餐', '晚餐', '牛舌', '新宿'], localName: '牛たん 荒 新宿西口店', localAddress: '東京都新宿区西新宿1-16-4', checkedAt: '2026-12-26' },
  { id: 'tokyo-daikoku-shinjuku', name: '大國藥妝 新宿東口店', nearestStation: '新宿站（東京地鐵丸之內線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.6932, lng: 139.7013, stayMinutes: 40, openHours: '10:05 - 23:50', summary: '新宿東口逛街動線上的藥妝店，開到快半夜，免稅對應，回飯店前補貨順路。', tips: '官方未載固定公休；新宿一帶還有好幾家分店，就近買就好', estimatedCostTwd: 500, tags: ['購物', '藥妝', '新宿'], localName: 'ダイコクドラッグ 新宿東口店', localAddress: '東京都新宿区新宿3-22-6', checkedAt: '2026-12-26' },
  { id: 'tokyo-yoroniku-ebisu', name: '蕃 YORONIKU 惠比壽（燒肉套餐）', nearestStation: '惠比壽站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.6463, lng: 139.7118, stayMinutes: 120, openHours: '17:00 - 24:00（L.O. 23:00，年末年始休）', summary: '南青山よろにく系列的惠比壽店，名物絲綢里肌、松露壽喜燒，套餐制燒肉，只做晚餐。', tips: '預約為主，先訂位；小學生以下孩童謝絕，帶小孩的行程別排這家', estimatedCostTwd: 2800, tags: ['晚餐', '燒肉', '惠比壽'], localName: '蕃 YORONIKU', localAddress: '東京都渋谷区恵比寿1-11-5', checkedAt: '2026-12-26' },
  { id: 'tokyo-ebisu-christmas-marche', name: '惠比壽花園廣場聖誕市集', nearestStation: '惠比壽站（JR 山手線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.6432, lng: 139.7132, stayMinutes: 60, openHours: '平日 17:00 - 20:00、週末假日 12:00 - 20:00（11 月中旬 - 12/25）', summary: '惠比壽花園廣場的歐洲風聖誕市集，雜貨攤位配水晶吊燈和燈飾，晚上氣氛最好。', tips: '只到 12/25，平日傍晚才開，別排白天；市集結束後燈飾還會留一陣子，日期每年查官網', estimatedCostTwd: 400, tags: ['聖誕', '市集', '夜景', '惠比壽'], localName: '恵比寿ガーデンプレイス クリスマスマルシェ', localAddress: '東京都渋谷区恵比寿4-20', checkedAt: '2026-12-26', openMonths: [11, 12], bestTime: 'evening' },
  { id: 'tokyo-roppongi-christmas-market', name: '六本木之丘聖誕市集', nearestStation: '六本木站（東京地鐵日比谷線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.6604, lng: 139.7292, stayMinutes: 60, openHours: '11:00 - 21:00（11 月下旬 - 12/25）', summary: '重現德國斯圖加特聖誕市集，熱紅酒、香腸和德國聖誕雜貨，白天就能逛。', tips: '只到 12/25，入場免費、飲食購物另付；日期每年查官網', estimatedCostTwd: 500, tags: ['聖誕', '市集', '六本木'], localName: '六本木ヒルズ クリスマスマーケット', localAddress: '東京都港区六本木6-10-1', checkedAt: '2026-12-26', openMonths: [11, 12] },
  { id: 'tokyo-fuji-yamanakako', name: '山中湖長池親水公園', nearestStation: '長池親水公園前巴士站（ふじっ湖号）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '自然景觀', lat: 35.427, lng: 138.871, stayMinutes: 45, openHours: '全天（免費入園）', summary: '山中湖東岸看富士山的代表點，湖面倒影和天鵝同框，環湖自駕順路停。', tips: '巴士班次少，先查時刻表；自駕停車場免費', estimatedCostTwd: 0, tags: ['富士山', '山中湖', '湖景'], localName: '山中湖親水公園（長池親水公園）', localAddress: '山梨県南都留郡山中湖村平野3222', checkedAt: '2026-12-26' },
  { id: 'tokyo-fuji-montbell', name: 'mont-bell 富士吉田店（道之驛富士吉田）', nearestStation: 'ふじさんミュージアムパーク前巴士站（富士急巴士）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.459, lng: 138.803, stayMinutes: 40, openHours: '09:00 - 19:00（年中無休）', summary: '河口湖一帶最近的 mont-bell 直營店，在道之驛富士吉田裡，戶外用品補貨點。', tips: '河口湖町內沒有直營店，別在湖邊找；巴士班次少', estimatedCostTwd: 800, tags: ['富士山', '購物', '戶外'], localName: 'モンベル 富士吉田店', localAddress: '山梨県富士吉田市新屋3-7-1', checkedAt: '2026-12-26' },
  { id: 'tokyo-fuji-music-forest', name: '河口湖音樂與森之美術館', nearestStation: '音楽と森の美術館巴士站（河口湖周遊巴士紅線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.522, lng: 138.769, stayMinutes: 75, openHours: '10:00 - 17:30（17:00 最後入館，原則週二、週三休館）', summary: '歐洲庭園裡的音樂盒與自動演奏樂器美術館，園區看得到富士山，停留約一個半小時。', tips: '週二、週三原則休館，假日可能調整，查官網日曆；大人平日 ¥1,800、假日 ¥2,100', estimatedCostTwd: 400, tags: ['富士山', '河口湖', '美術館'], localName: '河口湖 音楽と森の美術館', localAddress: '山梨県南都留郡富士河口湖町河口3077-20', checkedAt: '2026-12-26' },
  { id: 'tokyo-fuji-lawson', name: 'Lawson 富士河口湖町役場前店（富士山拍照點）', nearestStation: '役場入口巴士站（富士急巴士）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.499, lng: 138.756, stayMinutes: 20, openHours: '24 小時', summary: '便利商店屋頂配富士山的經典拍照點，河口湖站步行約 15 分鐘。', tips: '站在人行道拍，不要進馬路或停車場車道，不要擋出入口；跟河口湖站前店是不同家', estimatedCostTwd: 100, tags: ['富士山', '河口湖', '拍照'], localName: 'ローソン 富士河口湖町役場前店', localAddress: '山梨県南都留郡富士河口湖町船津1395-1', checkedAt: '2026-12-26' },
  { id: 'tokyo-fuji-shimoyoshida-honcho', name: '下吉田本町通商店街（富士みち）', nearestStation: '下吉田站（富士急行線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '美食商圈', lat: 35.493, lng: 138.804, stayMinutes: 45, openHours: '各店不同（街道全天可散步）', summary: '昭和復古商店街，街道盡頭就是富士山，招牌街景在本町二丁目路口一帶。', tips: '不要走進車道拍照，依號誌在人行道拍；下吉田站步行約 5 分鐘', estimatedCostTwd: 200, tags: ['富士山', '商店街', '拍照'], localName: '富士みち（本町通り）', localAddress: '山梨県富士吉田市下吉田1-4-21', checkedAt: '2026-12-26' },
  { id: 'tokyo-fuji-apple-pie-lab', name: 'APPLE PIE lab 河口湖（蘋果派專門店）', nearestStation: '河口湖站（富士急行線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.504, lng: 138.771, stayMinutes: 30, openHours: '09:00 - 17:00（年中無休）', summary: '河口湖畔的蘋果派專門店，卡士達蘋果派和信州富士蘋果派，買回去當隔天早餐也好。', tips: '河口湖站步行約 10 分鐘；價格出發前確認', estimatedCostTwd: 150, tags: ['富士山', '河口湖', '甜點', '伴手禮'], localName: 'APPLE PIE lab 河口湖', localAddress: '山梨県南都留郡富士河口湖町浅川1173-1', checkedAt: '2026-12-26' },
  { id: 'tokyo-fuji-idaten', name: '冨士天ぷら いだ天 河口湖店（天婦羅丼）', nearestStation: '河口湖站（富士急行線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '知名餐廳', lat: 35.498751, lng: 138.76625, stayMinutes: 60, openHours: '10:00 - 22:00（無定休）', summary: '河口湖站步行約 3 分鐘的天婦羅店，富士山天丼和海老天丼是招牌，開到晚上十點。', tips: '不能訂位，尖峰排隊；住湖畔旅館沒訂房內餐時，晚餐來這家順路', estimatedCostTwd: 600, tags: ['午餐', '晚餐', '天婦羅', '河口湖'], localName: '冨士天ぷら いだ天 河口湖店', localAddress: '山梨県南都留郡富士河口湖町船津3486-4', checkedAt: '2026-12-26' },
  { id: 'tokyo-gotemba-outlets', name: '御殿場 Premium Outlets', nearestStation: '御殿場站（JR 御殿場線）轉免費接駁', cityId: 'tokyo', cityName: '東京', country: '日本', category: '美食商圈', lat: 35.3073, lng: 138.9656, stayMinutes: 180, openHours: '10:00 - 20:00（12 - 2 月至 19:00，年休館 1 次）', summary: '富士山腳下的大型 outlet，河口湖回東京順路排半天，園區大到要先鎖定想逛的品牌。', tips: '河口湖有富士急 G 線巴士約 60 - 70 分鐘、班次少要預約；回新宿有直達巴士約 100 分鐘，末班先查時刻表', estimatedCostTwd: 2000, tags: ['購物', 'outlet', '富士山'], localName: '御殿場プレミアム・アウトレット', localAddress: '静岡県御殿場市深沢1312', checkedAt: '2026-12-26' },
  // 山梨補池 2026-12-26：旅帖ポケット山梨 95 個只當線索（清單在 JS 互動裡、
  // 抓不到逐站資料，品質無法逐站核對），挑富士五湖缺站逐站查官方後重寫。
  // 富士急官方月曆：時間依日期（12 月平日 10:00-17:00、週末 9:00-18:00）、
  // 休園不定期（2027/1 月休 13、14、20、21、27、28 日）；入園免費、一日券另計
  { id: 'tokyo-fuji-fujiq', name: '富士急樂園（Fuji-Q Highland）', nearestStation: '富士急樂園站（富士急行線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.48695, lng: 138.780556, stayMinutes: 360, openHours: '09:00 - 17:00（依日期不同，休園不定期，出發前查官方月曆）', summary: '富士山腳下的刺激型樂園，FUJIYAMA、高飛車等雲霄飛車出名，也有湯瑪士樂園給小孩；入園免費、設施逐項或一日券。', tips: '休園日不定期、設施常輪流停駛，先查官方月曆；排這站就當半天到整天，別再塞河口湖環湖', estimatedCostTwd: 1400, tags: ['富士山', '主題樂園', '親子'], localName: '富士急ハイランド', localAddress: '山梨県富士吉田市新西原5-6-1', checkedAt: '2026-12-26' },
  // 北口本宮：山梨縣官方觀光載祈禱受付 9:00-16:00 頃、年中無休、
  // 富士山站步行 20 分或巴士淺間神社前下車即達（2026-12-26 查證）
  { id: 'tokyo-fuji-kitaguchi-sengen', name: '北口本宮冨士淺間神社', nearestStation: '淺間神社前巴士站（富士急巴士）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '文化古蹟', lat: 35.47075, lng: 138.792417, stayMinutes: 60, openHours: '境內全天（授與所 08:30 - 17:00，年中無休）', summary: '富士山吉田口登山道的起點，杉木參道又長又安靜，世界遺產構成資產，登山季前很多人來祈願。', tips: '富士山站步行約 20 分、巴士淺間神社前下車就到；參道是碎石路，穿好走的鞋', estimatedCostTwd: 0, tags: ['富士山', '神社', '歷史'], localName: '北口本宮冨士浅間神社', localAddress: '山梨県富士吉田市上吉田5558', checkedAt: '2026-12-26' },
  // 冰穴風穴：官方 mtfuji-cave.com 季節時間表（11/16-2/15 9:00-16:30、
  // 3/16-7/31 9:00-17:00、8/1-10/15 9:00-17:30）；山梨縣官方載 12 月一定期間外年中無休、
  // 入洞大人 ¥350（2026-12-26 查證）
  { id: 'tokyo-fuji-narusawa-ice-cave', name: '鳴澤冰穴', nearestStation: '鳴澤冰穴巴士站（西湖周遊巴士綠線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.474786, lng: 138.666517, stayMinutes: 40, openHours: '09:00 - 17:00（冬季至 16:30、夏季至 17:30，12 月有休洞期間）', summary: '青木原樹海邊的熔岩洞窟，洞裡一年到頭接近零度，冰柱和冰壁夏天看特別涼，天然紀念物。', tips: '洞內濕滑低矮要彎腰，穿防滑鞋；入洞約 15 分，巴士班次少先查時刻表', estimatedCostTwd: 75, tags: ['富士山', '洞窟', '自然'], localName: '鳴沢氷穴', localAddress: '山梨県南都留郡鳴沢村8533', checkedAt: '2026-12-26' },
  { id: 'tokyo-fuji-fugaku-wind-cave', name: '富岳風穴', nearestStation: '富岳風穴巴士站（西湖周遊巴士綠線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.477694, lng: 138.657778, stayMinutes: 40, openHours: '09:00 - 17:00（冬季至 16:30、夏季至 17:30，12 月有休洞期間）', summary: '比冰穴平緩好走的橫穴熔岩洞，過去當天然冰箱存蠶種，洞壁熔岩紋路清楚，天然紀念物。', tips: '跟鳴澤冰穴相距約 1 公里，兩洞一起排；洞內涼，夏天也帶件薄外套', estimatedCostTwd: 75, tags: ['富士山', '洞窟', '自然'], localName: '富岳風穴', localAddress: '山梨県南都留郡富士河口湖町西湖青木ヶ原2068-1', checkedAt: '2026-12-26' },
  // 河口湖美術館：官方 fkchannel.jp 9:30-17:00（最終入館 16:30）、週二休館
  // （假日開館）、展示更換與年末休館、企劃展一般 ¥800（2026-12-26 查證）
  { id: 'tokyo-fuji-kawaguchiko-museum', name: '河口湖美術館', nearestStation: '河口湖美術館巴士站（河口湖周遊巴士紅線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '文化體驗', lat: 35.519259, lng: 138.770686, stayMinutes: 60, openHours: '09:30 - 17:00（16:30 最後入館，週二休館）', summary: '以富士山為主題的繪畫、版畫、攝影收藏，湖畔庭園和展望休息區也能看山，雨天備案剛好。', tips: '週二休館、展示更換期間也休，先查官網月曆；跟音樂森之美術館同一帶', estimatedCostTwd: 170, tags: ['富士山', '河口湖', '美術館', '雨天室內'], localName: '河口湖美術館', localAddress: '山梨県南都留郡富士河口湖町河口3170', checkedAt: '2026-12-26' },
  // 木ノ花美術館：官方 konohana-muse.com 3-11 月 9:00-17:00、12-2 月 10:00-16:00、
  // 不定休（官網逐月公告休業日，2026/12 與 2027/1 都有多日休）、大人 ¥500
  { id: 'tokyo-fuji-konohana-museum', name: '河口湖木之花美術館（貓咪達洋）', nearestStation: '猿まわし劇場・木の花美術館巴士站（河口湖周遊巴士紅線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '文化體驗', lat: 35.524338, lng: 138.764989, stayMinutes: 60, openHours: '09:00 - 17:00（12 - 2 月 10:00 - 16:00，不定休）', summary: '池田晶子《貓咪達洋》瓦奇菲爾德世界的美術館，歐洲小鎮風建築配湖景，附草莓甜點咖啡。', tips: '不定休、官網逐月公告休業日，出發前先查；冬天只開到 16:00', estimatedCostTwd: 105, tags: ['富士山', '河口湖', '美術館', '親子', '雨天室內'], localName: '河口湖木ノ花美術館', localAddress: '山梨県南都留郡富士河口湖町河口3026-1', checkedAt: '2026-12-26' },
  // 遊覽船天晴：官方 fujigokokisen.jp 通常 9:00-16:30、夏 9:00-17:30、
  // 冬 9:30-16:00、一周約 20 分、大人 ¥1,000、年中無休（惡天候停航）
  { id: 'tokyo-fuji-appare-cruise', name: '河口湖遊覽船「天晴」', nearestStation: '遊覽船・纜車入口巴士站（河口湖周遊巴士紅線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '景點', lat: 35.503982, lng: 138.770232, stayMinutes: 50, openHours: '09:00 - 16:30（夏季至 17:30、冬季 09:30 - 16:00，年中無休）', summary: '武田水軍安宅船造型的和風遊覽船，船津浜出發繞河口湖東側一周約 20 分，湖上看富士山。', tips: '河口湖站步行約 10 分；惡天候停航，大人 ¥1,000、未就學免費', estimatedCostTwd: 210, tags: ['富士山', '河口湖', '遊船'], localName: '河口湖遊覧船 天晴', localAddress: '山梨県南都留郡富士河口湖町船津4034', checkedAt: '2026-12-26' },
  // 産屋ヶ崎：山梨縣官方觀光載河口湖大橋北岸、逆富士拍攝點、
  // 河口湖周遊巴士湖山亭うぶや前下車（2026-12-26 查證）
  { id: 'tokyo-fuji-ubuyagasaki', name: '產屋崎（逆富士拍照點）', nearestStation: '湖山亭うぶや前巴士站（河口湖周遊巴士紅線）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '自然景觀', lat: 35.512673, lng: 138.765828, stayMinutes: 30, openHours: '全天（戶外岬角）', summary: '河口湖大橋北岸的岬角，湖面平靜的清晨能拍到富士山倒影的逆富士，櫻花季也好看。', tips: '逆富士要無風清晨，冬天機率較高；停車位少，巴士湖山亭うぶや前下車步行', estimatedCostTwd: 0, tags: ['富士山', '河口湖', '拍照', '湖景'], localName: '産屋ヶ崎', localAddress: '山梨県南都留郡富士河口湖町浅川', checkedAt: '2026-12-26', bestTime: 'morning' },
  // 花之都公園：官方 hananomiyakokouen.jp 4/16-10/15 8:30-17:30、
  // 10/16-4/15 9:00-16:30、12/1-3/15 週二休園（年末年始除外）、
  // 有料區大人 ¥600（冬季免費）；座標 35.439298,138.851302
  { id: 'tokyo-fuji-hananomiyako', name: '山中湖花之都公園', nearestStation: '花の都公園巴士站（ふじっ湖号）', cityId: 'tokyo', cityName: '東京', country: '日本', category: '自然景觀', lat: 35.439298, lng: 138.851302, stayMinutes: 75, openHours: '08:30 - 17:30（10/16 - 4/15 為 09:00 - 16:30，冬季週二休園）', summary: '山中湖畔 30 萬平方公尺花田，鬱金香、向日葵、波斯菊輪流開，花田盡頭就是富士山，冬天有燈飾。', tips: '花季約 4 月下旬到 10 月中旬最盛；12 月到 3 月中週二休園，巴士班次少', estimatedCostTwd: 125, tags: ['富士山', '山中湖', '花園', '拍照'], localName: '山中湖 花の都公園', localAddress: '山梨県南都留郡山中湖村山中1650', checkedAt: '2026-12-26' }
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
  'okinawa-ashibinaa': ['雨天室內', '推車友善'],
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
  'jeju-su-udon': ['一人友善'],
  'kansai-ramen-daisenso': ['一人友善'],
  'seoul-seongsu-gamjatang': ['一人友善'],
  'seoul-jojo-kalguksu': ['一人友善'],
  // 海巡補池 2026-12-22
  'busan-arte-museum': ['雨天室內'],
  'busan-x-the-sky': ['雨天室內', '長輩好走', '推車友善'],
  'busan-subyeon-gukbap': ['一人友善'],
  'busan-31cm-kalguksu': ['一人友善'],
  'jeju-yeondong-bonga': ['一人友善'],
  'okinawa-bise-fukugi': ['長輩好走', '推車友善'],
  // 京阪神餐廳 2026-12-23：吧台咖哩／一人份拉麵／飯糰輕食
  'kansai-kusaka-curry': ['一人友善'],
  'kansai-kiou-dotonbori': ['一人友善'],
  'kansai-onimaru-kawaramachi': ['一人友善'],
  // 北海道 2026-12-23：室內設施／纜車展望／一人份拉麵
  'hokkaido-shiroi-koibito': ['雨天室內', '推車友善'],
  'hokkaido-marine-park-nixe': ['雨天室內', '推車友善'],
  'hokkaido-kitaichi': ['雨天室內'],
  'hokkaido-otaru-music-box': ['雨天室內'],
  'hokkaido-moiwa': ['長輩好走'],
  'hokkaido-mount-hakodate': ['長輩好走'],
  'hokkaido-ichigen': ['一人友善'],
  'hokkaido-santouka': ['一人友善'],
  'hokkaido-aji-no-daio': ['一人友善'],
  'hokkaido-shiyoken': ['一人友善']
}

// 當地語言名稱／地址（2026-12-14 查證：VISITKOREA、VisitJeju、Visit Busan、
// 各景點官網；查不到的站不填，不編造。checkedAt 只填本輪查證過地址的站，
// 代表地址於該日查證，營業時間仍以各站資料為準、出發前建議確認）
const LOCAL_INFO_BY_ID: Record<string, { localName: string; localAddress?: string; checkedAt?: string }> = {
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
  'seoul-everland': { localName: '에버랜드', localAddress: '경기도 용인시 처인구 포곡읍 에버랜드로 199', checkedAt: '2026-12-23' },
  'seoul-changdeokgung': { localName: '창덕궁', localAddress: '서울특별시 종로구 율곡로 99', checkedAt: '2026-12-22' },
  'seoul-bukchon': { localName: '북촌한옥마을', localAddress: '서울특별시 종로구 계동길 37', checkedAt: '2026-12-22' },
  'seoul-ikseon': { localName: '익선동 한옥거리', localAddress: '서울특별시 종로구 수표로28길', checkedAt: '2026-12-22' },
  'seoul-ddp': { localName: '동대문디자인플라자(DDP)', localAddress: '서울특별시 중구 을지로 281', checkedAt: '2026-12-22' },
  'seoul-starfield-library': { localName: '별마당도서관', localAddress: '서울특별시 강남구 영동대로 513', checkedAt: '2026-12-22' },
  'seoul-hangang-banpo': { localName: '반포한강공원', localAddress: '서울특별시 서초구 신반포로11길 40', checkedAt: '2026-12-22' },
  'seoul-forest': { localName: '서울숲', localAddress: '서울특별시 성동구 뚝섬로 273', checkedAt: '2026-12-22' },
  'seoul-insadong': { localName: '인사동', localAddress: '서울특별시 종로구 인사동길', checkedAt: '2026-12-22' },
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
  'jeju-myeongjin': { localName: '명진전복' },
  // 京都 10 家 2026-12-19 查證地址
  'kansai-kyoami-shu': { localName: '清水京あみ', localAddress: '京都府京都市東山区清水1丁目262', checkedAt: '2026-12-19' },
  'kansai-gokago': { localName: 'GOKAGO', localAddress: '京都府京都市東山区清水2-258', checkedAt: '2026-12-19' },
  'kansai-here-kiyomizu': { localName: 'here Kyoto Kiyomizu', localAddress: '京都府京都市東山区清水2-226', checkedAt: '2026-12-19' },
  'kansai-riko-kimono-gion': { localName: '璃光着物レンタル 祇園店', localAddress: '京都府京都市東山区祇園町南側570-261', checkedAt: '2026-12-19' },
  'kansai-sagano-tofu': { localName: '湯豆腐 嵯峨野', localAddress: '京都府京都市右京区嵯峨天龍寺芒ノ馬場町45', checkedAt: '2026-12-19' },
  'kansai-arabica-arashiyama': { localName: '% ARABICA 京都 嵐山', localAddress: '京都府京都市右京区嵯峨天龍寺芒ノ馬場町3-47', checkedAt: '2026-12-19' },
  'kansai-mamemono-taiyaki': { localName: 'まめものとたい焼き 嵐山本店', localAddress: '京都府京都市右京区嵯峨天龍寺芒ノ馬場町40-8', checkedAt: '2026-12-19' },
  'kansai-ramen-daisenso': { localName: 'ラーメン大戦争 京都河原町店', localAddress: '京都府京都市中京区山崎町238', checkedAt: '2026-12-19' },
  'kansai-naruto-taiyaki': { localName: '鳴門鯛焼本舗 三条寺町店', localAddress: '京都府京都市中京区三条通寺町東入石橋町6', checkedAt: '2026-12-19' },
  'kansai-sticks-coffee': { localName: 'STICKS COFFEE 京都押小路', localAddress: '京都府京都市中京区押小路通堺町西入竹屋町158-3', checkedAt: '2026-12-19' },
  'kansai-enryakuji': { localName: '比叡山延暦寺', localAddress: '滋賀県大津市坂本本町4220', checkedAt: '2026-12-19' },
  'kansai-mizuno': { localName: '美津の', localAddress: '大阪府大阪市中央区道頓堀1-4-15', checkedAt: '2026-12-19' },
  'kansai-ajinoya': { localName: '味乃家 本店', localAddress: '大阪府大阪市中央区難波1-7-16', checkedAt: '2026-12-19' },
  'kansai-chibo': { localName: '千房 千日前本店', localAddress: '大阪府大阪市中央区難波千日前11-27', checkedAt: '2026-12-19' },
  'kansai-shizuka-nara': { localName: '釜めし志津香 公園店', localAddress: '奈良県奈良市登大路町59-11', checkedAt: '2026-12-19' },
  'kansai-kasuga-ninaijaya': { localName: '春日荷茶屋', localAddress: '奈良県奈良市春日野町160', checkedAt: '2026-12-19' },
  // 近郊一日遊當地午餐 2026-12-23 查證地址
  'kansai-himeji-yamayoshi': { localName: '炭焼あなご やま義', localAddress: '兵庫県姫路市駅前町301', checkedAt: '2026-12-23' },
  'kansai-himeji-kappatei': { localName: '酒饌亭 灘菊かっぱ亭', localAddress: '兵庫県姫路市東駅前町58', checkedAt: '2026-12-23' },
  'kansai-arima-tosanjin': { localName: '蕎麦 土山人 有馬店', localAddress: '兵庫県神戸市北区有馬町1056', checkedAt: '2026-12-23' },
  'kansai-arima-sojiro': { localName: '竹中肉店 食事処 惣次郎', localAddress: '兵庫県神戸市北区有馬町813', checkedAt: '2026-12-23' },
  'tokyo-fuji-houtou-fudou': { localName: 'ほうとう不動 河口湖駅前店', localAddress: '山梨県南都留郡富士河口湖町船津3631-2', checkedAt: '2026-12-23' },
  'tokyo-fuji-kosaku': { localName: '甲州ほうとう小作 河口湖店', localAddress: '山梨県南都留郡富士河口湖町船津1638-1', checkedAt: '2026-12-23' },
  'tokyo-enoshima-tobiccho': { localName: 'しらす問屋 とびっちょ 江の島本店', localAddress: '神奈川県藤沢市江の島1-6-7', checkedAt: '2026-12-23' },
  // 神戶日午晚餐 2026-12-23 查證地址
  'kansai-kobe-steakland': { localName: 'ステーキランド神戸館', localAddress: '兵庫県神戸市中央区北長狭通1-9-17 三宮興業ビル6F', checkedAt: '2026-12-23' },
  'kansai-kobe-grill-ippei': { localName: 'グリル一平 三宮店', localAddress: '兵庫県神戸市中央区琴ノ緒町5丁目5-26 サンハイツ三宮1F', checkedAt: '2026-12-23' },
  // 鎌倉景點 2026-12-23 查證地址
  'tokyo-kamakura-daibutsu': { localName: '鎌倉大仏殿高徳院', localAddress: '神奈川県鎌倉市長谷4-2-28', checkedAt: '2026-12-23' },
  'tokyo-kamakura-tsurugaoka': { localName: '鶴岡八幡宮', localAddress: '神奈川県鎌倉市雪ノ下2-1-31', checkedAt: '2026-12-23' },
  'tokyo-kamakura-hasedera': { localName: '長谷寺', localAddress: '神奈川県鎌倉市長谷3-11-2', checkedAt: '2026-12-23' },
  'tokyo-kamakura-hokokuji': { localName: '報国寺', localAddress: '神奈川県鎌倉市浄明寺2-7-4', checkedAt: '2026-12-23' },
  // 近郊必吃小點心 2026-12-23 查證地址
  'tokyo-enoshima-asahi': { localName: 'あさひ本店', localAddress: '神奈川県藤沢市江の島1-4-8', checkedAt: '2026-12-23' },
  'tokyo-kamakura-chikaramochi': { localName: '力餅家', localAddress: '神奈川県鎌倉市坂ノ下18-18', checkedAt: '2026-12-23' },
  'kansai-arima-mitsumori': { localName: '三ツ森本店', localAddress: '兵庫県神戸市北区有馬町290-1', checkedAt: '2026-12-23' },
  'kansai-himeji-iseya-tamatsubaki': { localName: '伊勢屋本店 西二階町本店', localAddress: '兵庫県姫路市西二階町84', checkedAt: '2026-12-23' },
  'kansai-nara-nakatanidou': { localName: '中谷堂', localAddress: '奈良県奈良市橋本町29', checkedAt: '2026-12-23' },
  // 海巡補池 2026-12-19 查證地址
  'seoul-geumdwaeji': { localName: '금돼지식당', localAddress: '서울특별시 중구 다산로 149', checkedAt: '2026-12-19' },
  'seoul-manjok-jokbal': { localName: '만족오향족발 시청점', localAddress: '서울특별시 중구 서소문로 134-7', checkedAt: '2026-12-19' },
  'seoul-keunkiwajip': { localName: '큰기와집', localAddress: '서울특별시 종로구 북촌로 22', checkedAt: '2026-12-19' },
  'seoul-seongsu-gamjatang': { localName: '소문난성수감자탕', localAddress: '서울특별시 성동구 연무장길 45', checkedAt: '2026-12-19' },
  'seoul-solsot-hannam': { localName: '솔솥 한남점', localAddress: '서울특별시 용산구 이태원로54가길 26', checkedAt: '2026-12-19' },
  'seoul-jojo-kalguksu': { localName: '조조칼국수 성수점', localAddress: '서울특별시 성동구 성수일로8길 55', checkedAt: '2026-12-19' },
  'okinawa-junglia': { localName: 'ジャングリア沖縄', localAddress: '沖縄県国頭郡今帰仁村呉我山553-1', checkedAt: '2026-12-19' },
  'okinawa-shurijo': { localName: '首里城公園', localAddress: '沖縄県那覇市首里金城町1-2', checkedAt: '2026-12-19' },
  'okinawa-shikinaen': { localName: '識名園', localAddress: '沖縄県那覇市真地421-7', checkedAt: '2026-12-22' },
  'seoul-deoksugung': { localName: '덕수궁', localAddress: '서울특별시 중구 세종대로 99', checkedAt: '2026-12-22' },
  'seoul-national-museum': { localName: '국립중앙박물관', localAddress: '서울특별시 용산구 서빙고로 137', checkedAt: '2026-12-22' },
  'seoul-lotte-sky': { localName: '롯데월드타워 서울스카이', localAddress: '서울특별시 송파구 올림픽로 300', checkedAt: '2026-12-22' },
  'seoul-war-memorial': { localName: '전쟁기념관', localAddress: '서울특별시 용산구 이태원로 29', checkedAt: '2026-12-22' },
  'seoul-the-hyundai': { localName: '더현대 서울', localAddress: '서울특별시 영등포구 여의대로 108', checkedAt: '2026-12-22' },
  'seoul-botanic-park': { localName: '서울식물원', localAddress: '서울특별시 강서구 마곡동로 161', checkedAt: '2026-12-22' },
  'seoul-cheonggyecheon': { localName: '청계천', checkedAt: '2026-12-22' },
  'seoul-naksan-park': { localName: '낙산공원', checkedAt: '2026-12-22' },
  'seoul-yeouido-hangang': { localName: '여의도한강공원', localAddress: '서울특별시 영등포구 여의동로 330', checkedAt: '2026-12-22' },
  'okinawa-tamaudun': { localName: '玉陵', localAddress: '沖縄県那覇市首里金城町1-3', checkedAt: '2026-12-22' },
  'okinawa-shuri-soba': { localName: '首里そば', localAddress: '沖縄県那覇市首里赤田町1-7', checkedAt: '2026-12-22' },
  'okinawa-manzamo': { localName: '万座毛', localAddress: '沖縄県国頭郡恩納村字恩納2767', checkedAt: '2026-12-19' },
  'okinawa-southeast-botanical': { localName: '東南植物楽園', localAddress: '沖縄県沖縄市知花2146', checkedAt: '2026-12-19' },
  'okinawa-ryukyu-mura': { localName: '琉球村', localAddress: '沖縄県国頭郡恩納村山田1130', checkedAt: '2026-12-19' },
  'okinawa-chanya': { localName: 'ラーメン ちゃんや', localAddress: '沖縄県那覇市牧志1-2-30', checkedAt: '2026-12-19' },
  'okinawa-motobu-yakiniku': { localName: '焼肉もとぶ牧場 国際通り店', localAddress: '沖縄県那覇市松尾1-1-2', checkedAt: '2026-12-19' },
  'okinawa-buchi': { localName: '炭火焼肉 ぶち 久茂地店', localAddress: '沖縄県那覇市久茂地3-12-1', checkedAt: '2026-12-19' },
  'tokyo-bazooka-f': { localName: '焼肉バズーカF 新宿総本店', localAddress: '東京都新宿区西新宿7-15-5', checkedAt: '2026-12-19' },
  'tokyo-jojoen-soramachi': { localName: '叙々苑 東京スカイツリータウン・ソラマチ店', localAddress: '東京都墨田区押上1-1-2', checkedAt: '2026-12-19' },
  'tokyo-kagari-ginza': { localName: '銀座 篝 本店', localAddress: '東京都中央区銀座6-4-12', checkedAt: '2026-12-19' },
  'tokyo-imahan-ningyocho': { localName: '人形町今半 人形町本店', localAddress: '東京都中央区日本橋人形町2-9-12', checkedAt: '2026-12-19' },
  'tokyo-kiwamiya-shibuya': { localName: '極味や 渋谷パルコ店', localAddress: '東京都渋谷区宇田川町15-1', checkedAt: '2026-12-19' },
  'tokyo-fuji-oishi-park': { localName: '大石公園', localAddress: '山梨県南都留郡富士河口湖町大石2585', checkedAt: '2026-12-22' },
  'tokyo-fuji-arakura': { localName: '新倉山浅間公園', localAddress: '山梨県富士吉田市浅間2-4-1', checkedAt: '2026-12-22' },
  'tokyo-fuji-oshino': { localName: '忍野八海', localAddress: '山梨県南都留郡忍野村忍草', checkedAt: '2026-12-22' },
  'tokyo-fuji-ropeway': { localName: '富士山パノラマロープウェイ', localAddress: '山梨県南都留郡富士河口湖町浅川1163-1', checkedAt: '2026-12-22' },
  'tokyo-fuji-iyashi': { localName: '西湖いやしの里 根場', localAddress: '山梨県南都留郡富士河口湖町西湖根場2710', checkedAt: '2026-12-22' },
  'tokyo-fuji-kawaguchiko-station': { localName: '河口湖駅', localAddress: '山梨県南都留郡富士河口湖町船津3641', checkedAt: '2026-12-22' },
  'shikoku-tamamo-park': { localName: '史跡高松城跡・玉藻公園', localAddress: '香川県高松市玉藻町2-1', checkedAt: '2026-12-19' },
  'shikoku-engiya': { localName: '人情味酒場 えんぎ屋', localAddress: '香川県高松市古新町10-6', checkedAt: '2026-12-19' },
  'shikoku-yashima': { localName: '屋島寺', localAddress: '香川県高松市屋島東町1808', checkedAt: '2026-12-19' },
  'shikoku-sugidama-takamatsu': { localName: '鮨 酒 肴 杉玉 JR高松駅', localAddress: '香川県高松市浜ノ町1-20', checkedAt: '2026-12-19' },
  'shikoku-o-kaido': { localName: '大街道商店街', localAddress: '愛媛県松山市大街道1丁目・2丁目', checkedAt: '2026-12-19' },
  'shikoku-saka-no-ue': { localName: '坂の上の雲ミュージアム', localAddress: '愛媛県松山市一番町3-20', checkedAt: '2026-12-19' },
  'shikoku-bansuisou': { localName: '萬翠荘', localAddress: '愛媛県松山市一番町3-3-7', checkedAt: '2026-12-19' },
  'shikoku-asuka-no-yu': { localName: '道後温泉別館 飛鳥乃湯泉', localAddress: '愛媛県松山市道後湯之町19-22', checkedAt: '2026-12-19' },
  'shikoku-isaniwa': { localName: '伊佐爾波神社', localAddress: '愛媛県松山市桜谷町173', checkedAt: '2026-12-19' },
  'shikoku-goshiki': { localName: '郷土料理 五志喜 本店', localAddress: '愛媛県松山市三番町3-5-4', checkedAt: '2026-12-19' },
  'shikoku-kotori': { localName: 'ことり', localAddress: '愛媛県松山市湊町3-7-2', checkedAt: '2026-12-19' },
  'shikoku-duet': { localName: 'でゅえっと 市駅前店', localAddress: '愛媛県松山市湊町5-2-1', checkedAt: '2026-12-19' },
  'shikoku-gansui': { localName: '元祖 宇和島鯛めし 丸水 本店', localAddress: '愛媛県松山市大街道3-7-8', checkedAt: '2026-12-19' },
  'shikoku-sushimaru': { localName: '日本料理 すし丸 本店', localAddress: '愛媛県松山市二番町2-3-2', checkedAt: '2026-12-19' },
  'shikoku-hyota': { localName: '中華そば・おでん 瓢太', localAddress: '愛媛県松山市三番町6-1-10', checkedAt: '2026-12-19' },
  'shikoku-akiyoshi-dogo': { localName: '松山鯛めし 秋嘉 道後店', localAddress: '愛媛県松山市道後湯之町12-34', checkedAt: '2026-12-19' },
  'shikoku-shichifukujin': { localName: '郷土料理 七福神 道後本店', localAddress: '愛媛県松山市道後湯之町13-23', checkedAt: '2026-12-19' },
  'shikoku-tengu': { localName: '焼き鳥 てんぐの隠れ家', localAddress: '愛媛県松山市三番町2-5-17', checkedAt: '2026-12-19' },
  // 每週海巡補池 2026-12-22 查證地址
  'busan-huinnyeoul': { localName: '흰여울문화마을', localAddress: '부산광역시 영도구 절영로 194', checkedAt: '2026-12-22' },
  'busan-arte-museum': { localName: '아르떼뮤지엄 부산', localAddress: '부산광역시 영도구 해양로247번길 29', checkedAt: '2026-12-22' },
  'busan-x-the-sky': { localName: '부산엑스더스카이', localAddress: '부산광역시 해운대구 달맞이길 30 엘시티 랜드마크타워 98~100F', checkedAt: '2026-12-22' },
  'busan-lee-jaemo-pizza': { localName: '이재모피자 본점', localAddress: '부산광역시 중구 광복중앙로 31', checkedAt: '2026-12-22' },
  'busan-subyeon-gukbap': { localName: '수변최고돼지국밥 민락본점', localAddress: '부산광역시 수영구 광안해변로370번길 9-32', checkedAt: '2026-12-22' },
  'busan-31cm-kalguksu': { localName: '해운대31cm해물칼국수 해운대시장점', localAddress: '부산광역시 해운대구 구남로41번길 46 1층', checkedAt: '2026-12-22' },
  'busan-jayeondo-saltbread': { localName: '자연도소금빵&자연도해', localAddress: '부산광역시 해운대구 달맞이길62번길 12-1 1층', checkedAt: '2026-12-22' },
  'jeju-yeondong-bonga': { localName: '연동본가', localAddress: '제주특별자치도 제주시 연동 250-5', checkedAt: '2026-12-22' },
  'jeju-podowon': { localName: '포도원흑돼지', localAddress: '제주특별자치도 제주시 수목원길 51', checkedAt: '2026-12-22' },
  'jeju-audrant-bakery': { localName: '오드랑베이커리 함덕점', localAddress: '제주특별자치도 제주시 조천읍 조함해안로 552-3', checkedAt: '2026-12-22' },
  'okinawa-naminoue': { localName: '波上宮', localAddress: '沖縄県那覇市若狭1-25-11', checkedAt: '2026-12-22' },
  'okinawa-matsumoto-agu': { localName: '食彩酒房 まつもと', localAddress: '沖縄県那覇市松山1-10-8 アメィジングビル2F', checkedAt: '2026-12-22' },
  'okinawa-bise-fukugi': { localName: '備瀬のフクギ並木', localAddress: '沖縄県国頭郡本部町備瀬389', checkedAt: '2026-12-22' },
  // 京阪神餐廳 2026-12-23 查證地址
  'kansai-kusaka-curry': { localName: 'クサカカレー 本店', localAddress: '大阪府大阪市中央区南船場3丁目11-27 日宝シルバービル105', checkedAt: '2026-12-23' },
  'kansai-kiou-dotonbori': { localName: '九州らーめん亀王 道頓堀店', localAddress: '大阪府大阪市中央区道頓堀2丁目2-17 忠兵衛ビル1F', checkedAt: '2026-12-23' },
  'kansai-onimaru-kawaramachi': { localName: 'ごちそう焼むすびおにまる 京都四条河原町店', localAddress: '京都府京都市下京区御旅宮本町7', checkedAt: '2026-12-23' }
}

export const PLACES: Place[] = RAW_PLACES.map((p) => {
  const scene = SCENE_TAGS_BY_ID[p.id] || []
  const local = LOCAL_INFO_BY_ID[p.id]
  return {
    ...p,
    tags: [...p.tags, ...scene.filter((t) => !p.tags.includes(t))],
    ...(local ? { localName: local.localName, localAddress: local.localAddress } : {}),
    ...(local?.localAddress
      ? { checkedAt: [p.checkedAt, local.checkedAt || '2026-12-14'].filter(Boolean).sort().at(-1) }
      : {})
  }
})

export function getPlaceById(id: string): Place | undefined {
  return PLACES.find((place) => place.id === id)
}

export function getPlacesByCity(cityId: CityId): Place[] {
  // 多城市組合（tokyo-kansai）：兩城的站都算，先去的城市在前
  const parts = comboParts(cityId)
  if (parts) return [...getPlacesByCity(parts[0]), ...getPlacesByCity(parts[1])]
  return PLACES.filter((place) => place.cityId === cityId)
}
