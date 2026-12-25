import type { CityGuide } from '~/types/travel'

// 城市交通與票券懶人包（承接高轉換導購搜尋詞）
// 2026-12-25 官方查證：釜山交通公社／釜山市政府／Visit Busan Pass 官網
// （輕軌轉乘 ₩1,600–1,800、巴士 1 號 ₩9,500 往機張末班 21:40・只到萇山 16:50、
// 2 號 ₩6,000 末班 21:30、Pass 24H ₩55,000／48H ₩85,000、免費 34+ 處）；
// 首爾市政府／AREX／Discover Seoul Pass 官網（直達 ₩13,000、普通 T1 ₩4,750／T2 ₩5,350、
// 氣候同行卡仁川機場只能下車不能上車、DSP Pick 3 含 Theme Park ₩70,000）；
// 南海電鐵／JR 西日本／KATE／SURUTTO KANSAI（Rapi:t 數位票 ¥1,410 最快 34 分、
// HARUKA 京都優惠票 2026-11-01 起 ¥2,700、大阪周遊卡 ¥3,500／¥5,000、
// Kansai Railway Pass LITE ¥5,200／¥6,500）。
// 2026-12-26 JR 西日本官網查證關西廣域鐵路周遊券：連續 5 日大人 ¥12,000／
// 兒童 ¥6,000，含山陽新幹線新大阪⇄岡山、HARUKA 等特急指定席，範圍到岡山、
// 高松、城崎溫泉、天橋立、鳥取、白濱；不含東海道新幹線與岡山以西山陽新幹線。
// 2026-12-26 官方查證東京／四國：京成 Skyliner ¥2,580（線上 ¥2,310）、N'EX 東京 ¥3,140
// 來回 ¥5,200、TYO-NRT ¥1,500、地鐵券與 JR 東京廣域券 2026-03-14 新價
// （¥1,000／1,500／2,000、¥16,000）；高松機場巴士 ¥1,300、松山利木津道後 ¥1,200、
// ALL SHIKOKU 2026-12-01 新價 3 日 ¥15,000／7 日 ¥23,000、琴電フリー與伊予鐵 1Day。
// 2026-12-26 官方查證免稅新制（觀光廳／日本海關）：2026-11-01 起先付含稅價，
// 購買後 90 天內出境、託運前在機場終端機刷護照（成田、羽田、關西、中部、福岡、
// 新千歲、那霸可用 Visit Japan Web 連專用 Wi-Fi），海關確認後由店家或委託業者
// 依登記方式退款；機場領現金只是其中一種、不是每家店都有，手續費也各店不同。
// 2026-12-26 銀山溫泉冬季交通查證（尾花澤市管制事務局／銀山溫泉組合
// 2026–2027 冬季交通案內、花笠巴士時刻表）：管制 2026/12/19–2027/3/7 預定，
// 自駕日歸在大正浪漫館換接駁、90 分鐘是回程優先搭乘不是停留上限；
// 大石田站花笠路線巴士單程 ¥1,000 只收現金、免預約，不適用 90 分鐘，
// 但組合案內曾寫無預約可能換乘，出發前再看官網。
// 價格會變，出發前以官方公告為準。
export const CITY_GUIDES: CityGuide[] = [
  {
    citySlug: 'busan',
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    seoTitle: '釜山交通與票券懶人包：金海機場到市區、釜山通行證比較與路線試算',
    seoDescription:
      '整理金海國際機場到西面與海雲台最快交通方式、Visit Busan Pass 划算度比較表，附互動路線移動時間試算工具。',
    intro:
      '釜山景點橫跨東西兩側（甘川洞在西、海雲台在東），選對機場進城方式與交通票券，能直接省下 1.5 小時以上的移動與排隊時間。',
    airportName: '金海國際機場（PUS）',
    airportRoutes: [
      {
        name: '金海輕軌 ＋ 地鐵 2 號線',
        durationMinutes: 35,
        costText: '交通卡約 ₩1,600–1,800（30 分鐘內轉乘不加價）',
        frequency: '每 5–8 分鐘一班',
        bestFor: '預算優先。機場站認「사상행」（往沙上），往가야대是反方向；約 7 分鐘到沙上轉 2 號線，西面、海雲台都到'
      },
      {
        name: '機場巴士 1 號（海雲台・機張）',
        durationMinutes: 60,
        costText: '約 ₩9,500，自由座、不收現金',
        frequency: '往機張末班 21:40；只到萇山的班次末班 16:50，晚到要看目的地牌',
        bestFor: '住海雲台、機張不想轉車。分「장산행」與「기장행」，去 OSIRIA、Ananti 只有機張行會到；先在「버스타고」App 買 QR 票或 1 樓櫃檯買'
      },
      {
        name: '機場巴士 2 號（西面・釜田）',
        durationMinutes: 50,
        costText: '約 ₩6,000，自由座、不收現金',
        frequency: '約 60–80 分鐘一班，機場出發末班 21:30',
        bestFor: '住西面一帶。注意 2 號沒有停釜山站，別照舊時刻表在釜山站等'
      },
      {
        name: '預約機場專車接送',
        durationMinutes: 40,
        costText: '每車約 NT$ 1,150 起（3–4 人平分划算）',
        frequency: '依班機抵達時間舉牌等候',
        bestFor: '紅眼班機、帶長輩小孩或大件行李同行',
        affiliate: {
          id: 'aff-guide-busan-transfer',
          provider: 'KKday',
          badge: '多人最省力',
          title: '金海機場 ⇄ 釜山市區／海雲台專車接送',
          subtitle: '中文司機溝通無障礙，點對點直達飯店門口',
          priceText: 'NT$ 1,150 / 車起',
          ctaLabel: '查詢接送價格',
          url: 'https://www.kkday.com/zh-tw/product/18410'
        }
      }
    ],
    passes: [
      {
        name: 'Visit Busan Pass（24H / 48H）',
        priceText: '24H ₩55,000／48H ₩85,000（平台約 NT$ 1,280 起／NT$ 1,900 起）',
        coverage: '免費 34+ 處＋折扣 150+ 處（海岸列車、X the SKY、松島纜車、樂天世界等）；太宗台 Danubi 列車、鑽石灣遊艇等 4 處 2027 年起退出免費清單',
        recommendedIf: '兩天內安排 3 個以上門票景點，幾乎保證回本',
        affiliateUrl: 'https://www.klook.com/zh-TW/activity/84003-visit-busan-pass/'
      },
      {
        name: 'T-money / WOWPASS 儲值卡',
        priceText: '空卡約 NT$ 100（隨儲隨用）',
        coverage: '全韓國地鐵、公車、計程車與便利商店小額支付',
        recommendedIf: '行程以散步、咖啡廳、美食與逛街為主，門票景點少於 2 個',
        affiliateUrl: 'https://www.klook.com/zh-TW/activity/84049-wowpass-card-korea/'
      }
    ],
    quickPairs: [
      {
        fromPlaceId: 'busan-gimhae-airport',
        toPlaceId: 'busan-seomyeon',
        recommendedLine: '金海輕軌（沙上站轉乘）→ 地鐵 2 號線',
        minutes: 35,
        fareText: '交通卡 ₩1,600'
      },
      {
        fromPlaceId: 'busan-seomyeon',
        toPlaceId: 'busan-gamcheon',
        recommendedLine: '地鐵 1 號線（土城站）→ 社區小巴 2 / 2-2 號',
        minutes: 32,
        fareText: 'KRW 1,800'
      },
      {
        fromPlaceId: 'busan-nampo',
        toPlaceId: 'busan-blueline-mipo',
        recommendedLine: '地鐵 1 號線（西面轉乘）→ 地鐵 2 號線至中洞站',
        minutes: 52,
        fareText: 'KRW 1,800'
      }
    ],
    faqs: [
      {
        question: '金海機場進市區，最容易搭錯的是什麼？',
        answer:
          '機場巴士只有 2 條：1 號走海雲台・機張（約 ₩9,500）、2 號走西面・釜田（約 ₩6,000），2 號不停釜山站。1 號還分長山行與機張行，去 OSIRIA、Ananti 只有機張行會到。巴士自由座、不收現金，先在「버스타고」App 買 QR 票、機場 1 樓發券機買，或有空位時刷交通卡上車。末班 1 號往機張 21:40（只到萇山 16:50）、2 號 21:30。搭輕軌則認「사상행」往沙上，約 7 分鐘轉地鐵 2 號線。'
      },
      {
        question: '釜山搭計程車貴嗎？適合短程代步嗎？',
        answer:
          '中型計程車起跳 ₩4,800（2 公里），深夜 23:00–04:00 加收 20% 以上。3 人同行時從甘川洞到南浦洞或海雲台到廣安里搭計程車，平均每人不到 NT$ 80，非常推薦用來節省轉乘時間。'
      },
      {
        question: 'Visit Busan Pass 可以免費搭天空膠囊列車嗎？',
        answer:
          '不行，這是最常搞混的。Pass 含的是地面跑的海岸列車全站券，高架的天空膠囊列車要另外買。膠囊列車很搶，官網每週二韓國時間早上 7 點（台灣 6 點）開放 4 週後那一整週的票，週末和傍晚時段先被搶完；現場也有少量票，但常常早早賣光，沒預約就別專程跑去賭。'
      },
      {
        question: '天空膠囊列車尾浦出發還是青沙浦出發比較美？',
        answer:
          '選尾浦 → 青沙浦。這個方向走靠海的外側軌道，看海不會被對向車廂擋住；反方向走靠山內側，拍照容易拍到對面的車。經典排法是去程膠囊列車到青沙浦逛燈塔和咖啡廳，回程搭海岸列車回尾浦，兩種車一次搭完。'
      },
      {
        question: '第一次去釜山，住西面還是海雲台？',
        answer:
          '看你跑哪邊。甘川文化村、南浦洞在西邊，海雲台、廣安里在東邊，兩邊搭地鐵單程就要 50 分鐘以上。東西都想跑，住西面最省事，1、2 號線交會，去哪都一班車；主要想看海放空、行程都在東邊，就住海雲台，出門就是海灘。'
      }
    ]
  },
  {
    citySlug: 'seoul',
    cityId: 'seoul',
    cityName: '首爾',
    country: '韓國',
    seoTitle: '首爾交通與票券懶人包：仁川／金浦機場到市區、氣候同行卡與購物優惠券',
    seoDescription:
      '整理仁川機場 AREX 直達與普通車、機場巴士到明洞弘大、氣候同行卡與 Discover Seoul Pass 比較，附樂天／新世界／Olive Young 購物優惠與退稅整理。',
    intro:
      '首爾有兩個機場：仁川（ICN）班機最多、離市區約一小時；金浦（GMP）就在市區西邊，搭地鐵半小時左右。先看住哪一區，再決定搭快線、普通車還是機場巴士，不用搬行李轉車最重要。',
    airportName: '仁川國際機場（ICN）・金浦國際機場（GMP）',
    airportRoutes: [
      {
        name: 'AREX 直達列車（仁川 → 首爾站）',
        durationMinutes: 43,
        costText: '約 ₩13,000（第 2 航廈約 51 分鐘）',
        frequency: '約每 30–40 分鐘一班，全車對號座',
        bestFor: '住首爾站、明洞一帶，想最快又不用擠普通車；只停首爾站，到站再轉地鐵或計程車',
        affiliate: {
          id: 'aff-guide-seoul-arex',
          provider: 'Klook',
          badge: '最快進市區',
          title: '仁川機場 AREX 直達列車電子票',
          subtitle: '43 分鐘直達首爾站，全車對號座、行李架不用搶',
          priceText: '約 ₩13,000',
          ctaLabel: '查詢 AREX 票價',
          url: 'https://www.klook.com/zh-TW/activity/1163-airport-railroad-express-arex-seoul/'
        }
      },
      {
        name: 'AREX 普通車（仁川 → 弘大／首爾站）',
        durationMinutes: 59,
        costText: '第 1 航廈 ₩4,750／第 2 航廈 ₩5,350（刷 T-money／WOWPASS，到首爾站）',
        frequency: '約每 5–10 分鐘一班',
        bestFor: '住弘大最方便，弘益大學站直接下車不用轉（第 2 航廈到首爾站約 66 分鐘）；預算優先也選這個，是最便宜的進城方式'
      },
      {
        name: '機場巴士（仁川 → 明洞／江南／蠶室）',
        durationMinutes: 70,
        costText: '約 ₩17,000–18,000（經金浦機場的路線約 ₩16,000）',
        frequency: '熱門路線約每 15–30 分鐘一班，塞車會更久',
        bestFor: '行李多、住明洞或江南飯店附近，巴士停飯店門口或街口，不用搬行李上下地鐵'
      },
      {
        name: '計程車（仁川 → 市區）',
        durationMinutes: 60,
        costText: '約 ₩70,000–90,000（含高速公路費，依目的地）',
        frequency: '入境大廳外排班，隨到隨搭',
        bestFor: '3–4 人同行、紅眼班機或深夜抵達，平分後不貴又直達飯店'
      },
      {
        name: '金浦機場地鐵（5／9 號線、機場快線）',
        durationMinutes: 35,
        costText: '約 ₩1,550–2,050（刷 T-money／WOWPASS）',
        frequency: '約每 5–10 分鐘一班',
        bestFor: '從金浦進出最輕鬆：到弘大約 15 分鐘、明洞約 35 分鐘、江南約 50 分鐘（9 號線急行）'
      }
    ],
    areas: [
      {
        name: '明洞',
        note: '第一次來首選。美妝、樂天百貨、換錢所都在這，機場巴士直達，晚上小吃攤熱鬧。'
      },
      {
        name: '弘大',
        note: '年輕服飾、烤肉、咖啡廳，AREX 普通車直達機場，拖行李最方便，夜生活也最晚。'
      },
      {
        name: '景福宮・北村・益善洞',
        note: '古宮韓屋和老巷咖啡，適合白天慢慢逛；住宿選擇比明洞少，晚上比較安靜。'
      },
      {
        name: '江南・聖水',
        note: '江南是選物、醫美和百貨；聖水是潮牌快閃店和工廠風咖啡。兩區都要搭地鐵跨漢江，排同一天順路。'
      }
    ],
    passes: [
      {
        name: '氣候同行卡（短期 1／2／3／5／7 日）',
        priceText: '約 ₩5,000／8,000／10,000／15,000／20,000（卡片另約 ₩3,000）',
        coverage:
          '首爾市區地鐵＋首爾市公車無限搭。注意：仁川機場站只能下車、不能上車（進城那段要另外付），新盆唐線、GTX、機場巴士也不含；儲值當天就啟用，不能先買好之後再開',
        recommendedIf: '每天搭 3 趟以上地鐵或公車，3 日券約搭 7 趟就回本；主要在首爾市區移動的人',
        affiliateUrl: 'https://english.seoul.go.kr/policy/transportation/climate-card'
      },
      {
        name: 'T-money / WOWPASS 儲值卡',
        priceText: '空卡約 ₩3,000 起（隨儲隨用）',
        coverage: '全韓國地鐵、公車、計程車都能刷，WOWPASS 還能當韓元消費卡和換匯',
        recommendedIf: '每天只搭 1–2 趟、會去首爾以外的地方，或想一張卡走全韓國',
        affiliateUrl: 'https://www.klook.com/zh-TW/activity/84049-wowpass-card-korea/'
      },
      {
        name: 'Discover Seoul Pass 首爾轉轉卡',
        priceText: 'Pick 3 ₩49,000／Pick 3 Theme Park ₩70,000／72 小時 ₩90,000／120 小時 ₩130,000',
        coverage: '景福宮、N 首爾塔、樂天世界等熱門景點免費或折扣（依官方清單，24／48 小時已停售；Pick 3 首次使用起 5 天內用完，Theme Park 版含樂天世界／愛寶樂園／首爾樂園擇一）',
        recommendedIf: '兩三天內要跑樂天世界、展望台這類門票貴的景點，先把想去的門票加總再決定',
        affiliateUrl: 'https://www.kkday.com/zh-tw/product/12827-korea-discover-seoul-pass-card-version'
      }
    ],
    quickPairs: [
      {
        fromPlaceId: 'seoul-incheon-airport',
        toPlaceId: 'seoul-hongdae',
        recommendedLine: 'AREX 普通車直達弘益大學站，不用轉車',
        minutes: 52,
        fareText: '約 ₩4,650'
      },
      {
        fromPlaceId: 'seoul-incheon-airport',
        toPlaceId: 'seoul-myeongdong',
        recommendedLine: '機場巴士直達明洞，或 AREX 直達首爾站再轉地鐵 4 號線',
        minutes: 70,
        fareText: '巴士約 ₩17,000 起'
      },
      {
        fromPlaceId: 'seoul-myeongdong',
        toPlaceId: 'seoul-gyeongbokgung',
        recommendedLine: '地鐵 4 號線（忠武路轉乘）→ 3 號線景福宮站',
        minutes: 20,
        fareText: '約 ₩1,550'
      }
    ],
    faqs: [
      {
        question: '氣候同行卡可以從仁川機場搭進市區嗎？',
        answer:
          '不行。氣候同行卡在仁川機場站只能下車、不能上車，所以抵達那天進城要另外買 AREX 或機場巴士；回程從市區搭 AREX 普通車去機場可以用。金浦機場站可以正常上下車。'
      },
      {
        question: '住明洞，仁川機場搭巴士還是 AREX 好？',
        answer:
          '行李多選機場巴士，約 70 分鐘、約 ₩17,000 起，停明洞街口不用搬行李轉地鐵。想快一點選 AREX 直達列車到首爾站（約 43 分鐘），再轉一站地鐵或短程計程車到明洞。'
      }
    ]
  },
  {
    citySlug: 'osaka-kyoto',
    cityId: 'kansai',
    cityName: '大阪・京都（京阪神）',
    country: '日本',
    seoTitle: '關西機場到大阪難波、京都交通比較：南海電鐵 vs HARUKA 與周遊券攻略',
    seoDescription:
      '一次看懂關西國際機場進市區最佳選擇、大阪周遊卡與關西鐵路卡比較，附京阪神熱門景點移動時間試算。',
    intro:
      '關西私鐵與 JR 路線交織，只要先確認住宿位置（難波／梅田／京都），就能在 1 分鐘內決定最適合的機場特快車與交通卡。',
    airportName: '關西國際機場（KIX）',
    airportRoutes: [
      {
        name: '南海電鐵 Rapi:t 特急列車',
        durationMinutes: 34,
        costText: '數位票 ¥1,410（普通座，約 NT$ 295 起）',
        frequency: '每 30 分鐘一班，最快 34 分鐘（不是每班都 34 分）',
        bestFor: '住宿難波、心齋橋、日本橋，全車對號座最舒適；現場買特急券會比數位票貴',
        affiliate: {
          id: 'aff-guide-rapit',
          provider: 'Klook',
          badge: '最推薦往難波',
          title: '南海電鐵 Rapi:t 電子車票',
          subtitle: '免排隊現場買票，34 分鐘直達南海難波站',
          priceText: 'NT$ 295 起',
          ctaLabel: '立即預訂',
          url: 'https://www.klook.com/zh-TW/activity/599-nankai-line-airport-express-osaka/'
        }
      },
      {
        name: 'JR 關西機場特快 HARUKA',
        durationMinutes: 75,
        costText: '外國旅客優惠單程票：京都 ¥2,700／大阪 ¥1,900／天王寺 ¥1,600（2026-11-01 起新價）',
        frequency: '每 30 分鐘一班',
        bestFor: '直奔京都車站、天王寺或大阪梅田，免轉車最省心',
        affiliate: {
          id: 'aff-guide-haruka',
          provider: 'KKday',
          badge: '直達京都首選',
          title: 'JR HARUKA 關西機場特急單程票',
          subtitle: '外國旅客優惠票，約 75 分鐘直達京都車站',
          priceText: '京都 ¥2,700',
          ctaLabel: '查看優惠',
          url: 'https://www.kkday.com/en/product/18940-kansai-airport-haruka-ticket-japan'
        }
      },
      {
        name: '機場利木津巴士',
        durationMinutes: 60,
        costText: '大阪站前（梅田）¥1,800／京都 ¥2,800（約 85–90 分鐘）',
        frequency: '每 20–30 分鐘一班',
        bestFor: '直達梅田、環球影城周邊飯店門口，有專人搬行李'
      }
    ],
    passes: [
      {
        name: 'ICOCA（Apple Pay 手機感應）',
        priceText: '實體卡 ¥2,000（含 ¥500 押金、¥1,500 可用）；Apple Pay 加入免押金',
        coverage: '幾乎涵蓋全關西 JR、私鐵、地鐵與公車；實體卡購買與加值只收現金',
        recommendedIf: '行程彈性、不想被特定鐵路公司限制的新手首選',
        affiliateUrl: 'https://www.klook.com/zh-TW/activity/1754-icoca-ic-card-osaka/'
      },
      {
        name: '大阪周遊卡（1 日／2 日）',
        priceText: '1 日 ¥3,500／2 日 ¥5,000（電子票，無兒童價）',
        coverage: 'Osaka Metro、大阪 City Bus 與市區主要私鐵區間無限搭 ＋ 約 40 處景點免費入場一次（大阪城、聖瑪麗亞號等）',
        recommendedIf: '安排 1–2 天密集玩大阪市區付費景點',
        affiliateUrl: 'https://www.kkday.com/en/product/12156-osaka-amazing-pass-e-ticket-japan'
      },
      {
        name: 'Kansai Railway Pass LITE（關西鐵路卡）',
        priceText: '2 日 ¥5,200／3 日 ¥6,500（連續天數，電子 QR 票）',
        coverage: '關西地區地鐵與私鐵無限搭；不含 JR、京都市營地下鐵、嵐電與巴士，指定席特急另付',
        recommendedIf: '跨大阪、京都、神戶、奈良多日長距離搭私鐵；只玩大阪加一天京都，刷 ICOCA 通常更省',
        affiliateUrl: 'https://www.surutto.com/kansai_rwpl/en/krp.html'
      },
      {
        name: 'JR 關西廣域鐵路周遊券（5 日）',
        priceText: '大人 ¥12,000／兒童（6–11 歲）¥6,000，連續 5 天（外國旅客限定）',
        coverage: '京阪神奈加岡山、高松、城崎溫泉、天橋立、鳥取、白濱的 JR 線無限搭，含山陽新幹線新大阪⇄岡山與 HARUKA 等特急指定席；不含東海道新幹線（京都⇄新大阪也不能搭）、岡山以西新幹線與私鐵地鐵',
        recommendedIf: '5 天內有一趟岡山、城崎、天橋立、白濱這類長途來回，再加機場 HARUKA 才回本；只玩京都、大阪、環球市區別買，HARUKA 單程加刷 ICOCA 便宜很多',
        affiliateUrl: 'https://www.klook.com/zh-TW/activity/3277-5-day-kansai-wide-area-jr-pass/'
      }
    ],
    quickPairs: [
      {
        fromPlaceId: 'kansai-kix',
        toPlaceId: 'kansai-namba',
        recommendedLine: '南海電鐵 Rapi:t 特急',
        minutes: 34,
        fareText: '數位票 ¥1,410'
      },
      {
        fromPlaceId: 'kansai-namba',
        toPlaceId: 'kansai-fushimi-inari',
        recommendedLine: '御堂筋線（淀屋橋轉乘）→ 京阪本線',
        minutes: 55,
        fareText: 'JPY 660'
      },
      {
        fromPlaceId: 'kansai-namba',
        toPlaceId: 'kansai-usj',
        recommendedLine: '阪神難波線（西九條轉乘）→ JR 夢咲線',
        minutes: 25,
        fareText: 'JPY 390'
      },
      {
        fromPlaceId: 'kansai-yasaka',
        toPlaceId: 'kansai-fushimi-inari',
        recommendedLine: '京阪本線祇園四條→伏見稻荷',
        minutes: 28,
        fareText: 'JPY 240'
      },
      {
        fromPlaceId: 'kansai-arashiyama',
        toPlaceId: 'kansai-fushimi-inari',
        recommendedLine: 'JR 嵯峨野線至京都（¥240）→ 奈良線至稻荷（¥150）',
        minutes: 50,
        fareText: 'JPY 390'
      },
      {
        fromPlaceId: 'kansai-kinkakuji',
        toPlaceId: 'kansai-arashiyama',
        recommendedLine: '市巴士 205 至北野白梅町 → 嵐電至嵐山',
        minutes: 45,
        fareText: 'JPY 480'
      }
    ],
    faqs: [
      {
        question: '京都市區移動，搭巴士還是電車？',
        answer:
          '電車打頭陣、巴士補最後一段。伏見稻荷從京都站搭 JR 奈良線 ¥150 約 5 分，嵐山搭 JR 嵯峨野線 ¥240 快速約 11 分；清水寺和祇園從京都站搭 JR 到東福寺換京阪，共 ¥330，清水五條站下車再走約 25 分；金閣寺搭地鐵烏丸線到北大路，換 204／205 號巴士，共 ¥490。市巴士均一區間 ¥230 便宜，但旺季塞車又擠，時間很難抓。離開京都：大阪 JR ¥580、神戶三宮 JR ¥1,110、奈良近鐵 ¥760（JR ¥720 但車站離奈良公園比較遠）、關西機場はるか外國旅客優惠單程票 ¥2,700（2026-11-01 起）。票價 2026 年 12 月查證，出發前再確認。'
      },
      {
        question: '現在去關西還需要買關西周遊卡（KTP）嗎？',
        answer:
          '現在賣的是 Kansai Railway Pass LITE，2 日 ¥5,200／3 日 ¥6,500，搭關西地鐵與私鐵，不含 JR、京都市營地下鐵和巴士。跨大阪、京都、神戶、奈良多日長距離搭私鐵才划算；只玩大阪加一天京都，直接刷手機 ICOCA 往往更省錢省腦。'
      },
      {
        question: '京都三天、環球一天、大阪三天，要買 JR 關西廣域周遊券嗎？',
        answer:
          '不用。這張連續 5 天大人 ¥12,000，強項是跑遠的：山陽新幹線新大阪⇄岡山、城崎溫泉、天橋立、白濱這類長途特急。京都大阪市區移動大多搭地鐵、私鐵和巴士，廣域券都不能搭，真正用到的只有第一天關西機場到京都的 HARUKA。機場到京都買 HARUKA 外國旅客優惠單程票 ¥2,700，京都到大阪 JR ¥580，去環球和市區移動刷 ICOCA 一段一段付，整趟交通費離 ¥12,000 很遠。行程改成 5 天內加一趟岡山或城崎來回，再回頭算這張。'
      },
      {
        question: '免稅現在怎麼退？關西機場可以領現金嗎？',
        answer:
          '2026 年 11 月起先付後退：店裡出示護照付含稅價（同一家店同一天未稅滿 ¥5,000），先登記好退款方式。回程在關西機場託運行李之前，帶著全部免稅品去免稅手續終端機刷護照，或用 Visit Japan Web 連專用 Wi-Fi 線上確認，綠燈完成、紅燈要給海關看商品。確認後由店家或委託業者退款，退信用卡、電子支付或機場領日圓現金看店家規定，不是每家都能領現金，手續費也各店不同，結帳時先問清楚。行李先託運就補辦不了，順序別反。'
      }
    ]
  }
  ,
  {
    citySlug: 'tokyo',
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    seoTitle: '東京交通與票券懶人包：成田／羽田機場到市區、地鐵券與廣域周遊券',
    seoDescription: '整理成田機場 Skyliner、N’EX 與巴士，羽田京急與單軌，東京地鐵 24／48／72 小時券和 JR 東京廣域周遊券比較。',
    intro: '東京先看住哪一區：住上野淺草搭 Skyliner，住東京新宿澀谷搭 N’EX，從羽田進出最輕鬆。市區移動刷 Suica 就夠，地鐵券要搭夠趟數才划算。',
    airportName: '成田國際機場（NRT）・羽田機場（HND）',
    airportRoutes: [
      { name: '京成 Skyliner（成田 → 日暮里／京成上野）', durationMinutes: 41, costText: '現場 ¥2,580／線上優惠票 ¥2,310', frequency: '最快日暮里 36 分、京成上野 41 分，全車指定席', bestFor: '住上野、淺草、秋葉原最快；線上優惠票只能在成田機場兩站兌換，上野換不了',
        affiliate: { id: 'aff-guide-skyliner', provider: 'KKday', badge: '上野淺草首選', title: '京成 Skyliner 成田機場特急票', subtitle: '最快 36 分到日暮里，全車指定席', priceText: '¥2,310 起', ctaLabel: '查詢 Skyliner 票價', url: 'https://www.kkday.com/en/product/7913-keisei-skyliner-narita-airport-express-ticket' } },
      { name: 'JR 成田特快 N’EX（成田 → 東京／新宿／澀谷）', durationMinutes: 60, costText: '東京 ¥3,140／新宿澀谷 ¥3,330；來回票 ¥5,200', frequency: '約每 30–60 分鐘一班，全車指定席', bestFor: '住東京站、新宿、澀谷、品川直達不用轉；來回票 14 天內用完，只能在成田機場站領' },
      { name: '機場巴士 TYO-NRT（成田 → 東京站／銀座）', durationMinutes: 80, costText: '¥1,500（深夜清晨指定班次 ¥3,000）', frequency: '約 70–90 分鐘，塞車會更久', bestFor: '預算優先、住東京站或銀座附近，行李放車下不用搬' },
      { name: '羽田機場京急線／東京單軌', durationMinutes: 20, costText: '京急到品川 ¥330／單軌到濱松町 ¥520', frequency: '約每 5–10 分鐘一班', bestFor: '羽田離市區近，京急部分班次直通淺草、押上；單軌到濱松町轉山手線' }
    ],
    areas: [
      { name: '上野・淺草', note: 'Skyliner 直達，房價比西側親民，淺草寺、博物館、阿美橫町都在附近，帶長輩小孩好走。' },
      { name: '新宿・澀谷・原宿', note: '逛街夜生活最熱鬧，N’EX 直達新宿；房間通常小一點、價格高一點。' },
      { name: '東京站・銀座', note: '轉車最方便，往迪士尼、鎌倉、富士山都順；住宿偏商務價。' }
    ],
    passes: [
      { name: '東京地鐵券（24／48／72 小時）', priceText: '¥1,000／¥1,500／¥2,000（2026-03-14 起新價）', coverage: '東京 Metro 9 線＋都營地鐵 4 線無限搭，不含 JR；連續小時計，不是自然日', recommendedIf: '一天搭 5 趟以上地鐵、行程都在地鐵沿線；主要搭 JR 山手線就別買', affiliateUrl: 'https://www.kkday.com/zh-tw/product/5989-24-48-72-hr-tokyo-subway-ticket-japan' },
      { name: 'Suica / Welcome Suica', priceText: 'Welcome Suica 無押金、28 天有效；一般 Suica 押金 ¥500', coverage: '電車、地鐵、巴士、便利商店都能刷', recommendedIf: '大多數人的首選，搭多少付多少，不用算回本', affiliateUrl: 'https://www.klook.com/activity/16917-suica-ic-card-tokyo/' },
      { name: 'JR 東京廣域周遊券（3 日）', priceText: '¥16,000（連續 3 天，2026-03-14 起新價）', coverage: 'JR 東日本線含新幹線特急指定席、東京單軌、富士急行等；不能搭東海道新幹線', recommendedIf: '3 天內要跑富士山、輕井澤、日光這類遠程，單買車票加總超過 ¥16,000 再買', affiliateUrl: 'https://www.jreast.co.jp/zh-CHT/multi/pass/tokyowidepass.html' }
    ],
    quickPairs: [
      { fromPlaceId: 'tokyo-asakusa', toPlaceId: 'tokyo-disney', recommendedLine: '淺草線到東銀座轉有樂町線到新木場，再轉 JR 京葉線到舞濱', minutes: 55, fareText: '約 ¥550' },
      { fromPlaceId: 'tokyo-asakusa', toPlaceId: 'tokyo-ikebukuro', recommendedLine: '銀座線到上野轉 JR 山手線', minutes: 35, fareText: '¥390' }
    ],
    faqs: [
      { question: '成田機場搭 Skyliner 還是 N’EX？', answer: '看住哪。住上野、淺草搭 Skyliner，最快 36 分到日暮里；住東京站、新宿、澀谷搭 N’EX 直達不用轉。兩台都全車指定席，拖大行李都舒服。' },
      { question: '東京地鐵券划算嗎？', answer: '24 小時 ¥1,000，一天搭 5–6 趟地鐵才回本，而且不含 JR。行程主要在山手線沿線（新宿、澀谷、池袋、上野）就刷 Suica，不要硬買。' },
      { question: '去迪士尼怎麼搭？', answer: '搭 JR 京葉線到舞濱站，陸地步行約 7 分鐘、海洋再轉迪士尼度假區線。開園前 30 分鐘到入口排隊，入園先用官方 App 買 DPA，待到閉園看煙火再走。' },
      { question: '冬天從東京去銀山溫泉，90 分鐘是什麼？搭花笠巴士也要排隊嗎？', answer: '90 分鐘只管自駕的人。2026/12/19–2027/3/7 冬季管制（預定，可能延長）期間，開車、租車一日遊要停在大正浪漫館換接駁巴士，往返先預約 ¥700–1,200（前一天 17:00 截止），回程優先搭去程 90 分鐘後那班；想待久一點可以搭後面的班次，只是要排候補，90 分鐘不是停留上限。搭 JR 到大石田站轉花笠路線巴士的人不用去大正浪漫館、也不適用 90 分鐘：單程 ¥1,000、只收現金不能刷 IC 卡、免預約先到先上，回程一樣要排隊，末班 18:21（12/31–1/3 停駛）很擠而且不加開，冬季快速 18:10 也要提早去排，別把夜景押在末班車。溫泉組合的案內曾寫路線巴士無預約可能被要求在大正浪漫館換乘，和市府說法不完全一致，出發前再看一次官網。' },
      { question: '免稅現在怎麼退？成田、羽田可以領現金嗎？', answer: '2026 年 11 月起先付後退：店裡出示護照付含稅價（同一家店同一天未稅滿 ¥5,000），先登記好退款方式。回程託運行李之前，帶著全部免稅品在成田或羽田的免稅手續終端機刷護照，或用 Visit Japan Web 連專用 Wi-Fi 線上確認，紅燈要給海關看商品。之後由店家或委託業者退款，機場領日圓現金只是其中一種，不是每家店都有，手續費也各店不同。' }
    ]
  },
  {
    citySlug: 'okinawa',
    cityId: 'okinawa',
    cityName: '沖繩',
    country: '日本',
    seoTitle: '沖繩交通與票券懶人包：那霸機場單軌、租車、巴士周遊券與 OKICA',
    seoDescription: '整理那霸機場單軌電車票價、租車證件與保險、路線巴士周遊券、OKICA 和機場利木津巴士注意事項。',
    intro: '沖繩只玩那霸市區搭單軌就夠，要去美麗海、古宇利島、美國村，自駕最自由；不開車就用高速巴士和周遊券，先看住哪再決定。',
    airportName: '那霸機場（OKA）',
    airportRoutes: [
      { name: '單軌電車 Yui Rail（機場 → 國際通）', durationMinutes: 15, costText: '縣廳前 ¥290／牧志 ¥320／首里 ¥360', frequency: '首班 6:00、末班 23:30，約每 6–10 分鐘一班', bestFor: '住國際通、新都心最方便；Suica、OKICA、信用卡感應都能搭，晚班機超過 23:30 落地就沒車了' },
      { name: '機場利木津巴士（往北谷／恩納飯店）', durationMinutes: 70, costText: '北谷 ¥700–1,000／恩納 ¥1,700 起', frequency: '班次少，多為中午至傍晚，18:00 後落地基本沒車', bestFor: '住北谷、恩納度假飯店不想租車；必須先買票，車上不收現金、不能刷 Suica' },
      { name: '高速巴士 117 號（機場 → 美麗海）', durationMinutes: 135, costText: '¥2,880，免預約', frequency: '約 2 小時 11–27 分', bestFor: '不開車直達美麗海水族館；やんばる急行 ¥2,000 較便宜，可刷 Suica' },
      { name: '租車自駕', durationMinutes: 40, costText: '依車型與天數，高速公路那霸→許田 ETC ¥1,040', frequency: '機場外營業所接駁取車，預留接駁與檢查時間', bestFor: '要跑北部、古宇利島、美國村最自由；台灣駕照正本＋日文譯本＋護照三樣缺一不可' }
    ],
    areas: [
      { name: '國際通・縣廳前', note: '單軌直達機場，吃逛最方便，第一次來或只玩那霸住這裡。' },
      { name: '美國村・北谷', note: '海邊夕陽和購物，開車或利木津巴士到，適合親子慢玩。' },
      { name: '恩納・名護・本部', note: '度假飯店和美麗海在這邊，自駕最順，不開車要算好巴士班次。' }
    ],
    passes: [
      { name: '單軌 1 日／2 日券', priceText: '¥1,000／¥1,800（發券起算 24／48 小時）', coverage: '單軌全線無限搭；另有巴士＋單軌 1 日 ¥1,500', recommendedIf: '一天搭 4 趟以上單軌才划算，只搭機場往返買單程就好', affiliateUrl: 'https://www.yui-rail.co.jp/ticketinfo-ticket/ticketinfo/ticket/' },
      { name: '沖繩路線巴士周遊券', priceText: '1 日 ¥2,900／3 日 ¥5,800（加單軌 1 日 ¥3,500／¥6,400）', coverage: '4 家公司本島一般路線巴士無限搭；不含 111／117 高速巴士、利木津巴士', recommendedIf: '不開車、天天搭長程路線巴士；去美麗海搭 117 號要另外付', affiliateUrl: 'https://www.okinawapass.com/' },
      { name: 'OKICA', priceText: '押金 ¥500，買 ¥1,000 實際可用 ¥500', coverage: '單軌＋本島路線巴士；與 Suica 不互通，縣外不能用', recommendedIf: '天天搭路線巴士才值得買；只搭單軌用 Suica 或信用卡感應就夠', affiliateUrl: 'https://www.yui-rail.co.jp/ticketinfo-ticket/ticketinfo/okica/' }
    ],
    quickPairs: [
      { fromPlaceId: 'okinawa-naha-airport', toPlaceId: 'okinawa-kokusai-dori', recommendedLine: '單軌電車到縣廳前或牧志站', minutes: 15, fareText: '¥290–320' },
      { fromPlaceId: 'okinawa-kokusai-dori', toPlaceId: 'okinawa-churaumi', recommendedLine: '高速巴士 117 號美麗海直行，或自駕走高速公路', minutes: 130, fareText: '巴士 ¥2,770（旭橋・那霸巴士總站上車）' },
      { fromPlaceId: 'okinawa-kokusai-dori', toPlaceId: 'okinawa-american-village', recommendedLine: '路線巴士 28／29 號往北谷，或自駕約 40 分鐘', minutes: 60, fareText: '巴士約 ¥700' }
    ],
    faqs: [
      { question: '沖繩需要租車嗎？', answer: '只玩那霸市區不用，單軌加步行就夠。要去美麗海、古宇利島、美國村、恩納，自駕最自由；不開車用 117 號高速巴士和路線巴士也能到，但班次要先查好。' },
      { question: '台灣駕照可以在沖繩開車嗎？', answer: '要帶台灣駕照正本＋官方日文譯本＋護照，台灣國際駕照在日本不適用。譯本出發前在監理站辦最保險，所有要開車的人都要登記，6 歲以下小孩要兒童座椅。' },
      { question: '巴士可以刷 Suica 嗎？', answer: '路線巴士不收 Suica，只收現金和 OKICA，少數路線可感應信用卡。單軌可以刷 Suica。現金上車抽整理券、下車依號碼付，備好千圓鈔和硬幣。' },
      { question: '免稅現在怎麼退？那霸機場可以領現金嗎？', answer: '2026 年 11 月起先付後退：店裡出示護照付含稅價（同一家店同一天未稅滿 ¥5,000），先登記好退款方式。回程在那霸機場託運行李之前，帶著全部免稅品去免稅手續終端機刷護照，或用 Visit Japan Web 連專用 Wi-Fi 線上確認。確認後由店家或委託業者退款，機場領現金看店家有沒有支援，不是每家都有，手續費也各店不同。' }
    ]
  },
  {
    citySlug: 'shikoku',
    cityId: 'shikoku',
    cityName: '四國',
    country: '日本',
    seoTitle: '四國交通與票券懶人包：高松／松山機場巴士、ALL SHIKOKU Rail Pass',
    seoDescription: '整理高松機場與松山機場巴士票價、ALL SHIKOKU Rail Pass 3／7 日新價、琴電與伊予鐵道票價。',
    intro: '四國景點分散在高松、松山、琴平、道後溫泉之間，JR 加私鐵串起來最順。先看進出哪個機場，再決定要不要買 ALL SHIKOKU Rail Pass。',
    airportName: '高松機場（TAK）・松山機場（MYJ）',
    airportRoutes: [
      { name: '高松機場巴士（機場 → 高松站）', durationMinutes: 45, costText: '高松站 ¥1,300／瓦町 ¥1,000', frequency: '配合航班發車，每月時刻會變', bestFor: '住高松站、瓦町、栗林公園一帶；回程有些班次不經瓦町，先看時刻表' },
      { name: '松山機場利木津巴士（機場 → 道後溫泉）', durationMinutes: 40, costText: 'JR 松山站 ¥1,000／道後溫泉 ¥1,200（無現金便宜 ¥20）', frequency: '不是每班都到道後溫泉，上車前看車頭終點', bestFor: '住道後溫泉直達最省事；一般路線巴士較便宜但慢，JR 松山站 ¥530' },
      { name: 'JR 特急（高松 ⇄ 松山）', durationMinutes: 150, costText: '依指定席與距離，Pass 含普通車指定席', frequency: 'いしづち號約每小時一班', bestFor: '高松進松山出、或兩邊都玩，搭特急串起來不用走回頭路' }
    ],
    areas: [
      { name: '高松站・瓦町', note: '栗林公園、琴平、小豆島渡輪都從這裡出發，住宿和吃喝最集中。' },
      { name: '道後溫泉', note: '松山住一晚泡湯，路面電車到松山市站和大街道，晚上商店街慢慢逛。' },
      { name: '琴平', note: '金刀比羅宮參拜住一晚，或從高松搭琴電當天來回。' }
    ],
    passes: [
      { name: 'ALL SHIKOKU Rail Pass（3／7 日）', priceText: '3 日 ¥15,000／7 日 ¥23,000（2026-12-01 起新價，4／5 日已停售）', coverage: 'JR 四國、土佐黑潮鐵道特急普通車指定席，琴電、とさでん全線；不含伊予鐵道、小豆島渡輪、巴士', recommendedIf: '3 天內跨高松、松山、琴平多段特急；只玩一座城市刷 IC 卡就好', affiliateUrl: 'https://www.jr-shikoku.co.jp/global/en/' },
      { name: '琴電全線フリーきっぷ', priceText: '紙本 1 日 ¥1,600／數位 24 小時 ¥1,500／48 小時 ¥2,800', coverage: '琴電琴平線、長尾線、志度線全線；不含 JR 與巴士', recommendedIf: '高松築港⇄琴平來回 ¥1,560，數位 24 小時券剛好回本，有中途下車更划算', affiliateUrl: 'https://www.kotoden.co.jp/' },
      { name: '伊予鐵道 1Day 數位票', priceText: '市內＋郊外電車 ¥2,000／市內電車＋機場利木津 ¥2,300', coverage: '松山市內路面電車與郊外電車；不含少爺列車，ALL SHIKOKU Pass 也不含伊予鐵道', recommendedIf: '松山加道後溫泉一天跑多趟，或機場進出加市區移動同一天', affiliateUrl: 'https://ticket.jorudan.co.jp/iyotetsu/tram/en/' }
    ],
    quickPairs: [
      { fromPlaceId: 'shikoku-takamatsu-airport', toPlaceId: 'shikoku-ritsurin', recommendedLine: '機場巴士到栗林公園前下車', minutes: 23, fareText: '¥1,000' },
      { fromPlaceId: 'shikoku-matsuyama-airport', toPlaceId: 'shikoku-dogo-onsen', recommendedLine: '利木津巴士直達道後溫泉站前', minutes: 40, fareText: '¥1,200' },
      { fromPlaceId: 'shikoku-ritsurin', toPlaceId: 'shikoku-kotohira', recommendedLine: '琴電栗林公園站搭琴平線到琴電琴平', minutes: 60, fareText: '¥760' }
    ],
    faqs: [
      { question: 'ALL SHIKOKU Rail Pass 還划算嗎？', answer: '2026-12-01 起 3 日 ¥15,000、7 日 ¥23,000，含特急普通車指定席和琴電，但不包含伊予鐵道和小豆島渡輪。跨城市多段特急才划算，只玩高松或只玩松山就單買。' },
      { question: '高松到松山怎麼去？', answer: '搭 JR 特急いしづち號約 2 小時半，沿瀨戶內海走。住宿高松和松山各排幾晚，不要當天來回。' },
      { question: 'JR 松山站和松山市站一樣嗎？', answer: '不一樣。JR 松山站是 JR 的站，松山市站是伊予鐵道的站，兩站步行約 15 分鐘或搭路面電車，轉車要留時間。' },
      { question: '免稅現在怎麼退？高松、松山機場能領現金嗎？', answer: '2026 年 11 月起先付後退：店裡出示護照付含稅價（同一家店同一天未稅滿 ¥5,000），先登記好退款方式。回程託運行李之前，帶著全部免稅品在出境機場的免稅手續終端機刷護照，紅燈要給海關看商品；高松、松山不在 Visit Japan Web 線上確認的 7 座機場名單裡，用終端機就好。退款由店家或委託業者依登記方式退，別預設機場能領現金，結帳時先把退信用卡或電子支付登記好最保險。' }
    ]
  }

]

export function getCityGuideBySlug(slug: string): CityGuide | undefined {
  return CITY_GUIDES.find((guide) => guide.citySlug === slug)
}

// 只有真的有該城市懶人包才回傳；沒有就回 undefined，呼叫端改連列表頁，
// 絕不把首爾／東京／沖繩／四國連到釜山懶人包。
export function getCityGuideByCityId(cityId: string): CityGuide | undefined {
  return CITY_GUIDES.find((guide) => guide.cityId === cityId)
}
