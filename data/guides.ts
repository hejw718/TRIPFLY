import type { CityGuide } from '~/types/travel'

// 城市交通與票券懶人包（承接高轉換導購搜尋詞）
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
        costText: '約 NT$ 55（刷 T-money / WOWPASS）',
        frequency: '每 5–8 分鐘一班',
        bestFor: '住宿在西面、沙上，行李輕便且預算優先的旅客'
      },
      {
        name: '機場利木津巴士（海雲台線）',
        durationMinutes: 60,
        costText: '約 NT$ 220',
        frequency: '每 30–40 分鐘一班',
        bestFor: '直接住海雲台或廣安里，不想搬行李轉地鐵'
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
        question: '釜山搭計程車貴嗎？適合短程代步嗎？',
        answer:
          '釜山計程車起跳價相當親民，3 人同行時從甘川洞到南浦洞或海雲台到廣安里搭計程車，平均每人不到 NT$ 80，非常推薦用來節省轉乘時間。'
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
      }
    ],
    faqs: [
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
