import type { CityGuide } from '~/types/travel'

// 城市交通與票券懶人包（承接高轉換導購搜尋詞）
// 首爾資料 2026-12-11 查證：AREX 直達 ₩13,000／43 分（T1）、普通車 ₩4,750 起、
// 機場巴士 ₩17,000–18,000、氣候同行卡短期 1–7 日 ₩5,000–20,000（另加卡片 ₩3,000，
// 仁川機場站只能下車不能上車、新盆唐線不含）、Discover Seoul Pass 官方現行
// Pick 3 ₩49,000 起／72 小時 ₩90,000／120 小時 ₩130,000（24／48 小時官方已停售）。
// 價格會變，文案一律標「約」，出發前以官方公告為準。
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
        frequency: '末班約 21:30，之後只剩輕軌與計程車',
        bestFor: '住海雲台、機張不想轉車。分「장산행」與「기장행」，去 OSIRIA、Ananti 只有機張行會到；先在「버스타고」App 買 QR 票或 1 樓櫃檯買'
      },
      {
        name: '機場巴士 2 號（西面・釜田）',
        durationMinutes: 50,
        costText: '約 ₩6,000，自由座、不收現金',
        frequency: '末班約 21:30，之後只剩輕軌與計程車',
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
          provider: 'Klook',
          badge: '多人最省力',
          title: '金海機場 ⇄ 釜山市區／海雲台專車接送',
          subtitle: '中文司機溝通無障礙，點對點直達飯店門口',
          priceText: 'NT$ 1,150 / 車起',
          ctaLabel: '查詢接送價格',
          url: 'https://www.klook.com/'
        }
      }
    ],
    passes: [
      {
        name: 'Visit Busan Pass（24H / 48H）',
        priceText: 'NT$ 1,280 / NT$ 1,920',
        coverage: '30+ 付費景點免費入場（海岸列車、X the SKY、松島纜車、樂天世界等）',
        recommendedIf: '兩天內安排 3 個以上門票景點，幾乎保證回本',
        affiliateUrl: 'https://www.kkday.com/'
      },
      {
        name: 'T-money / WOWPASS 儲值卡',
        priceText: '空卡約 NT$ 100（隨儲隨用）',
        coverage: '全韓國地鐵、公車、計程車與便利商店小額支付',
        recommendedIf: '行程以散步、咖啡廳、美食與逛街為主，門票景點少於 2 個',
        affiliateUrl: 'https://www.klook.com/'
      }
    ],
    quickPairs: [
      {
        fromPlaceId: 'busan-gimhae-airport',
        toPlaceId: 'busan-seomyeon',
        recommendedLine: '金海輕軌（沙上站轉乘）→ 地鐵 2 號線',
        minutes: 35,
        fareText: 'KRW 2,200'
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
          '機場巴士只有 2 條：1 號走海雲台・機張（約 ₩9,500）、2 號走西面・釜田（約 ₩6,000），2 號不停釜山站。1 號還分長山行與機張行，去 OSIRIA、Ananti 只有機張行會到。巴士自由座、不收現金，先在「버스타고」App 買 QR 票或到 1 樓櫃檯買，末班約 21:30。搭輕軌則認「사상행」往沙上，約 7 分鐘轉地鐵 2 號線。'
      },
      {
        question: '釜山搭計程車貴嗎？適合短程代步嗎？',
        answer:
          '釜山計程車起跳價相當親民，3 人同行時從甘川洞到南浦洞或海雲台到廣安里搭計程車，平均每人不到 NT$ 80，非常推薦用來節省轉乘時間。'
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
          url: 'https://www.klook.com/'
        }
      },
      {
        name: 'AREX 普通車（仁川 → 弘大／首爾站）',
        durationMinutes: 59,
        costText: '約 ₩4,750 起（刷 T-money／WOWPASS，第 2 航廈約 ₩5,350）',
        frequency: '約每 5–10 分鐘一班',
        bestFor: '住弘大最方便，弘益大學站直接下車不用轉；預算優先也選這個，是最便宜的進城方式'
      },
      {
        name: '機場巴士（仁川 → 明洞／江南／蠶室）',
        durationMinutes: 70,
        costText: '約 ₩17,000–18,000',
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
          '首爾市區地鐵＋首爾市公車無限搭。注意：仁川機場站只能下車、不能上車（進城那段要另外付），新盆唐線、機場巴士也不含',
        recommendedIf: '每天搭 3 趟以上地鐵或公車，3 日券約搭 7 趟就回本；主要在首爾市區移動的人',
        affiliateUrl: 'https://www.kkday.com/'
      },
      {
        name: 'T-money / WOWPASS 儲值卡',
        priceText: '空卡約 ₩3,000 起（隨儲隨用）',
        coverage: '全韓國地鐵、公車、計程車都能刷，WOWPASS 還能當韓元消費卡和換匯',
        recommendedIf: '每天只搭 1–2 趟、會去首爾以外的地方，或想一張卡走全韓國',
        affiliateUrl: 'https://www.klook.com/'
      },
      {
        name: 'Discover Seoul Pass 首爾轉轉卡',
        priceText: 'Pick 3 約 ₩49,000 起／72 小時約 ₩90,000／120 小時約 ₩130,000',
        coverage: '景福宮、N 首爾塔、樂天世界等熱門景點免費或折扣（依官方清單，24／48 小時官方已停售）',
        recommendedIf: '兩三天內要跑樂天世界、展望台這類門票貴的景點，先把想去的門票加總再決定',
        affiliateUrl: 'https://www.klook.com/'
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
        costText: '約 NT$ 295（線上預購優惠價）',
        frequency: '每 30 分鐘一班',
        bestFor: '住宿難波、心齋橋、日本橋，全車對號座最舒適',
        affiliate: {
          id: 'aff-guide-rapit',
          provider: 'Klook',
          badge: '最推薦往難波',
          title: '南海電鐵 Rapi:t 電子車票',
          subtitle: '免排隊現場買票，34 分鐘直達南海難波站',
          priceText: 'NT$ 295 起',
          ctaLabel: '立即預訂',
          url: 'https://www.klook.com/'
        }
      },
      {
        name: 'JR 關西機場特快 HARUKA',
        durationMinutes: 75,
        costText: '約 NT$ 460（外國旅客優惠票）',
        frequency: '每 30 分鐘一班',
        bestFor: '直奔京都車站、天王寺或大阪梅田，免轉車最省心',
        affiliate: {
          id: 'aff-guide-haruka',
          provider: 'KKday',
          badge: '直達京都首選',
          title: 'JR HARUKA 關西機場特急單程票',
          subtitle: '外國人專屬優惠價，75 分鐘直達京都車站',
          priceText: 'NT$ 460 起',
          ctaLabel: '查看優惠',
          url: 'https://www.kkday.com/'
        }
      },
      {
        name: '機場利木津巴士',
        durationMinutes: 60,
        costText: '約 NT$ 380',
        frequency: '每 20–30 分鐘一班',
        bestFor: '直達梅田、環球影城周邊飯店門口，有專人搬行李'
      }
    ],
    passes: [
      {
        name: 'ICOCA（Apple Pay 手機感應）',
        priceText: '免押金隨儲隨用',
        coverage: '幾乎涵蓋全關西 JR、私鐵、地鐵與公車',
        recommendedIf: '行程彈性、不想被特定鐵路公司限制的新手首選',
        affiliateUrl: 'https://www.klook.com/'
      },
      {
        name: '大阪周遊卡（1 日／2 日）',
        priceText: 'NT$ 720 起',
        coverage: '大阪市營地鐵無限搭 ＋ 40 個熱門免費景點（大阪城、聖瑪麗亞號等）',
        recommendedIf: '安排 1–2 天密集玩大阪市區付費景點',
        affiliateUrl: 'https://www.kkday.com/'
      }
    ],
    quickPairs: [
      {
        fromPlaceId: 'kansai-kix',
        toPlaceId: 'kansai-namba',
        recommendedLine: '南海電鐵 Rapi:t 特急',
        minutes: 34,
        fareText: 'JPY 1,490'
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
          '電車打頭陣、巴士補最後一段。伏見稻荷從京都站搭 JR 奈良線 ¥150 約 5 分，嵐山搭 JR 嵯峨野線 ¥240 快速約 11 分；清水寺和祇園從京都站搭 JR 到東福寺換京阪，共 ¥330，清水五條站下車再走約 25 分；金閣寺搭地鐵烏丸線到北大路，換 204／205 號巴士，共 ¥490。市巴士均一區間 ¥230 便宜，但旺季塞車又擠，時間很難抓。離開京都：大阪 JR ¥580、神戶三宮 JR ¥1,110、奈良近鐵 ¥760（JR ¥720 但車站離奈良公園比較遠）、關西機場はるか自由席 ¥3,060（外國旅客優惠票 ¥2,700）。票價 2026 年 12 月查證，出發前再確認。'
      },
      {
        question: '現在去關西還需要買關西周遊卡（KTP）嗎？',
        answer:
          '新版關西鐵路卡（Kansai Railway Pass）較適合跨大阪、京都、神戶、奈良多日長距離搭私鐵的行程；若只玩大阪加一天京都，直接刷手機 ICOCA 往往更省錢省腦。'
      }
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
