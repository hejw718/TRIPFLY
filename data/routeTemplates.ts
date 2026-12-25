import type { CityId } from '~/types/travel'

/**
 * 路線範本：網友分享行程只留排法（天數、站序、住宿區、餐別），不存原文。
 * 站點一律引用既有查證池 id；生成器先套同城市同天數範本，再用既有
 * 餐食保證／營業時間／收尾邏輯微調（公休、航班太晚會自動刪站補餐）。
 * 沒有範本的城市天數照舊從零生成。
 */
export interface RouteTemplateStop {
  placeId: string
  meal?: 'breakfast' | 'lunch' | 'dinner'
  /** 範本排法的停留分鐘（覆寫池子預設，避免大站把整天塞爆） */
  stayMinutes?: number
}
export interface RouteTemplateDay {
  title: string
  /** 當晚住宿區（只記區，不記店名） */
  lodgingArea: string
  /** 住宿區中心座標（佔位住宿順路計算用，非真實飯店） */
  lodgingLat: number
  lodgingLng: number
  /** 住宿區查證車站（佔位住宿移動段寫得出搭哪條線，如榮站名城線） */
  lodgingStation?: string
  stops: RouteTemplateStop[]
}
export interface RouteTemplate {
  id: string
  cityId: CityId
  days: number
  style: string
  /** 來源類型與連結（線索出處，內容已查證重排） */
  source: string
  /** 只套這個進出機場（函館 HKD vs 札幌 CTS 同為北海道 3 天要分開） */
  arrivalAirportCode?: string
  /** 自訂目的地範本（福岡）：以目的地名稱比對 */
  destinationName?: string
  dayPlans: RouteTemplateDay[]
}

export const ROUTE_TEMPLATES: RouteTemplate[] = [
  {
    // 沖繩 3 天：北上古宇利住本部 → 水族館南下美國村住那霸 → 那霸收尾。
    // 排法來自 Threads 分享（@szyi_wang 2026/11/11–11/13 三天兩夜），
    // 站點皆為 2026-12-23 查證補入池子的既有 id。
    id: 'okinawa-3d-north',
    cityId: 'okinawa',
    days: 3,
    style: 'classic',
    source: 'https://www.threads.com/@szyi_wang/post/DhSGESdmI93',
    dayPlans: [
      {
        title: '北上古宇利',
        lodgingArea: '本部', lodgingLat: 26.66, lodgingLng: 127.89,
        stops: [
          { placeId: 'okinawa-miyazato-soba', meal: 'lunch' },
          { placeId: 'okinawa-kouri-island', stayMinutes: 60 },
          { placeId: 'okinawa-heart-rock', stayMinutes: 30 },
          { placeId: 'okinawa-sinmay' },
          { placeId: 'okinawa-motobu-farm', meal: 'dinner' }
        ]
      },
      {
        title: '水族館南下',
        lodgingArea: '那霸', lodgingLat: 26.215, lodgingLng: 127.684,
        stops: [
          { placeId: 'okinawa-camel', meal: 'breakfast', stayMinutes: 30 },
          { placeId: 'okinawa-churaumi', stayMinutes: 150 },
          { placeId: 'okinawa-hamaya', meal: 'lunch' },
          { placeId: 'okinawa-american-village', stayMinutes: 90 },
          { placeId: 'okinawa-blueseal-av' },
          { placeId: 'okinawa-ginji', meal: 'dinner', stayMinutes: 75 }
        ]
      },
      {
        title: '那霸收尾',
        lodgingArea: '那霸', lodgingLat: 26.215, lodgingLng: 127.684,
        stops: [
          { placeId: 'okinawa-potama', meal: 'breakfast' },
          { placeId: 'okinawa-parco-city' }
        ]
      }
    ]
  }  ,
  {
    // 函館 3 天：港邊夜景 → 五稜郭元町 → 朝市大沼。排法來自 Threads 分享
    // （@liguoguo461 函館 3 天 3 夜），站點皆既有查證池 id。
    id: 'hakodate-3d',
    cityId: 'hokkaido',
    days: 3,
    style: 'classic',
    source: 'https://www.threads.com/@liguoguo461/post/DhSmcbuk3Lp',
    arrivalAirportCode: 'HKD',
    dayPlans: [
      {
        title: '港邊與夜景', lodgingArea: '函館站', lodgingLat: 41.773, lodgingLng: 140.726,
        stops: [
          { placeId: 'hokkaido-kanemori', stayMinutes: 60 },
          { placeId: 'hokkaido-petite-merveille', stayMinutes: 30 },
          { placeId: 'hokkaido-lucky-pierrot', meal: 'dinner' },
          { placeId: 'hokkaido-mount-hakodate', stayMinutes: 60 }
        ]
      },
      {
        title: '五稜郭與元町', lodgingArea: '函館站', lodgingLat: 41.773, lodgingLng: 140.726,
        stops: [
          { placeId: 'hokkaido-coffee-marche', meal: 'breakfast', stayMinutes: 45 },
          { placeId: 'hokkaido-goryokaku', stayMinutes: 75 },
          { placeId: 'hokkaido-rokkatei-goryokaku', stayMinutes: 40 },
          { placeId: 'hokkaido-kantaro', meal: 'lunch' },
          { placeId: 'hokkaido-motomachi', stayMinutes: 60 },
          { placeId: 'hokkaido-hachimanzaka', stayMinutes: 20 },
          { placeId: 'hokkaido-hakodate-beer-hall', meal: 'dinner' }
        ]
      },
      {
        title: '朝市與大沼', lodgingArea: '函館站', lodgingLat: 41.773, lodgingLng: 140.726,
        stops: [
          { placeId: 'hokkaido-hakodate-asaichi', meal: 'breakfast', stayMinutes: 60 },
          { placeId: 'hokkaido-onuma-park', stayMinutes: 120 },
          { placeId: 'hokkaido-yamakawa-farm', stayMinutes: 30 },
          { placeId: 'hokkaido-king-bear', meal: 'lunch' }
        ]
      }
    ]
  },
  {
    // 北海道 72 小時美食：札幌 → 小樽 → 富良野。排法來自 Threads 清單
    // （@luyanxi373），店家 2026-12-23 查證補池後串成三天。
    id: 'hokkaido-72h-food',
    cityId: 'hokkaido',
    days: 3,
    style: 'food',
    source: 'https://www.threads.com/@luyanxi373/post/DhSCupBkV6Y',
    arrivalAirportCode: 'CTS',
    dayPlans: [
      {
        title: '札幌吃一輪', lodgingArea: '札幌', lodgingLat: 43.062, lodgingLng: 141.354,
        stops: [
          { placeId: 'hokkaido-odori-park', stayMinutes: 45 },
          { placeId: 'hokkaido-katsuissen', meal: 'lunch' },
          { placeId: 'hokkaido-tanukikoji', stayMinutes: 60 },
          { placeId: 'hokkaido-yakitori-bancho', meal: 'dinner' }
        ]
      },
      {
        title: '小樽海膽與運河', lodgingArea: '札幌', lodgingLat: 43.062, lodgingLng: 141.354,
        stops: [
          { placeId: 'hokkaido-otaru-music-box', stayMinutes: 40 },
          { placeId: 'hokkaido-kitaichi', stayMinutes: 45 },
          { placeId: 'hokkaido-yoichiya-otaru', meal: 'lunch' },
          { placeId: 'hokkaido-otaru-canal', stayMinutes: 45 },
          { placeId: 'hokkaido-daruma', meal: 'dinner' }
        ]
      },
      {
        title: '富良野花田咖哩', lodgingArea: '札幌', lodgingLat: 43.062, lodgingLng: 141.354,
        stops: [
          { placeId: 'hokkaido-farm-tomita', stayMinutes: 75 },
          { placeId: 'hokkaido-tomita-melon', stayMinutes: 30 },
          { placeId: 'hokkaido-furanoya', meal: 'lunch' },
          { placeId: 'hokkaido-ningle-terrace', stayMinutes: 45 }
        ]
      }
    ]
  },
  {
    // 福岡 4 天：博多 → 大濠百道 → 太宰府 → 筥崎收尾。排法來自 Threads
    // 推薦清單（@huangpinxuan995）與站方攻略排法，站點為推薦池 id；
    // 餐廳由生成餐食保證從池子補（範本只定景點順序與屋台晚餐）。
    id: 'fukuoka-4d',
    cityId: 'busan',
    days: 4,
    style: 'classic',
    source: 'https://www.threads.com/@huangpinxuan995/post/DhRgE5oja3U',
    destinationName: '福岡',
    dayPlans: [
      {
        title: '博多老城', lodgingArea: '博多', lodgingLat: 33.5902, lodgingLng: 130.4207,
        stops: [
          { placeId: 'kyushu-kushida-shrine' },
          { placeId: 'kyushu-kawabata', stayMinutes: 45 },
          { placeId: 'kyushu-canal-city', stayMinutes: 90 },
          { placeId: 'kyushu-nakasu-yatai', meal: 'dinner' }
        ]
      },
      {
        title: '大濠與百道', lodgingArea: '博多', lodgingLat: 33.5902, lodgingLng: 130.4207,
        stops: [
          { placeId: 'kyushu-ohori-park', stayMinutes: 60 },
          { placeId: 'kyushu-fukuoka-art-museum', stayMinutes: 75 },
          { placeId: 'kyushu-momochi', stayMinutes: 45 },
          { placeId: 'kyushu-fukuoka-tower', stayMinutes: 60 }
        ]
      },
      {
        title: '太宰府', lodgingArea: '博多', lodgingLat: 33.5902, lodgingLng: 130.4207,
        stops: [
          { placeId: 'kyushu-dazaifu', stayMinutes: 90 }
        ]
      },
      {
        title: '筥崎收尾', lodgingArea: '博多', lodgingLat: 33.5902, lodgingLng: 130.4207,
        stops: [
          { placeId: 'kyushu-hakozaki' }
        ]
      }
    ]
  },
  {
    // 京都 4 天：東山 → 嵐山 → 伏見宇治 → 北邊市中心收尾（來源原序伏見宇治在
    // 最後一天，回程日從宇治趕關西機場太趕，查證重排把市中心放回程日）。排法來自 Threads
    // 懶人包（@wang.wang998），站點查證補池後串成四天，住四條河原町一帶。
    // 只套自訂目的地「京都」：京阪神按鈕的 4 天照舊大阪京都混排，不劫持。
    id: 'kyoto-4d',
    cityId: 'kansai',
    days: 4,
    style: 'classic',
    source: 'https://www.threads.com/@wang.wang998/post/DhUN2NSEvFT',
    destinationName: '京都',
    dayPlans: [
      {
        title: '東山老街', lodgingArea: '四條河原町', lodgingLat: 35.0037, lodgingLng: 135.7683,
        stops: [
          { placeId: 'kansai-kiyomizu', stayMinutes: 120 },
          { placeId: 'kansai-yasaka', stayMinutes: 45 },
          { placeId: 'kansai-hanamikoji', stayMinutes: 45 },
          { placeId: 'kansai-kamogawa-shijo', stayMinutes: 30 }
        ]
      },
      {
        title: '嵐山一日', lodgingArea: '四條河原町', lodgingLat: 35.0037, lodgingLng: 135.7683,
        stops: [
          { placeId: 'kansai-arashiyama', stayMinutes: 90 },
          { placeId: 'kansai-tenryuji', stayMinutes: 60 },
          { placeId: 'kansai-nonomiya', stayMinutes: 20 },
          { placeId: 'kansai-sagano-tofu', meal: 'lunch' },
          { placeId: 'kansai-arabica-arashiyama', stayMinutes: 30 },
          { placeId: 'kansai-daiichi-asahi', meal: 'dinner' }
        ]
      },
      {
        title: '伏見與宇治', lodgingArea: '四條河原町', lodgingLat: 35.0037, lodgingLng: 135.7683,
        stops: [
          { placeId: 'kansai-fushimi-inari', stayMinutes: 75 },
          { placeId: 'kansai-gekkeikan', stayMinutes: 60 },
          { placeId: 'kansai-byodoin', stayMinutes: 75 },
          { placeId: 'kansai-nakamura-tokichi', stayMinutes: 45 },
          { placeId: 'kansai-shinpuku-saikan', meal: 'dinner' }
        ]
      },
      {
        title: '北邊與市中心', lodgingArea: '四條河原町', lodgingLat: 35.0037, lodgingLng: 135.7683,
        stops: [
          { placeId: 'kansai-kinkakuji', stayMinutes: 60 },
          { placeId: 'kansai-kitano-tenmangu', stayMinutes: 60 },
          { placeId: 'kansai-nijo-castle', stayMinutes: 90 },
          { placeId: 'kansai-kyoto-gosho', stayMinutes: 60 }
        ]
      }
    ]
  },
  {
    // 大阪 3 天：南邊吃逛（黑門→心齋橋道頓堀→通天閣串炸）→ 環球整天 →
    // 大阪城＋歷史博物館＋梅田收尾。排法來自 Threads 懶人攻略
    // （@liuyuanyuan5566 大阪 3 天 2 夜），來源把環球放第 3 天，
    // 回程日玩整天樂園趕不上飛機，查證重排把環球移到完整天第 2 天。
    // 只套自訂目的地「大阪」：京阪神按鈕的 3 天照舊京阪神混排，不劫持。
    id: 'osaka-3d',
    cityId: 'kansai',
    days: 3,
    style: 'classic',
    source: 'https://www.threads.com/@liuyuanyuan5566/post/DhXYfo3Gfgn',
    destinationName: '大阪',
    dayPlans: [
      {
        title: '南邊吃逛', lodgingArea: '難波', lodgingLat: 34.665, lodgingLng: 135.501,
        stops: [
          { placeId: 'kansai-kuromon-food', meal: 'lunch' },
          { placeId: 'kansai-namba', stayMinutes: 150 },
          { placeId: 'kansai-tsutenkaku', stayMinutes: 60 },
          { placeId: 'kansai-daruma', meal: 'dinner' }
        ]
      },
      {
        title: '環球影城整天', lodgingArea: '難波', lodgingLat: 34.665, lodgingLng: 135.501,
        stops: [
          { placeId: 'kansai-usj' }
        ]
      },
      {
        title: '大阪城與梅田', lodgingArea: '難波', lodgingLat: 34.665, lodgingLng: 135.501,
        stops: [
          { placeId: 'kansai-osaka-castle', stayMinutes: 90 },
          { placeId: 'kansai-osaka-history-museum', stayMinutes: 60 },
          { placeId: 'kansai-umeda', stayMinutes: 45 }
        ]
      }
    ]
  },
  {
    // 名古屋 5 天：城與榮吃逛 → 吉卜力整天 → 麵包超人回榮逛 PARCO 吃燒鳥 →
    // 熱田大須 → 常滑順路去機場。排法來自 Threads 分享
    // （@_orangeqq 名古屋 5 天，吉卜力公園＋麵包超人博物館串連），
    // 站點查證補池後串成五天，住榮。只套自訂目的地「名古屋」。
    id: 'nagoya-5d',
    cityId: 'busan',
    days: 5,
    style: 'classic',
    source: 'https://www.threads.com/@_orangeqq/post/DhVcEoGIy9Y',
    destinationName: '名古屋',
    dayPlans: [
      {
        title: '名古屋城與榮', lodgingArea: '榮', lodgingLat: 35.168, lodgingLng: 136.908, lodgingStation: '榮站（地鐵名城線）',
        stops: [
          { placeId: 'nagoya-castle', stayMinutes: 105 },
          { placeId: 'nagoya-houraiken', meal: 'lunch' },
          { placeId: 'nagoya-harbs-sakae', stayMinutes: 60 },
          { placeId: 'nagoya-oasis21', stayMinutes: 45 },
          { placeId: 'nagoya-yabaton', meal: 'dinner' }
        ]
      },
      {
        title: '吉卜力公園整天', lodgingArea: '榮', lodgingLat: 35.168, lodgingLng: 136.908, lodgingStation: '榮站（地鐵名城線）',
        stops: [
          { placeId: 'nagoya-ghibli-park' },
          // 吉卜力 17:00 閉園，回榮吃手羽先晚餐（不寫園內晚餐）
          { placeId: 'nagoya-yamachan', meal: 'dinner' }
        ]
      },
      {
        title: '麵包超人與榮', lodgingArea: '榮', lodgingLat: 35.168, lodgingLng: 136.908, lodgingStation: '榮站（地鐵名城線）',
        stops: [
          { placeId: 'nagoya-anpanman', stayMinutes: 150 },
          { placeId: 'nagoya-anpanman-peko', meal: 'lunch' },
          { placeId: 'nagoya-parco', stayMinutes: 45 },
          { placeId: 'nagoya-senkame', meal: 'dinner' }
        ]
      },
      {
        title: '熱田與大須', lodgingArea: '榮', lodgingLat: 35.168, lodgingLng: 136.908, lodgingStation: '榮站（地鐵名城線）',
        stops: [
          { placeId: 'nagoya-atsuta-jingu', stayMinutes: 75 },
          { placeId: 'nagoya-miyakishimen', meal: 'lunch' },
          { placeId: 'nagoya-osu', stayMinutes: 120 },
          { placeId: 'nagoya-hanaoka', meal: 'dinner' }
        ]
      },
      {
        title: '常滑去機場', lodgingArea: '榮', lodgingLat: 35.168, lodgingLng: 136.908, lodgingStation: '榮站（地鐵名城線）',
        stops: [
          { placeId: 'nagoya-tokoname', stayMinutes: 90 }
        ]
      }
    ]
  },
  {
    // 東京 5 天富士山：新宿吃逛住西口（隔天富士回遊）→ 河口湖租車環湖住湖畔
    // → Lawson 與下吉田、御殿場 outlet 回新宿吃一蘭、住五反田 → 澀谷表參道
    // 原宿＋聖誕市集（11–12 月才排）→ 成田二航慢慢逛。排法來自使用者
    // 2026-12-26 貼入的東京五天四夜遊記（threads.com 分享，原文連結未附），
    // 站點逐家查證補池後重排；飯店只記住宿區不記店名。
    id: 'tokyo-5d-fuji',
    cityId: 'tokyo',
    days: 5,
    style: 'classic',
    source: 'threads.com 東京五天四夜遊記（使用者 2026-12-26 貼入，原文連結未附）',
    dayPlans: [
      {
        title: '新宿吃逛', lodgingArea: '新宿西口', lodgingLat: 35.695, lodgingLng: 139.6973, lodgingStation: '新宿西口站（都營大江戶線）',
        stops: [
          { placeId: 'tokyo-kamotonegi-shinjuku', meal: 'lunch' },
          { placeId: 'tokyo-shinjuku', stayMinutes: 150 },
          { placeId: 'tokyo-daikoku-shinjuku', stayMinutes: 40 },
          { placeId: 'tokyo-gyutan-ara-shinjuku', meal: 'dinner' }
        ]
      },
      {
        // 富士回遊新宿直達河口湖全車指定席，提前一個月訂；環湖租車約 6 小時
        title: '河口湖環湖', lodgingArea: '河口湖', lodgingLat: 35.504, lodgingLng: 138.768, lodgingStation: '河口湖站（富士急行線）',
        stops: [
          { placeId: 'tokyo-fuji-oshino', stayMinutes: 40 },
          { placeId: 'tokyo-fuji-kosaku', meal: 'lunch' },
          { placeId: 'tokyo-fuji-yamanakako', stayMinutes: 30 },
          { placeId: 'tokyo-fuji-oishi-park', stayMinutes: 40 },
          { placeId: 'tokyo-fuji-montbell', stayMinutes: 30 },
          { placeId: 'tokyo-fuji-music-forest', stayMinutes: 60 },
          { placeId: 'tokyo-fuji-apple-pie-lab', stayMinutes: 20 },
          // 住湖畔溫泉旅館多半房內用餐；沒訂餐的人回河口湖站前吃天丼
          { placeId: 'tokyo-fuji-idaten', meal: 'dinner' }
        ]
      },
      {
        title: '下吉田與御殿場', lodgingArea: '五反田', lodgingLat: 35.6252, lodgingLng: 139.7254, lodgingStation: '五反田站（JR 山手線）',
        stops: [
          { placeId: 'tokyo-fuji-lawson', stayMinutes: 20 },
          { placeId: 'tokyo-fuji-shimoyoshida-honcho', stayMinutes: 45 },
          // outlet 內美食街吃午餐，不另外拉去別處找餐廳
          { placeId: 'tokyo-gotemba-outlets', stayMinutes: 180, meal: 'lunch' },
          { placeId: 'tokyo-ichiran-shinjuku', meal: 'dinner' }
        ]
      },
      {
        // 聖誕市集 openMonths 11–12，非季節自動跳過不硬排
        title: '澀谷表參道原宿', lodgingArea: '五反田', lodgingLat: 35.6252, lodgingLng: 139.7254, lodgingStation: '五反田站（JR 山手線）',
        stops: [
          { placeId: 'tokyo-shibuya', stayMinutes: 120 },
          { placeId: 'tokyo-meiji-harajuku', stayMinutes: 120 },
          { placeId: 'tokyo-tonkatsu-jp', meal: 'lunch' },
          { placeId: 'tokyo-ebisu-christmas-marche', stayMinutes: 45 },
          { placeId: 'tokyo-roppongi-christmas-market', stayMinutes: 60 },
          { placeId: 'tokyo-yoroniku-ebisu', meal: 'dinner' }
        ]
      },
      {
        title: '成田慢慢逛', lodgingArea: '五反田', lodgingLat: 35.6252, lodgingLng: 139.7254, lodgingStation: '五反田站（JR 山手線）',
        stops: []
      }
    ]
  }

]

export function findRouteTemplate(
  cityId: CityId,
  days: number,
  arrivalAirportCode?: string
): RouteTemplate | null {
  return (
    ROUTE_TEMPLATES.find(
      (t) =>
        !t.destinationName &&
        t.cityId === cityId &&
        t.days === days &&
        (!t.arrivalAirportCode || t.arrivalAirportCode === arrivalAirportCode)
    ) ?? null
  )
}

export function findRouteTemplateForDestination(
  destinationName: string,
  days: number
): RouteTemplate | null {
  return (
    ROUTE_TEMPLATES.find(
      (t) => t.destinationName && destinationName.includes(t.destinationName) && t.days === days
    ) ?? null
  )
}
