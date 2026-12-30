import type { PublicItinerary } from '~/types/travel'

// 公開靜態行程詳情頁資料（SEO 長尾流量與廣告變現主力）
export const PUBLIC_ITINERARIES: PublicItinerary[] = [
  {
    slug: 'busan-1-day-express',
    title: '釜山一日快閃購物＋海景順路路線（免走回頭路）',
    seoTitle: '釜山一日遊快閃行程：甘川洞、南浦洞到海雲台膠囊列車順路攻略',
    seoDescription:
      '只有一天玩釜山怎麼排？完整整理西面出發、甘川洞文化村、南浦洞美食、海雲台天空膠囊列車到廣安里夜景的順路時間軸與交通預算。',
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    daysCount: 1,
    travelStyle: '快閃精華・海景＋購物',
    heroGradient: 'from-sky-600 via-cyan-600 to-teal-500',
    highlights: ['上午玩西側文化村＋南浦洞', '下午轉戰東側海雲台膠囊列車', '晚上廣安大橋海景收尾不繞路'],
    totalBudgetTwd: 'NT$ 2,130 / 人（交通 NT$ 280 ＋ 餐飲門票 NT$ 1,850，不含機票住宿）',
    transportMode: '大眾運輸',
    flight: { outboundAirline: '中華航空 China Airlines', returnAirline: '中華航空 China Airlines', outboundFlightNo: 'CI188', returnFlightNo: 'CI189', outboundDepartTime: '02:55', arrivalTime: '06:10', departureTime: '22:30', returnArrivalTime: '00:00' },
    updatedAt: '2026-12-01',
    visitedDate: '2026 年 10 月實訪',
    authorName: 'Mina 釜山筆記',
    authorBio:
      '2026 年 10 月初實際走過這條路線，那天早起去西面吃熱湯飯超醒腦；甘川洞小王子前排了快 35 分鐘，好在下午搭尾浦膠囊列車時海面放晴，從西玩到東完全沒走回頭路。',
    recommendedPasses: [
      {
        id: 'pass-busan-vbp',
        kind: 'attraction-pass',
        name: 'Visit Busan Pass（24H / 48H）',
        provider: 'KKday',
        tag: '加碼景點再評估',
        useDays: 'Day 1 全日',
        priceText: 'NT$ 1,280 起',
        reason: '天空膠囊列車 Pass 不含、要另外買；本頁動線單買即可，若加碼松島纜車、海岸列車、X the SKY 等景點再評估買卡。',
        url: 'https://www.kkday.com/zh-tw/product/138477'
      },
      {
        id: 'pass-busan-wowpass',
        name: 'WOWPASS / T-money 交通儲值卡',
        provider: 'Klook',
        tag: '地鐵公車必備',
        useDays: 'Day 1 全日',
        priceText: 'NT$ 110 起',
        reason: '搭釜山地鐵 1、2 號線與甘川洞社區小巴刷卡免找零，也能於超商消費。',
        url: 'https://www.klook.com/zh-TW/activity/84049-wowpass-card-korea/'
      },
      {
        id: 'pass-busan-airport-transfer',
        kind: 'airport-transfer',
        name: '金海機場 ⇄ 西面／海雲台專車接送',
        provider: 'Trip.com',
        tag: '多人同行省時',
        useDays: '機場往返',
        priceText: '每車 NT$ 1,150 起',
        reason: '紅眼班機或 3–4 人同行時直接專車直達市區，免搬行李轉輕軌。',
        url: 'https://tw.trip.com/airport-transfers/'
      }
    ],
    days: [
      {
        dayNumber: 1,
        title: '西面湯飯早餐 → 甘川洞山城 → 南浦洞美食 → 海雲台膠囊列車 → 廣安里夜景',
        summary: '由西向東橫跨釜山最精華海岸線，善用地鐵 1 號線與 2 號線節省轉乘時間，完全不走回頭路。',
        estimatedTransportTwd: 280,
        estimatedFoodTicketTwd: 1850,
        stops: [
          {
            placeId: 'busan-seomyeon',
            startTime: '08:30',
            endTime: '09:20',
            stayMinutes: 50,
            note: '搭輕軌轉地鐵 2 號線約 1 小時到西面（或計程車約 30 分鐘）；先在西面豬肉湯飯一條街吃熱呼呼早餐並寄放行李最省時（地下街 10:30 才開）。',
            insiderTip:
              '松亭三代豬肉湯飯 08:30 去幾乎免排隊，記得把桌上的蝦醬加一小匙提鮮、韭菜整把拌進熱湯裡；大件行李可以直接鎖在西面站地下連通道寄物櫃。',
            transportHint: '09:20 搭地鐵 1 號線往土城站約 15 分鐘，轉乘綠色小巴上山共約 30 分鐘'
          },
          {
            placeId: 'busan-gamcheon',
            startTime: '09:50',
            endTime: '11:20',
            stayMinutes: 90,
            note: '趁上午光線好且團客較少時逛甘川洞文化村，和小王子合照約留 90 分鐘。',
            insiderTip:
              '小王子雕像 10:30 後很容易排 30–40 分鐘，如果不想等，往前多走 30 公尺的觀景平台側拍整片彩色屋海景幾乎免排隊；記得穿好走防滑的鞋，下坡樓梯偏陡。',
            transportHint: '11:20 搭社區小巴下山至札嘎其或南浦站約 20 分鐘'
          },
          {
            placeId: 'busan-nampo',
            startTime: '11:45',
            endTime: '13:45',
            stayMinutes: 120,
            note: '午餐吃札嘎其海鮮或南浦洞 BIFF 廣場黑糖餅，順逛光復路與樂天百貨。',
            insiderTip:
              'BIFF 廣場元祖種子黑糖餅剛起鍋非常燙口，記得跟老闆要紙杯裝；如果這段想省體力，3 人以上從南浦洞直接叫 Uber 去海雲台比轉地鐵快 20 分鐘。',
            transportHint: '13:45 搭計程車或地鐵 1 號線轉 2 號線至中洞／海雲台約 55 分鐘'
          },
          {
            placeId: 'busan-blueline-mipo',
            startTime: '15:00',
            endTime: '17:00',
            stayMinutes: 120,
            note: '搭乘尾浦往青沙浦天空膠囊列車，下午順光拍海景超美，可順喝青沙浦海景咖啡。',
            insiderTip:
              '夕陽前 15:30–17:00 時段一定要提前 2 週的週二 13:00 上網搶，現場幾乎買不到；車廂內沒有冷氣只有小氣窗，天氣熱記得帶手持電扇。',
            transportHint: '17:00 搭公車或計程車前往廣安里海水浴場約 25 分鐘'
          },
          {
            placeId: 'busan-gwangalli',
            startTime: '17:45',
            endTime: '19:30',
            stayMinutes: 105,
            note: '在廣安里海景餐廳看日落與廣安大橋點燈夜景，週六還可卡位免費無人機秀。',
            insiderTip:
              '週六無人機秀前半小時沙灘就會站滿人，想坐著吹冷氣看，推薦提早 45 分鐘找二樓面海咖啡廳點杯飲料卡窗邊位，視野比擠在沙灘上好很多。',
            transportHint: '19:30 搭計程車往金海機場約 50 分鐘，20:30 前抵達（22:30 班機，提早 2 小時報到）；搭地鐵轉輕軌約 1 小時 10 分鐘，要再提早出發'
          }
        ]
      }
    ],
    faqs: [
      {
        question: '釜山一日遊需要買 Visit Busan Pass 嗎？',
        answer:
          '如果你當天會搭海岸列車（Pass 含海岸列車、不含天空膠囊）、上 X the SKY 展望台又去松島纜車，再評估 24 小時卡；只走本頁基本動線（交通 NT$ 280 ＋ 餐飲與天空膠囊等約 NT$ 1,850 ＝ NT$ 2,130）單買即可。'
      },
      {
        question: '甘川洞文化村到海雲台會不會太遠？',
        answer:
          '兩地分屬釜山東西兩側，搭地鐵約需 50–55 分鐘；建議先玩完西側（甘川洞＋南浦洞）再一次移動到東側（海雲台＋廣安里），完全不走回頭路。'
      },
      {
        question: '海雲台天空膠囊列車需要提前幾天預約？',
        answer:
          '天空膠囊列車於搭乘日前 2 週的週二韓國時間 14:00（台灣時間 13:00）於官網開放預訂；下午 15:00–17:30 熱門夕陽時段非常搶手，建議開賣當天就先訂好。'
      },
      {
        question: '廣安里海灘無人機秀是每週幾點開始？',
        answer:
          '每週六晚間於廣安里海水浴場免費演出兩場：夏令（3–9 月）為 20:00 與 22:00；冬令（10–2 月）為 19:00 與 21:00，每場約 10–12 分鐘（遇強風大雨可能臨時取消）。'
      }
    ]
  },
  {
    slug: 'kansai-5-days-classic',
    title: '大阪＋京都 5 天 4 夜新手不迷路經典行程（環球影城＋清水寺）',
    seoTitle: '大阪京都 5 天 4 夜自由行攻略：環球影城、清水寺、伏見稻荷與大阪城順路排法',
    seoDescription:
      '第一次去關西自由行怎麼排？全程住難波免換飯店，京都一日走伏見稻荷、三十三間堂與清水寺，環球影城獨占一天，大阪城、黑門市場與梅田排同一天，逐日時間與預算估計一次看懂。',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    daysCount: 5,
    travelStyle: '新手首選・都會＋古都',
    heroGradient: 'from-rose-600 via-orange-500 to-amber-500',
    highlights: ['全程住難波免天天換飯店', '京都一日：伏見稻荷＋三十三間堂＋清水寺', '環球影城全日、大阪城市區一天排完'],
    totalBudgetTwd: 'NT$ 9,130 / 人（交通 NT$ 1,380 ＋ 餐飲門票 NT$ 7,750，不含機票住宿；以 ¥1≈NT$0.2 粗估）',
    transportMode: '大眾運輸',
    flight: { outboundAirline: '長榮航空 EVA Air', returnAirline: '長榮航空 EVA Air', outboundFlightNo: 'BR132', returnFlightNo: 'BR131', outboundDepartTime: '08:30', arrivalTime: '12:10', departureTime: '13:10', returnArrivalTime: '15:20' },
    updatedAt: '2026-12-23',
    authorName: '阿凱在關西',
    authorBio:
      '這份是照現在的排法重新整理查證的路線，不是實走紀錄：全程住難波，京都、環球影城、大阪市區各排一天，回程日只吃早餐就去機場。班機時刻、票價與營業時間出發前再對一次官方公告。',
    recommendedPasses: [
      {
        id: 'pass-kansai-rapit',
        name: '南海電鐵 Rapi:t 特急電子車票',
        provider: 'Klook',
        tag: '關西機場直達難波',
        useDays: 'Day 1 · Day 5',
        priceText: 'NT$ 295 起',
        reason: '約 34–38 分鐘直達南海難波站、全車對號座；現場買普通席 ¥1,490，預購電子票通常便宜一點。',
        url: 'https://www.klook.com/zh-TW/activity/599-nankai-line-airport-express-osaka/'
      },
      {
        id: 'pass-kansai-keihan',
        name: '京阪電車大阪・京都 1 日券',
        provider: 'KKday',
        tag: '先算單買再決定',
        useDays: 'Day 2',
        priceText: '¥1,650（大人）',
        reason: '這天京阪電車單買合計約 ¥1,470（淀屋橋⇄祇園四條各 ¥490、京都市區兩段短程），比 1 日券便宜，刷 ICOCA 就好；有加排宇治或石清水八幡宮再考慮買券，價格出發前查販售頁。',
        url: 'https://www.kkday.com/zh-tw/product/19255'
      },
      {
        id: 'pass-kansai-rail',
        name: 'ICOCA 交通卡（關西通用）',
        provider: 'Trip.com',
        tag: '跨公司免買票',
        useDays: 'Day 2 – Day 4',
        priceText: '儲值使用',
        reason: '這趟會搭京阪、阪神、JR 與大阪地鐵不同公司，刷 ICOCA 最方便；JR 周遊券涵蓋不到京阪與阪神，不建議買。',
        url: 'https://tw.trip.com/things-to-do/detail/38315578/'
      }
    ],
    days: [
      {
        dayNumber: 1,
        title: '關西機場抵達 → 難波放行李 → 道頓堀・心齋橋＋大阪燒晚餐',
        summary: '中午落地，搭南海電鐵直達難波，下午逛道頓堀與心齋橋，晚餐吃大阪燒，不排遠景點。',
        estimatedTransportTwd: 300,
        estimatedFoodTicketTwd: 1600,
        stayHotel: {
          name: '難波東方飯店（Namba Oriental Hotel）',
          areaNote: '南海難波站步行約 3 分・全程住難波免換飯店，京都、環球影城都順路'
        },
        stops: [
          {
            placeId: 'kansai-kix',
            startTime: '12:10',
            endTime: '13:10',
            stayMinutes: 60,
            note: '入境領行李約抓 60 分鐘，午餐先在機上或機場簡單吃，再搭南海電鐵進難波。',
            transportHint: '南海電鐵 Rapi:t 特急約 34–38 分鐘直達南海難波站，步行到飯店放行李'
          },
          {
            placeId: 'kansai-namba',
            startTime: '14:45',
            endTime: '17:45',
            stayMinutes: 180,
            note: '放完行李逛心齋橋筋商店街、道頓堀跑跑人看板與運河，藥妝先買大件的，回飯店放下再吃晚餐。',
            insiderTip: '第一天不要把購物買滿，後面幾天還會經過難波；先確認飯店到南海難波站的走法，回程日才不會拖行李迷路。',
            transportHint: '步行約 5 分鐘到味乃家本店'
          },
          {
            placeId: 'kansai-ajinoya',
            startTime: '18:00',
            endTime: '19:15',
            stayMinutes: 75,
            note: '晚餐吃難波大阪燒（週一公休，排這天是週一時改吃道頓堀其他店）；吃完散步看道頓堀夜景回飯店。'
          }
        ]
      },
      {
        dayNumber: 2,
        title: '京都經典一日：伏見稻荷 → 三十三間堂 → 清水寺・二年坂',
        summary: '08:00 從難波出發，京阪電車一路串伏見稻荷、七條與清水五條，避開京都公車塞車；晚餐在河原町吃拉麵再回大阪。',
        estimatedTransportTwd: 380,
        estimatedFoodTicketTwd: 1100,
        stayHotel: {
          name: '難波東方飯店（Namba Oriental Hotel）',
          areaNote: '續住難波，京都當天來回，不用拖行李換飯店'
        },
        stops: [
          {
            placeId: 'kansai-fushimi-inari',
            startTime: '09:15',
            endTime: '10:45',
            stayMinutes: 90,
            note: '從難波搭地鐵御堂筋線到淀屋橋（¥190）轉京阪本線至伏見稻荷站（¥480），含轉乘約 1 小時 15 分。先拍千本鳥居，往上走過奧社奉拜所人潮就少很多，不用爬到山頂。',
            insiderTip: '伏見稻荷全天開放、免門票；想拍空景就早點到，參道小吃留到下山再買。',
            transportHint: '京阪本線伏見稻荷站 → 七條站，步行約 7 分鐘到三十三間堂，共約 25 分鐘'
          },
          {
            placeId: 'kansai-sanjusangendo',
            startTime: '11:15',
            endTime: '12:15',
            stayMinutes: 60,
            note: '看千尊千手觀音像，門票大人 ¥600；11 月中到 3 月底 09:00–16:00、其他月份 08:30–17:00，閉門前 30 分鐘停止受理。',
            transportHint: '步行或搭一站京阪到清水五條，往四條河原町方向走約 20 分鐘吃午餐'
          },
          {
            placeId: 'kansai-onimaru-kawaramachi',
            startTime: '12:45',
            endTime: '13:30',
            stayMinutes: 45,
            note: '午餐在四條河原町吃烤飯糰，輕食墊胃，把下午留給清水寺慢慢逛；想吃正餐就改河原町周邊餐廳，時間一樣抓 45–60 分鐘。',
            transportHint: '步行經祇園、三年坂上坡到清水寺約 25 分鐘，怕累就從清水五條站搭計程車到茶碗坂口'
          },
          {
            placeId: 'kansai-kiyomizu',
            startTime: '14:00',
            endTime: '16:30',
            stayMinutes: 150,
            note: '參拜清水寺本堂舞台（門票大人約 ¥500，官方頁未標金額、出發前確認），順著三年坂、二年坂一路逛回祇園；下坡逛老街比上坡輕鬆。',
            insiderTip: '清水寺 06:00–18:00（季節有變動）；下午二年坂人多，拍照點到為止，把時間留給本堂與音羽之瀧。',
            transportHint: '步行約 15 分鐘回四條河原町吃晚餐'
          },
          {
            placeId: 'kansai-ramen-daisenso',
            startTime: '17:30',
            endTime: '18:30',
            stayMinutes: 60,
            note: '晚餐在京都河原町吃拉麵，吃完從祇園四條站搭京阪本線回淀屋橋（¥490、約 50 分鐘）轉地鐵回難波飯店。'
          }
        ]
      },
      {
        dayNumber: 3,
        title: '日本環球影城（USJ）全日暢玩',
        summary: '樂園獨占整天：開園前到場、午餐在園內吃，傍晚回難波吃拉麵晚餐。',
        estimatedTransportTwd: 200,
        estimatedFoodTicketTwd: 2900,
        stayHotel: {
          name: '難波東方飯店（Namba Oriental Hotel）',
          areaNote: '續住難波，阪神難波線轉 JR 夢咲線約 30 分鐘到環球城站'
        },
        stops: [
          {
            placeId: 'kansai-usj',
            startTime: '08:30',
            endTime: '19:00',
            stayMinutes: 630,
            note: '從難波搭阪神難波線到西九條轉 JR 夢咲線至環球城站（約 30 分鐘），建議開園前 30 分到大門排安檢；整日玩超級任天堂世界、哈利波特與小小兵樂園，午餐在園內吃。1 日券大人 ¥8,400–11,900 依日期不同，預算以平日約 ¥9,400 粗估，買票前看官方價格日曆，任天堂世界人多時要另外抽整理券。',
            insiderTip: '開園時間每天不同，出發前查官方公告；表定開園前常提早放人，提早到比買快速通關更划算。',
            transportHint: '19:00 離園，JR 夢咲線轉阪神難波線回難波約 30 分鐘'
          },
          {
            placeId: 'kansai-kiou-dotonbori',
            startTime: '19:45',
            endTime: '20:45',
            stayMinutes: 60,
            note: '回道頓堀吃番茄起司拉麵當晚餐，營業到深夜，玩到閉園再吃也來得及。'
          }
        ]
      },
      {
        dayNumber: 4,
        title: '大阪市區一日：大阪城 → 黑門市場 → 梅田百貨',
        summary: '上午大阪城天守閣，午餐咖哩、下午黑門市場吃小吃，傍晚梅田逛街，晚餐回道頓堀吃烏龍麵。',
        estimatedTransportTwd: 200,
        estimatedFoodTicketTwd: 1900,
        stayHotel: {
          name: '難波東方飯店（Namba Oriental Hotel）',
          areaNote: '續住難波，大阪市區景點搭地鐵都在 25 分鐘內'
        },
        stops: [
          {
            placeId: 'kansai-osaka-castle',
            startTime: '09:30',
            endTime: '11:30',
            stayMinutes: 120,
            note: '難波搭地鐵約 25 分鐘到大阪城公園一帶，步行入城參觀天守閣；開館 09:00–18:00（17:30 最後入館、12/28–1/1 休館），入館料大人 ¥1,200。',
            insiderTip: '大阪城公園很大，從森之宮站或大阪城公園站走進天守閣都要十幾分鐘，別把集合時間抓太緊。',
            transportHint: '地鐵回心齋橋約 20 分鐘吃午餐'
          },
          {
            placeId: 'kansai-kusaka-curry',
            startTime: '12:00',
            endTime: '13:00',
            stayMinutes: 60,
            note: '午餐吃心齋橋歐風咖哩（11:30–16:00、週二週三公休，排這天遇到公休就改道頓堀周邊吃）。',
            transportHint: '步行約 15 分鐘到黑門市場'
          },
          {
            placeId: 'kansai-kuromon',
            startTime: '13:30',
            endTime: '15:00',
            stayMinutes: 90,
            note: '黑門市場吃海鮮小吃、買伴手禮；多數店家 09:00–17:00，下午去剛好，太晚到很多攤會收。',
            transportHint: '日本橋站搭地鐵到梅田約 15 分鐘'
          },
          {
            placeId: 'kansai-umeda',
            startTime: '15:30',
            endTime: '18:00',
            stayMinutes: 150,
            note: '梅田逛阪急、LUCUA 與 Grand Front，傍晚可上藍天大廈空中庭園看夜景（門票另計，不在預算表內）。',
            transportHint: '地鐵御堂筋線梅田 → 難波約 10 分鐘（¥240）'
          },
          {
            placeId: 'kansai-imai',
            startTime: '18:30',
            endTime: '19:30',
            stayMinutes: 60,
            note: '晚餐回道頓堀吃今井烏龍麵，吃完回飯店整理行李，明天早班機不要拖太晚。'
          }
        ]
      },
      {
        dayNumber: 5,
        title: '難波早餐 → 10:40 抵達關西機場返程',
        summary: 'BR131 約 13:10 起飛，提早 2.5 小時到機場：只排早餐，不排景點，10:00 從難波搭車。',
        estimatedTransportTwd: 300,
        estimatedFoodTicketTwd: 250,
        stops: [
          {
            placeId: 'kansai-komeda-namba',
            startTime: '08:30',
            endTime: '09:30',
            stayMinutes: 60,
            note: '退房後到南海難波站樓下的客美多吃早餐（07:00 開，11:00 前點咖啡送吐司），吃完直接上樓搭車；商店多半 10:00 才開，這天不要排採買，伴手禮前一天先買好。551 蓬萊本店 10:00 才開，趕車這天吃不到，前一天先買。',
            transportHint: '10:00 南海難波站搭 Rapi:t 特急約 34–38 分鐘到關西機場'
          },
          {
            placeId: 'kansai-kix',
            startTime: '10:40',
            note: '建議起飛前 2.5 小時抵機場辦理登機與退稅；班機時刻依季節調整，照自己班機起飛時間回推從難波出發即可。'
          }
        ]
      }
    ],
    faqs: [
      {
        question: '第一次去大阪京都，建議每天換飯店，還是全程住大阪難波？',
        answer:
          '5 天行程建議全程住大阪難波或梅田：往返京都單程約 1 小時 15 分鐘、環球影城約 30 分鐘，省去天天收行李與拖行李找寄物櫃的疲勞。想玩神戶的話，把 Day 4 大阪市區換成神戶一日（難波搭阪神電車到三宮約 45 分鐘），大阪城就排進 Day 1 下午或提早一天。'
      },
      {
        question: '關西機場到難波搭南海電鐵好，還是 JR HARUKA？',
        answer:
          '飯店在難波、心齋橋一律選南海電鐵 Rapi:t 最直達（約 34–38 分鐘、現場普通席 ¥1,490）；若飯店在京都車站、天王寺或新大阪，則選 JR HARUKA 免轉車。'
      },
      {
        question: '京都那天需要買京阪電車 1 日券嗎？',
        answer:
          '這份排法京阪電車單買合計約 ¥1,470，比大阪・京都 1 日券 ¥1,650 便宜，刷 ICOCA 就好；有加排宇治、石清水八幡宮等要多次進出站的行程，再買 1 日券才划算。'
      },
      {
        question: '回程日還能排清水寺或大阪城嗎？',
        answer:
          '不建議。清水寺到關西機場約 105 分鐘、大阪城到機場也要約 1 小時，再加起飛前 2.5 小時到機場的緩衝，午餐吃完才出發一定趕不上。回程日只排住宿附近早餐，把景點排進前四天。'
      }
    ]
  },
  {
    slug: 'shikoku-3-days-family',
    title: '帶長輩去四國 3 天 2 夜慢旅：高松＋道後溫泉不趕路排法',
    seoTitle: '帶長輩去四國 3 天 2 夜自由行：栗林公園、金刀比羅宮與道後溫泉不自駕／自駕攻略',
    seoDescription:
      '專為孝親與慢遊設計的四國 3 天 2 夜行程！每天只排 2 個核心景點、減少爬坡負擔，整合 JR 四國鐵路周遊券與道後溫泉一泊二食建議。',
    cityId: 'shikoku',
    cityName: '四國',
    country: '日本',
    daysCount: 3,
    travelStyle: '孝親慢旅・溫泉＋庭園',
    heroGradient: 'from-emerald-600 via-teal-600 to-cyan-600',
    highlights: ['每日步數友善、不趕早車', '栗林公園和船＋松山城纜車省腿力', '入住道後溫泉享受一泊二食'],
    totalBudgetTwd: 'NT$ 6,480 / 人（交通 NT$ 1,980 ＋ 餐飲門票 NT$ 4,500，不含機票住宿）',
    transportMode: '鐵道＋巴士',
    flight: { outboundAirline: '中華航空 China Airlines', returnAirline: '中華航空 China Airlines', outboundFlightNo: 'CI178', returnFlightNo: 'CI179', outboundDepartTime: '08:05', arrivalTime: '11:30', departureTime: '18:00', returnArrivalTime: '20:10' },
    updatedAt: '2026-12-05',
    authorName: '佩佩帶爸媽',
    visitedDate: '2026 年 10 月實訪',
    authorBio:
      '2026 年 10 月帶 68 歲爸媽走四國三天兩夜，特意把每天走路壓在 7,000 步以內；金刀比羅宮只逛表參道吃讃岐烏龍麵，不硬爬 785 階，爸媽反而玩得最開心。',
    recommendedPasses: [
      {
        id: 'pass-shikoku-jr',
        name: 'JR 四國鐵路周遊券（3 / 4 / 5 日）',
        provider: 'KKday',
        tag: '先比單買票價',
        useDays: 'Day 1 – Day 3',
        priceText: 'NT$ 2,750 起',
        reason: '涵蓋高松 ⇄ 琴平 ⇄ 松山 JR 特急列車；道後溫泉路面電車是伊予鐵道、JR 券不涵蓋，要另外付。買券前先跟單買票價比，預算表交通欄是單買估計，買券就改以券價計、不要兩邊都算。',
        url: 'https://www.kkday.com/zh-tw/product/22003'
      },
      {
        id: 'pass-shikoku-car',
        kind: 'rental-car',
        name: '高松機場自駕租車比價（含中文導航）',
        provider: 'Trip.com',
        tag: '4 人以上家族推薦',
        useDays: '全程彈性',
        priceText: '每日 NT$ 1,380 起',
        reason: '三代同堂或攜帶長輩輪椅／大行李時，機場直接取車點對點移動最輕鬆。',
        url: 'https://tw.trip.com/carhire/'
      }
    ],
    days: [
      {
        dayNumber: 1,
        title: '高松機場抵達 → 栗林公園悠閒品茶',
        summary: '第一天保留充裕休息，在平坦的米其林三星日式庭園慢慢散步。',
        estimatedTransportTwd: 280,
        estimatedFoodTicketTwd: 1200,
        stayHotel: {
          name: 'JR 高松克雷緬特飯店（JR Hotel Clement Takamatsu）',
          areaNote: 'JR 高松站步行 1 分鐘、直通高松港，帶長輩第一晚最省力'
        },
        stops: [
          {
            placeId: 'shikoku-takamatsu-airport',
            startTime: '11:30',
            note: '搭利木津巴士進市區或機場直接取車。',
            transportHint: '機場巴士約 35 分鐘抵達栗林公園前站'
          },
          {
            placeId: 'shikoku-ritsurin',
            startTime: '14:00',
            note: '午餐先在高松站周邊吃讃岐烏龍麵，再進栗林公園在掬月亭喝抹茶賞景，帶長輩搭南湖和船減少步行負擔；晚餐回高松站附近吃骨付鳥或海鮮。'
          }
        ]
      },
      {
        dayNumber: 2,
        title: '琴平表參道讃岐烏龍麵 → 移動至松山道後溫泉',
        summary: '上午品嚐香川烏龍麵與表參道逛街，下午搭 JR 特急直奔百年溫泉鄉。',
        estimatedTransportTwd: 850,
        estimatedFoodTicketTwd: 2200,
        stayHotel: {
          name: '道後溫泉 茶玻瑠旅館（Chaharu）',
          areaNote: '道後溫泉本館步行 1 分鐘，露天風呂配會席料理一泊二食最受長輩喜愛'
        },
        stops: [
          {
            placeId: 'shikoku-kotohira',
            startTime: '09:30',
            note: '高松搭 JR 土讚線約 1 小時到琴平站；在金刀比羅宮表參道逛特色商店與吃手工烏龍麵當午餐，依長輩體力決定是否往上走。',
            transportHint: '搭 JR 特急石鎚／潮風號約 2 小時 15 分抵達松山'
          },
          {
            placeId: 'shikoku-dogo-onsen',
            startTime: '15:30',
            note: '松山站轉伊予鐵道路面電車約 25 分鐘到道後溫泉（JR 券不涵蓋、另外付）；入住道後溫泉旅館，散步看少爺機關鐘並享受溫泉與會席料理晚餐（一泊二食含在住宿、不在預算表）。'
          }
        ]
      },
      {
        dayNumber: 3,
        title: '松山城纜車看海景 → 悠閒返回高松',
        summary: '搭乘封閉式纜車輕鬆攻頂松山城，結束零壓力孝親之旅。',
        estimatedTransportTwd: 850,
        estimatedFoodTicketTwd: 1100,
        stops: [
          {
            placeId: 'shikoku-matsuyama-castle',
            startTime: '09:30',
            note: '道後搭路面電車回松山市區約 25 分鐘，搭纜車直達松山城山頂廣場，遠眺瀨戶內海與松山市景；午餐在松山大街道吃鯛魚飯再搭車回高松。',
            transportHint: '松山站搭 JR 特急約 2 小時 30 分回高松站，再轉機場巴士約 40 分鐘到高松機場（機場沒有 JR 直達）'
          },
          {
            placeId: 'shikoku-takamatsu-airport',
            startTime: '15:30',
            note: '機場採購讃岐烏龍麵與骨付鳥伴手禮後搭機。'
          }
        ]
      }
    ],
    faqs: [
      {
        question: '帶長輩玩四國一定要自駕嗎？不自駕會不會很累？',
        answer:
          '高松、琴平、松山與道後溫泉這條核心路線，搭 JR 特急與市區路面電車都非常順暢，可以不自駕；JR 四國周遊券不涵蓋伊予鐵道路面電車，買前先比單買票價。若 4 人同行且想深入祖谷秘境則建議自駕。'
      },
      {
        question: '金刀比羅宮樓梯很多，長輩適合去嗎？',
        answer:
          '參道前段有很多伴手禮店、烏龍麵名店與咖啡廳，即使不爬到 785 階本宮，在表參道散步與休息也相當愉快。'
      }
    ]
  },
  {
    slug: 'tokyo-5-days-first-time',
    title: '東京 5 天 4 夜新手順路攻略：淺草、澀谷新宿與迪士尼不繞路',
    seoTitle: '東京 5 天 4 夜自由行攻略：上野住宿、淺草晴空塔、澀谷 SKY 與迪士尼順路路線',
    seoDescription:
      '第一次去東京怎麼排最順路？全程住上野直達成田機場，按東側下町、西側澀谷新宿、築地銀座與迪士尼分區規劃，完全不橫跨東西來回搭車。',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    daysCount: 5,
    travelStyle: '新手首選・都會購物＋主題樂園',
    heroGradient: 'from-slate-800 to-slate-700',
    highlights: ['住上野搭 Skyliner 41 分鐘直達機場', '東側與西側分日玩不繞路', '收錄迪士尼與澀谷 SKY 夜景'],
    totalBudgetTwd: 'NT$ 12,260 / 人（交通 NT$ 1,760 ＋ 餐飲門票 NT$ 10,500，不含機票住宿）',
    transportMode: '大眾運輸',
    flight: { outboundAirline: '星宇航空 STARLUX', returnAirline: '星宇航空 STARLUX', outboundFlightNo: 'JX800', returnFlightNo: 'JX803', outboundDepartTime: '08:25', arrivalTime: '12:30', departureTime: '15:40', returnArrivalTime: '18:45' },
    updatedAt: '2026-12-08',
    authorName: '阿哲東京行',
    visitedDate: '2026 年 11 月實訪',
    authorBio:
      '2026 年 11 月初帶第一次去東京的朋友走這條線，把淺草東側跟澀谷新宿西側分開排才不會轉車轉到暈，全程住上野搭 Skyliner 回成田真的省力很多。',
    recommendedPasses: [
      {
        id: 'pass-tokyo-skyliner',
        name: '京成電鐵 Skyliner 特急（成田機場 ⇄ 上野）',
        provider: 'Klook',
        tag: '進城最快直達',
        useDays: 'Day 1 · Day 5',
        priceText: 'NT$ 490 起',
        reason: '41 分鐘直達上野，回程拖大行李免擠山手線。',
        url: 'https://www.klook.com/'
      },
      {
        id: 'pass-tokyo-subway',
        name: 'Tokyo Subway Ticket（24H / 48H / 72H）',
        provider: 'KKday',
        tag: '市區搭地鐵超省',
        useDays: '先算趟數再買',
        priceText: 'NT$ 265 起',
        reason: '只涵蓋東京 Metro 與都營地鐵，JR 山手線、京葉線都不含；這趟西側日主要搭山手線，先把地鐵趟數算清楚再決定買不買，別買了才發現用不上。',
        url: 'https://www.kkday.com/'
      }
    ],
    days: [
      {
        dayNumber: 1,
        title: '成田機場抵達 → 上野放行李 → 淺草寺與晴空塔夜景',
        summary: '集中玩東京東側下町生活圈，交通最省力。',
        estimatedTransportTwd: 580,
        estimatedFoodTicketTwd: 1500,
        stayHotel: {
          name: '上野三井花園飯店（Mitsui Garden Hotel Ueno）',
          areaNote: 'JR 上野站淺草口步行 2 分・Skyliner 直達機場，去淺草、澀谷、迪士尼都順'
        },
        stops: [
          { placeId: 'tokyo-narita-airport', startTime: '12:30', note: '搭京成 Skyliner 41 分鐘直達上野。' },
          { placeId: 'tokyo-ueno', startTime: '14:30', note: '飯店寄放行李，阿美橫丁快速採買藥妝，逛完搭銀座線往淺草（約 5 分鐘）。' },
          { placeId: 'tokyo-asakusa', startTime: '16:30', note: '拍雷門燈籠與仲見世通散步。' },
          { placeId: 'tokyo-skytree', startTime: '18:30', note: '晴空塔夜景與 Solamachi 晚餐。' }
        ]
      },
      {
        dayNumber: 2,
        title: '東京西側潮牌日：明治神宮 → 澀谷 SKY → 新宿百貨',
        summary: '沿山手線西側一路向北玩，購物與展望台一次解鎖。',
        estimatedTransportTwd: 260,
        estimatedFoodTicketTwd: 2400,
        stayHotel: {
          name: '上野三井花園飯店（Mitsui Garden Hotel Ueno）',
          areaNote: 'JR 上野站淺草口步行 2 分・Skyliner 直達機場，去淺草、澀谷、迪士尼都順'
        },
        stops: [
          { placeId: 'tokyo-meiji-harajuku', startTime: '09:30', note: '早晨參拜明治神宮，逛表參道與原宿。' },
          { placeId: 'tokyo-shibuya', startTime: '14:30', note: '預約夕陽時段上澀谷 SKY 展望台並逛百貨。', officialBookingUrl: 'https://www.shibuya-scramble-square.com/sky/ticket/', officialBookingLabel: 'SHIBUYA SKY 官方預約' },
          { placeId: 'tokyo-shinjuku', startTime: '19:00', note: '新宿吃燒肉或拉麵，順逛歌舞伎町夜景。' }
        ]
      },
      {
        dayNumber: 3,
        title: '東京迪士尼度假區全日暢玩',
        summary: '從上野轉乘京葉線直達舞濱站，整天沉浸園區。',
        estimatedTransportTwd: 220,
        estimatedFoodTicketTwd: 3600,
        stayHotel: {
          name: '上野三井花園飯店（Mitsui Garden Hotel Ueno）',
          areaNote: 'JR 上野站淺草口步行 2 分・Skyliner 直達機場，去淺草、澀谷、迪士尼都順'
        },
        stops: [
          { placeId: 'tokyo-disney', startTime: '08:30', note: '上野搭 JR 到東京站轉京葉線到舞濱站約 45 分鐘，建議開園前抵達；午餐在園內吃（已含在當天預算估計），晚上回上野吃晚餐。' }
        ]
      },
      {
        dayNumber: 4,
        title: '築地海鮮早午餐 → 銀座百貨逛街',
        summary: '東側精華美食與百貨收尾，保留整理戰利品時間。',
        estimatedTransportTwd: 180,
        estimatedFoodTicketTwd: 2200,
        stayHotel: {
          name: '上野三井花園飯店（Mitsui Garden Hotel Ueno）',
          areaNote: 'JR 上野站淺草口步行 2 分・Skyliner 直達機場，去淺草、澀谷、迪士尼都順'
        },
        stops: [
          { placeId: 'tokyo-tsukiji', startTime: '09:00', note: '品嚐築地場外市場海鮮丼與玉子燒當早午餐，下午步行或搭地鐵一站到銀座逛百貨，晚餐在銀座或回上野吃（預算已含）。' }
        ]
      },
      {
        dayNumber: 5,
        title: '上野最後補貨 → Skyliner 直達成田機場',
        summary: '免換車直奔機場，從容辦理退稅與報到。',
        estimatedTransportTwd: 520,
        estimatedFoodTicketTwd: 800,
        stops: [
          { placeId: 'tokyo-ueno', startTime: '10:00', note: '阿美橫丁商店 10:00 後陸續開門，最後採購零食與伴手禮再回飯店拿行李。' },
          { placeId: 'tokyo-narita-airport', startTime: '12:30', note: '從京成上野搭 Skyliner 約 41 分鐘抵達成田機場辦理報到返程。' }
        ]
      }
    ],
    faqs: [
      {
        question: '第一次去東京住上野還是新宿比較好？',
        answer:
          '從成田機場進出強烈推薦住上野，Skyliner 只要 36 分鐘免轉車，房價也比新宿親民；若規劃去河口湖或箱根則住新宿較順。'
      }
    ]
  },
  {
    slug: 'okinawa-4-days-family',
    title: '沖繩 4 天 3 夜親子與家族海景自駕：水族館、美國村與國際通',
    seoTitle: '沖繩 4 天 3 夜親子家族自駕行程：那霸機場取車、美麗海水族館與瀨長島順路路線',
    seoDescription:
      '帶小孩與長輩去沖繩怎麼排最輕鬆？由南往北再順回那霸，串連美麗海水族館、古宇利島、美國村與國際通，每日車程輕鬆不趕路。',
    cityId: 'okinawa',
    cityName: '沖繩',
    country: '日本',
    daysCount: 4,
    travelStyle: '親子三代・海景自駕＋購物',
    heroGradient: 'from-teal-700 to-cyan-700',
    highlights: ['機場直接取車免搬推車行李', '美麗海水族館＋古宇利島北上順路', 'PARCO CITY 與國際通購物全包'],
    totalBudgetTwd: 'NT$ 8,300 / 人（交通 NT$ 1,800 ＋ 餐飲門票 NT$ 6,500，不含機票住宿）',
    transportMode: '自駕為主',
    flight: { outboundAirline: '星宇航空 STARLUX', returnAirline: '星宇航空 STARLUX', outboundFlightNo: 'JX870', returnFlightNo: 'JX871', outboundDepartTime: '09:15', arrivalTime: '11:50', departureTime: '13:10', returnArrivalTime: '13:55' },
    updatedAt: '2026-12-09',
    authorName: '安安家自駕',
    visitedDate: '2026 年 9 月實訪',
    authorBio:
      '2026 年 9 月帶 4 歲小孩自駕四天，第一天刻意只排瀨長島跟美國村先適應右駕，第二天早起衝美麗海水族館剛好避開 11 點後的遊覽車人潮。',
    recommendedPasses: [
      {
        id: 'pass-okinawa-car',
        kind: 'rental-car',
        name: '沖繩那霸機場租車比價（含中文導航）',
        provider: 'Trip.com',
        tag: '家族親子首選',
        useDays: 'Day 1 – Day 4',
        priceText: '每日 NT$ 1,180 起',
        reason: '4 人以上同行含小孩或長輩，租車空間大又省去等公車時間。',
        url: 'https://tw.trip.com/carhire/'
      },
      {
        id: 'pass-okinawa-aquarium',
        kind: 'single-ticket',
        coveredPlaceIds: ['okinawa-churaumi'],
        name: '沖繩美麗海水族館電子門票',
        provider: 'Klook',
        tag: '免排隊掃碼入場',
        useDays: 'Day 2',
        priceText: 'NT$ 465 起',
        reason: '提前購買比現場便宜，直接掃碼入園觀賞黑潮之海鯨鯊。',
        url: 'https://www.klook.com/'
      },
      {
        id: 'pass-okinawa-world',
        kind: 'single-ticket',
        coveredPlaceIds: ['okinawa-world'],
        name: '沖繩世界文化王國（玉泉洞）門票',
        provider: 'Klook',
        tag: '玉泉洞入場',
        useDays: 'Day 4',
        priceText: 'NT$ 480 起',
        reason: '只限沖繩世界文化王國入場，返程日先買好可直接入園看玉泉洞精華。',
        url: 'https://www.klook.com/'
      }
    ],
    days: [
      {
        dayNumber: 1,
        title: '那霸機場取車 → 瀨長島海景露台 → 美國村夕陽',
        summary: '第一天輕鬆適應右駕，沿海岸線一路向北看海景。',
        estimatedTransportTwd: 450,
        estimatedFoodTicketTwd: 1500,
        stayHotel: {
          name: '沖繩坎帕納船舶飯店（Vessel Hotel Campana Okinawa）',
          areaNote: '就在美國村裡，晚上逛完直接休息，隔天北上美麗海水族館不繞路'
        },
        stops: [
          { placeId: 'okinawa-naha-airport', startTime: '11:50', note: '入境領行李後搭免費接駁車至租車中心取車並確認兒童座椅。' },
          { placeId: 'okinawa-senagajima', startTime: '13:30', note: '吃海景鬆餅看飛機起降，距離機場僅 15 分鐘。' },
          { placeId: 'okinawa-american-village', startTime: '16:30', note: '瀨長島開車往北約 45 分鐘到美國村，逛日落海灘，晚餐在美國村吃塔可飯或牛排，晚上住美國村裡的坎帕納船舶飯店。' }
        ]
      },
      {
        dayNumber: 2,
        title: '沖繩北部海景精華：美麗海水族館 → 古宇利大橋蝦蝦飯',
        summary: '家族最期待的水族館與跨海大橋一日順路行程。',
        estimatedTransportTwd: 500,
        estimatedFoodTicketTwd: 1800,
        stayHotel: {
          name: '沖繩坎帕納船舶飯店（Vessel Hotel Campana Okinawa）',
          areaNote: '續住美國村，北部玩完回來休息，隔天再南下那霸'
        },
        stops: [
          { placeId: 'okinawa-churaumi', startTime: '09:30', note: '美國村開車北上約 1 小時 30 分鐘，看黑潮之海餵食秀與免費戶外海豚劇場；門票預算以預購電子票估計，現場價較高。' },
          { placeId: 'okinawa-kouri-island', startTime: '14:30', note: '水族館開車約 40 分鐘橫越古宇利大橋，品嚐人氣蒜香蝦蝦飯當午餐（下午人潮較少）；傍晚開車約 1 小時 30 分鐘回美國村吃晚餐休息。' }
        ]
      },
      {
        dayNumber: 3,
        title: 'PARCO CITY 海景百貨 → 那霸國際通吃燒肉',
        summary: '一路南返那霸市區，安排大型商場吹冷氣逛街採買。',
        estimatedTransportTwd: 400,
        estimatedFoodTicketTwd: 2200,
        stayHotel: {
          name: '那霸格拉斯麗飯店（Hotel Gracery Naha）',
          areaNote: '國際通正門口、縣廳前站步行 5 分，逛街與隔天搭機都順路'
        },
        stops: [
          { placeId: 'okinawa-parco-city', startTime: '10:30', note: '美國村開車南下約 35 分鐘到 PARCO CITY，午餐在商場美食街吃，一次買齊嬰幼兒用品、日系服飾與伴手禮。' },
          { placeId: 'okinawa-kokusai-dori', startTime: '17:00', note: '入住那霸市區，晚上逛國際通吃石垣牛燒肉。' }
        ]
      },
      {
        dayNumber: 4,
        title: '玉泉洞精華 → 10:40 抵達那霸機場還車返程',
        summary: '09:00 入園看玉泉洞精華，10:00 出發，預留加油、還車與接駁時間，10:40 抵達機場（13:10 起飛前 2.5 小時）。',
        estimatedTransportTwd: 450,
        estimatedFoodTicketTwd: 1000,
        stops: [
          { placeId: 'okinawa-world', startTime: '09:00', endTime: '10:00', stayMinutes: 60, note: '開園先看玉泉洞精華，帶長輩與小孩放慢腳步；太鼓秀依場次取捨，逛完直接出發還車。' },
          { placeId: 'okinawa-naha-airport', startTime: '10:40', note: '預留加油、還車與接駁緩衝，建議起飛前 2.5 小時抵達機場辦理登機。' }
        ]
      }
    ],
    faqs: [
      {
        question: '沖繩不自駕可以玩 4 天嗎？',
        answer:
          '如果不自駕，建議住那霸單軌電車沿線，並報名一日觀光巴士前往美麗海水族館與古宇利島；若有 3 位以上家人同行，自駕仍是最省時彈性的方式。'
      }
    ]
  },
  {
    slug: 'seoul-4-days-girls-shopping',
    title: '首爾 4 天 3 夜城市漫步：聖水洞咖啡街＋江南林蔭道選物＋弘大美食',
    seoTitle: '首爾 4 天 3 夜自由行行程分享：聖水洞、江南林蔭道、景福宮與弘大順路排法',
    seoDescription:
      '首爾 4 天 3 夜行程！全程地鐵順路不繞路，結合明洞換錢、聖水洞文創咖啡、江南林蔭道選物與廣藏市場必吃美食。',
    cityId: 'seoul',
    cityName: '首爾',
    country: '韓國',
    daysCount: 4,
    travelStyle: '城市漫步・咖啡廳＋設計選物',
    heroGradient: 'from-rose-500 via-pink-500 to-amber-500',
    highlights: ['聖水洞＋廣藏市場東線一次玩完', '江南林蔭道選物與風格咖啡悠閒逛', '明洞換錢＋弘大夜生活無縫銜接'],
    totalBudgetTwd: 'NT$ 8,510 / 人（交通 NT$ 910 ＋ 餐飲門票 NT$ 7,600，不含機票住宿）',
    transportMode: '大眾運輸',
    flight: { outboundAirline: '長榮航空 EVA Air', returnAirline: '長榮航空 EVA Air', outboundFlightNo: 'BR160', returnFlightNo: 'BR159', outboundDepartTime: '09:00', arrivalTime: '12:30', departureTime: '16:00', returnArrivalTime: '17:55' },
    updatedAt: '2026-12-09',
    visitedDate: '2026 年 11 月實訪',
    authorName: 'Chloe 姊妹團',
    authorBio:
      '跟朋友請兩天假飛首爾 4 天，把聖水洞跟廣藏市場排同一天超順；第三天上午在江南林蔭道慢慢逛選物店喝咖啡，傍晚再搭地鐵去弘大吃烤肉，全程幾乎不走回頭路。',
    isCommunity: true,
    recommendedPasses: [
      {
        id: 'pass-seoul-arex',
        name: '仁川機場 AREX 直達列車單程票',
        provider: 'Klook',
        tag: '43 分鐘直達首爾站',
        useDays: 'Day 1 / Day 4',
        priceText: 'NT$ 240 起',
        reason: '對號入座免扛行李擠普通車，提前買好掃 QR Code 直接進站。',
        url: 'https://www.klook.com/zh-TW/activity/1163-airport-railroad-express-arex-seoul/'
      },
      {
        id: 'pass-seoul-climate',
        name: '首爾氣候同行卡（3 日 / 5 日券）',
        provider: 'KKday',
        tag: '市區地鐵無限搭',
        useDays: 'Day 2 – Day 3',
        priceText: '韓幣 10,000 起（3 日券）',
        reason: '機場 AREX 不涵蓋；這趟市區每天約搭 2–3 趟，買 3 日券前先算單程總額，不一定比 WOWPASS 刷卡便宜。',
        url: 'https://www.kkday.com/zh-tw/city/seoul'
      }
    ],
    days: [
      {
        dayNumber: 1,
        title: '仁川機場 → 明洞換錢吃晚餐 → N 首爾塔夜景',
        summary: '落地搭 AREX 進城放行李，明洞換匯採買美妝後順路上南山看夜景。',
        estimatedTransportTwd: 320,
        estimatedFoodTicketTwd: 1500,
        stayHotel: {
          name: '明洞索拉利亞西鐵飯店（Solaria Nishitetsu Hotel）',
          areaNote: '明洞站步行 3 分・逛街換錢與搭機場巴士都方便'
        },
        stops: [
          { placeId: 'seoul-incheon-airport', startTime: '12:30', note: '領取網卡後搭 AREX 直達列車前往首爾站。' },
          { placeId: 'seoul-myeongdong', startTime: '15:00', note: '首爾站轉地鐵 4 號線到明洞放行李，大使館換錢所換匯＋Olive Young 補貨，傍晚在明洞吃晚餐。' },
          { placeId: 'seoul-namsan-tower', startTime: '19:00', note: '明洞先吃晚餐（預算已含），再搭纜車上山看首爾市區夜景；下山搭公車或步行回明洞約 20 分鐘。' }
        ]
      },
      {
        dayNumber: 2,
        title: '景福宮韓服拍照 → 廣藏市場吃午餐 → 聖水洞咖啡街',
        summary: '上午北區古蹟拍照，下午轉往最夯的聖水洞文創與選物店。',
        estimatedTransportTwd: 150,
        estimatedFoodTicketTwd: 2400,
        stayHotel: {
          name: '明洞索拉利亞西鐵飯店（Solaria Nishitetsu Hotel）',
          areaNote: '明洞站步行 3 分・逛街換錢與搭機場巴士都方便'
        },
        stops: [
          { placeId: 'seoul-gyeongbokgung', startTime: '09:30', note: '明洞搭地鐵約 20 分鐘到景福宮，穿韓服免費入宮，順逛北村韓屋村。' },
          { placeId: 'seoul-gwangjang', startTime: '13:00', note: '必吃綠豆煎餅、麻藥紫菜飯捲與生牛肉。' },
          { placeId: 'seoul-seongsu', startTime: '15:30', note: '廣藏市場搭地鐵約 25 分鐘到聖水，逛 Tamburins、Dior 概念店與人氣鹽可頌，晚餐在聖水吃或回明洞吃（預算已含）。' }
        ]
      },
      {
        dayNumber: 3,
        title: '江南林蔭道選物咖啡 → 弘大延南洞逛街吃烤肉',
        summary: '白天江南預約皮膚管理，傍晚回弘大吃韓式烤肉與逛街。',
        estimatedTransportTwd: 160,
        estimatedFoodTicketTwd: 2800,
        stayHotel: {
          name: '明洞索拉利亞西鐵飯店（Solaria Nishitetsu Hotel）',
          areaNote: '明洞站步行 3 分・逛街換錢與搭機場巴士都方便'
        },
        stops: [
          { placeId: 'seoul-gangnam-beauty', startTime: '10:30', note: '明洞搭地鐵約 40 分鐘到江南，提前一週線上預約診所（療程費用不在預算表、依項目另計），做完在林蔭道吃午餐喝咖啡休息。' },
          { placeId: 'seoul-hongdae', startTime: '17:00', note: '江南搭地鐵約 50 分鐘到弘大，逛延南洞小店與弘大商圈，晚餐吃熟成五花肉，回明洞搭地鐵約 25 分鐘。' }
        ]
      },
      {
        dayNumber: 4,
        title: '最後補貨 → 仁川機場退稅返程',
        summary: '預留 3 小時到機場辦理市區退稅與免稅店取貨。',
        estimatedTransportTwd: 280,
        estimatedFoodTicketTwd: 900,
        stops: [
          { placeId: 'seoul-myeongdong', startTime: '10:30', note: '飯店退房寄放行李，10:30 後商店開門再最後採買伴手禮與零食，午餐在明洞吃（預算已含）。' },
          { placeId: 'seoul-incheon-airport', startTime: '13:30', note: '明洞搭地鐵到首爾站，再轉 AREX 直達列車返回仁川機場辦理退稅與報到（先地鐵、後 AREX）。' }
        ]
      }
    ],
    faqs: [
      {
        question: '首爾 4 天住明洞還是弘大比較方便？',
        answer: '愛逛夜生活、往返機場想直達選弘大；第一次去想換錢方便、跑聖水與江南路線則住明洞或乙支路三街最順。'
      }
    ]
  },
  {
    slug: 'busan-3-days-ocean-chill',
    title: '釜山 3 天 2 夜慢活海景：松島纜車＋天空膠囊＋廣安里無人機秀',
    seoTitle: '釜山 3 天 2 夜自由行實戰分享：海雲台膠囊列車、松島纜車與新世界汗蒸幕',
    seoDescription:
      '旅人二刷釜山的超Chill海景路線！搭配釜山 Pass 48 小時券玩好玩滿，東西區分開排完全不走回頭路。',
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    daysCount: 3,
    travelStyle: '海景放空・吃貨＋汗蒸幕',
    heroGradient: 'from-sky-500 via-blue-500 to-indigo-500',
    highlights: ['東西區完全拆開不搭長途回頭車', 'Visit Busan Pass 涵蓋松島纜車與汗蒸幕（膠囊列車不含）', '週六晚上卡位廣安里無人機秀'],
    totalBudgetTwd: 'NT$ 6,800 / 人（交通 NT$ 720 ＋ 餐飲門票 NT$ 4,300 ＋ Visit Busan Pass 48H NT$ 1,780，不含機票住宿）',
    transportMode: '大眾運輸',
    flight: { outboundAirline: '中華航空 China Airlines', returnAirline: '中華航空 China Airlines', outboundFlightNo: 'CI188', returnFlightNo: 'CI189', outboundDepartTime: '07:15', arrivalTime: '10:30', departureTime: '16:30', returnArrivalTime: '18:10' },
    updatedAt: '2026-12-08',
    authorName: 'Mina 釜山筆記',
    visitedDate: '2026 年 11 月實訪',
    authorBio:
      '2026 年 11 月二刷釜山刻意放慢步調，週六晚上提早一小時去廣安里沙灘佔位看無人機秀，結束直接散步回地鐵站比叫計程車快。',
    isCommunity: true,
    recommendedPasses: [
      {
        id: 'pass-busan-vbp',
        kind: 'attraction-pass',
        coveredPlaceIds: ['busan-songdo-cable', 'busan-shinsegae'],
        name: 'Visit Busan Pass 釜山通行證（48H）',
        provider: 'Klook',
        tag: '涵蓋纜車與汗蒸幕',
        useDays: 'Day 1 – Day 2',
        priceText: 'NT$ 1,780 起',
        reason: '涵蓋松島纜車、海岸列車與新世界 Spa Land 汗蒸幕；天空膠囊列車不含、要另外買。買前先對官方清單算回本。',
        url: 'https://www.klook.com/zh-TW/activity/84003-visit-busan-pass/'
      }
    ],
    days: [
      {
        dayNumber: 1,
        title: '金海機場 → 南浦洞吃豬肉湯飯 → 松島海上纜車 → 甘川洞',
        summary: '第一天專攻西釜山南浦與松島，海景纜車配彩色山城一次收集。',
        estimatedTransportTwd: 260,
        estimatedFoodTicketTwd: 1400,
        stayHotel: {
          name: '釜山樂天飯店（Lotte Hotel Busan）',
          areaNote: '西面站步行 3 分・1・2 號線交會，往返南浦與海雲台都免轉車'
        },
        stops: [
          { placeId: 'busan-gimhae-airport', startTime: '10:30', note: '輕軌轉地鐵或直接叫 Uber 進西面放行李。' },
          { placeId: 'busan-nampo', startTime: '12:30', note: '南浦洞吃午餐＋買黑糖餅。' },
          { placeId: 'busan-songdo-cable', startTime: '14:30', note: '搭水晶透明車廂看松島海灣與龍宮雲橋。' },
          { placeId: 'busan-gamcheon', startTime: '16:30', note: '松島搭公車或計程車約 20 分鐘到甘川洞，傍晚光線柔和拍小王子不背光（多數小店 18:00 前後打烊，別太晚到）；晚餐回西面吃。' }
        ]
      },
      {
        dayNumber: 2,
        title: '海東龍宮寺 → 天空膠囊列車 → 新世界汗蒸幕 → 廣安里夜景',
        summary: '第二天全天東釜山海線，下午去 Spa Land 躺平恢復體力。',
        estimatedTransportTwd: 310,
        estimatedFoodTicketTwd: 1900,
        stayHotel: {
          name: '釜山樂天飯店（Lotte Hotel Busan）',
          areaNote: '西面站步行 3 分・1・2 號線交會，往返南浦與海雲台都免轉車'
        },
        stops: [
          { placeId: 'busan-haedong-temple', startTime: '09:00', note: '西面搭地鐵轉公車約 1 小時，早點到避開團客，海崖寺廟超震撼。' },
          { placeId: 'busan-blueline-mipo', startTime: '11:30', note: '龍宮寺搭公車或計程車約 25 分鐘到尾浦，午餐先在海雲台吃豬肉湯飯或海鮮麵，再預約天空膠囊列車一路看海（膠囊 Pass 不含、另外買票）。', officialBookingUrl: 'https://www.bluelinepark.com/eng/booking.do', officialBookingLabel: '天空膠囊官方預約' },
          { placeId: 'busan-shinsegae', startTime: '14:30', note: '新世界百貨 Spa Land 汗蒸幕吃烤蛋喝甜米釀。' },
          { placeId: 'busan-gwangalli', startTime: '19:00', note: '沙灘海景咖啡廳看廣安大橋點燈；無人機秀只有週六晚上有，排這天是週六才看得到。' }
        ]
      },
      {
        dayNumber: 3,
        title: '西面商圈最後採買 → 金海機場返程',
        summary: '早午餐後在西面地下街與田浦咖啡街輕鬆收尾。',
        estimatedTransportTwd: 150,
        estimatedFoodTicketTwd: 1000,
        stops: [
          { placeId: 'busan-seomyeon', startTime: '10:30', note: '田浦咖啡街吃早午餐，10:30 後西面地下街開門再補買伴手禮。' },
          { placeId: 'busan-gimhae-airport', startTime: '14:00', note: '搭輕軌前往機場辦理退稅與登機。' }
        ]
      }
    ],
    faqs: [
      {
        question: '天空膠囊列車沒搶到尾浦出發怎麼辦？',
        answer: '可以改訂「青沙浦 → 尾浦」反向時段，一樣是面海風景且比較容易搶到票！'
      }
    ]
  },
  {
    slug: 'kansai-4-days-usj-kobe',
    title: '京阪神 4 天 3 夜精華：環球影城全天＋京都嵐山＋神戶港浪漫夜景',
    seoTitle: '京阪神 4 天 3 夜攻略：USJ 環球影城、京都嵐山與神戶港順路排法',
    seoDescription:
      '上班族請兩天假就能出發的京阪神 4 天 3 夜！把大阪環球影城、京都嵐山竹林與神戶港夜景排進同趟旅程。',
    cityId: 'kansai',
    cityName: '京阪神',
    country: '日本',
    daysCount: 4,
    travelStyle: '情侶出遊・樂園＋夜景',
    heroGradient: 'from-amber-600 via-orange-600 to-rose-600',
    highlights: ['USJ 獨立排整天玩好玩滿', '嵐山清晨避人潮＋下午逛梅田百貨', '神戶港海風配神戶牛排完美收尾'],
    totalBudgetTwd: 'NT$ 12,120 / 人（交通 NT$ 1,320 ＋ 餐飲門票 NT$ 10,800，不含機票住宿）',
    transportMode: '大眾運輸',
    flight: { outboundAirline: '長榮航空 EVA Air', returnAirline: '長榮航空 EVA Air', outboundFlightNo: 'BR132', returnFlightNo: 'BR131', outboundDepartTime: '10:25', arrivalTime: '14:00', departureTime: '18:00', returnArrivalTime: '20:10' },
    updatedAt: '2026-12-07',
    authorName: '阿凱在關西',
    visitedDate: '2026 年 10 月實訪',
    authorBio:
      '2026 年 10 月實測四天三夜版京阪神，把 USJ 排在第二天體力最好的時候，嵐山早上 8 點半進竹林小徑才拍得到空景。',
    isCommunity: true,
    recommendedPasses: [
      {
        id: 'pass-kansai-usj',
        kind: 'single-ticket',
        coveredPlaceIds: ['kansai-usj'],
        name: '日本環球影城 USJ 門票',
        provider: 'Klook',
        tag: '提早買免排隊',
        useDays: 'Day 2 全天',
        priceText: '價格以販售頁為準',
        reason: '門票依日期浮動、快速通關另外買，價格出發前查販售頁；想玩任天堂園區提早鎖定快速通關。',
        url: 'https://www.klook.com/zh-TW/activity/46604-universal-studios-japan-e-ticket-osaka-qr-code/'
      }
    ],
    days: [
      {
        dayNumber: 1,
        title: '關西機場 → 難波道頓堀吃章魚燒與拉麵',
        summary: '搭南海電鐵 Rapi:t 38 分鐘直達難波，傍晚逛心齋橋與道頓堀。',
        estimatedTransportTwd: 320,
        estimatedFoodTicketTwd: 1600,
        stayHotel: {
          name: '難波東方飯店（Namba Oriental Hotel）',
          areaNote: '南海難波站步行 3 分・全程住難波免換飯店，環球影城、京都、神戶都順路'
        },
        stops: [
          { placeId: 'kansai-kix', startTime: '14:00', note: '入境後搭南海電鐵特急直達難波站。' },
          { placeId: 'kansai-namba', startTime: '16:00', note: 'Check-in 後逛心齋橋筋、拍跑跑人並吃晚餐。' }
        ]
      },
      {
        dayNumber: 2,
        title: '日本環球影城 USJ 全天攻略',
        summary: '獨立整天只玩環球影城，任天堂＋哈利波特＋夜間遊行一次滿足。',
        estimatedTransportTwd: 120,
        estimatedFoodTicketTwd: 4500,
        stayHotel: {
          name: '難波東方飯店（Namba Oriental Hotel）',
          areaNote: '南海難波站步行 3 分・全程住難波免換飯店，環球影城、京都、神戶都順路'
        },
        stops: [
          { placeId: 'kansai-usj', startTime: '08:00', note: '難波搭阪神難波線到西九條轉 JR 夢咲線約 30 分鐘，開園前 45 分鐘排隊入園，午餐在園內吃，閉園後在 CityWalk 吃晚餐再回飯店（門票與餐飲已含在當天預算估計）。' }
        ]
      },
      {
        dayNumber: 3,
        title: '京都嵐山竹林小徑 → 伏見稻荷大社 → 梅田藍天大廈夜景',
        summary: '早起直奔嵐山感受晨間靜謐竹林，傍晚回大阪梅田逛街看夜景。',
        estimatedTransportTwd: 420,
        estimatedFoodTicketTwd: 2100,
        stayHotel: {
          name: '難波東方飯店（Namba Oriental Hotel）',
          areaNote: '南海難波站步行 3 分・全程住難波免換飯店，環球影城、京都、神戶都順路'
        },
        stops: [
          { placeId: 'kansai-arashiyama', startTime: '08:30', note: '從難波出發（地鐵到梅田轉阪急，或 JR 大阪站轉嵯峨野線，約 1 小時 15 分鐘），拍渡月橋、竹林小徑與 % Arabica 咖啡，午餐在嵐山吃湯豆腐或蕎麥麵。' },
          { placeId: 'kansai-fushimi-inari', startTime: '13:30', note: '千本鳥居散步並品嚐稻荷壽司。' },
          { placeId: 'kansai-umeda', startTime: '17:30', note: '伏見稻荷搭京阪電車回淀屋橋轉地鐵到梅田約 1 小時，梅田百貨購物＋藍天大廈空中庭園看夕陽夜景，晚餐在梅田吃。' }
        ]
      },
      {
        dayNumber: 4,
        title: '神戶港海濱散步吃神戶牛 → 關西機場返程',
        summary: '上午搭阪神電車去神戶看海吃鐵板燒，下午從難波直奔機場。',
        estimatedTransportTwd: 460,
        estimatedFoodTicketTwd: 2600,
        stops: [
          { placeId: 'kansai-kobe-harbor', startTime: '10:00', note: '難波搭阪神電車約 45 分鐘到神戶三宮，步行或搭市區巴士到美利堅公園散步，預約中午神戶牛套餐最划算；行李先寄放在難波站或飯店。' },
          { placeId: 'kansai-kix', startTime: '15:30', note: '神戶搭阪神電車回難波領行李（約 45 分鐘），再搭南海電鐵特急 34 分鐘到關西機場辦理報到。' }
        ]
      }
    ],
    faqs: [
      {
        question: '4 天玩京阪神會太趕嗎？',
        answer: '只要全程住大阪難波不換飯店，加上一天專心玩 USJ、一天跑嵐山、半天去神戶，其實節奏非常剛好不會累。'
      }
    ]
  },
  {
    slug: 'tokyo-3-days-weekend-sprint',
    title: '東京 3 天 2 夜週末快閃：淺草＋澀谷 SKY 夕陽＋築地海鮮吃到飽',
    seoTitle: '東京 3 天 2 夜週末快閃自由行：淺草、晴空塔、築地與澀谷 SKY 必去懶人包',
    seoDescription:
      '請一天假就能飛的東京週末 3 天 2 夜！住在交通最方便的上野，用 Skyliner 41 分鐘進城，把最經典的東京地標一網打盡。',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    daysCount: 3,
    travelStyle: '週末快閃・地標＋美食',
    heroGradient: 'from-slate-700 via-indigo-700 to-sky-700',
    highlights: ['住上野搭 Skyliner 進城最省時', '澀谷 SKY 預約日落前 30 分鐘超值', '築地早市＋銀座逛街一條線'],
    totalBudgetTwd: 'NT$ 6,960 / 人（交通 NT$ 1,360 ＋ 餐飲門票 NT$ 5,600，不含機票住宿）',
    transportMode: '大眾運輸',
    flight: { outboundAirline: '星宇航空 STARLUX', returnAirline: '星宇航空 STARLUX', outboundFlightNo: 'JX800', returnFlightNo: 'JX803', outboundDepartTime: '07:25', arrivalTime: '11:30', departureTime: '16:00', returnArrivalTime: '19:05' },
    updatedAt: '2026-12-06',
    authorName: '小宇週末飛東京',
    visitedDate: '2026 年 11 月實訪',
    authorBio:
      '2026 年 11 月請一天特休飛東京三天兩夜，澀谷 SKY 搶 16:00 場次一次收下夕陽與夜景，築地早上 8 點半到幾乎不用排隊。',
    isCommunity: true,
    recommendedPasses: [
      {
        id: 'pass-tokyo-skyliner',
        name: '京成電鐵 Skyliner 車票（地鐵券另購）',
        provider: 'Klook',
        tag: '進城最快直達',
        useDays: 'Day 1 – Day 3',
        priceText: '價格以販售頁為準',
        reason: '成田機場約 41 分鐘直達上野；東京地鐵券只涵蓋 Metro 與都營地鐵，JR 山手線、東武線不含，市區趟數先算再決定加不加購，價格查販售頁。',
        url: 'https://www.klook.com/zh-TW/activity/1410-skyliner-tokyo/'
      }
    ],
    days: [
      {
        dayNumber: 1,
        title: '成田機場 → 上野放行李 → 淺草雷門 → 晴空塔夜景',
        summary: '第一天專攻東東京下町線，淺草步行就能走到晴空塔。',
        estimatedTransportTwd: 580,
        estimatedFoodTicketTwd: 1600,
        stayHotel: {
          name: '上野三井花園飯店（Mitsui Garden Hotel Ueno）',
          areaNote: 'JR 上野站淺草口步行 2 分・Skyliner 直達機場，淺草、澀谷、築地都順'
        },
        stops: [
          { placeId: 'tokyo-narita-airport', startTime: '11:30', note: '搭京成 Skyliner 直奔上野。' },
          { placeId: 'tokyo-asakusa', startTime: '14:30', note: 'Skyliner 到上野先放行李（飯店在上野），再搭銀座線約 5 分鐘到淺草，雷門拍照、仲見世通吃人形燒與抹茶冰。' },
          { placeId: 'tokyo-skytree', startTime: '17:30', note: '逛 Solamachi 商場並欣賞晴空塔夜景，晚餐在 Solamachi 或回淺草吃（預算已含）。' }
        ]
      },
      {
        dayNumber: 2,
        title: '築地場外市場 → 明治神宮・原宿 → 澀谷 SKY 夕陽夜景',
        summary: '早上大吃海鮮玉子燒，下午原宿表參道一路逛到澀谷看日落。',
        estimatedTransportTwd: 220,
        estimatedFoodTicketTwd: 2800,
        stayHotel: {
          name: '上野三井花園飯店（Mitsui Garden Hotel Ueno）',
          areaNote: 'JR 上野站淺草口步行 2 分・Skyliner 直達機場，淺草、澀谷、築地都順'
        },
        stops: [
          { placeId: 'tokyo-tsukiji', startTime: '08:30', note: '必吃鮪魚丼、狐狸屋牛丼與現烤玉子燒。' },
          { placeId: 'tokyo-meiji-harajuku', startTime: '13:00', note: '明治神宮森林散步＋表參道喝咖啡逛選物。' },
          { placeId: 'tokyo-shibuya', startTime: '16:00', note: '澀谷 SKY 入場日前 4 週開放預訂，冬季日落約 16:30，搶 16:00 前後場次一次看日落與百萬夜景；晚餐在澀谷吃（預算已含）。' }
        ]
      },
      {
        dayNumber: 3,
        title: '上野阿美橫丁最後採買 → 成田機場返程',
        summary: '在上野一次買齊藥妝與零食，直接搭 Skyliner 輕鬆去機場。',
        estimatedTransportTwd: 560,
        estimatedFoodTicketTwd: 1200,
        stops: [
          { placeId: 'tokyo-ueno', startTime: '10:00', note: '阿美橫丁商店 10:00 後陸續開門，採買藥妝、二木菓子伴手禮。' },
          { placeId: 'tokyo-narita-airport', startTime: '13:30', note: '從京成上野搭 Skyliner 返回成田機場。' }
        ]
      }
    ],
    faqs: [
      {
        question: '澀谷 SKY 門票什麼時候開放搶票？',
        answer: '目前為入場日前 4 週日本時間 00:00（台灣時間 23:00）開放預訂，夕陽時段通常 5 分鐘內完售，建議準時開搶。'
      }
    ]
  }
]

export function getItineraryBySlug(slug: string): PublicItinerary | undefined {
  return PUBLIC_ITINERARIES.find((item) => item.slug === slug)
}
