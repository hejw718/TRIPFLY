import type { CityId, ItineraryPassItem } from '~/types/travel'

// 六大熱門城市通用交通套票庫（工作台與公開行程共用，確保每個城市皆有實戰票券）
export const CITY_PASSES: Record<CityId, ItineraryPassItem[]> = {
  busan: [
    {
      id: 'pass-busan-vbp',
      kind: 'attraction-pass',
      coveredPlaceIds: ['busan-songdo-cable', 'busan-blueline-mipo', 'busan-shinsegae'],
      name: 'Visit Busan Pass（24H / 48H）',
      provider: 'KKday',
      tag: '景點＋海岸列車回本',
      useDays: 'Day 1 全日',
      priceText: 'NT$ 1,280 起',
      reason: '涵蓋海岸列車、X the SKY、松島纜車與樂天世界，玩 3 個點即回本。',
      url: 'https://www.kkday.com/zh-tw/product/138477'
    },
    {
      id: 'pass-busan-wowpass',
      name: 'WOWPASS / T-money 交通儲值卡',
      provider: 'Klook',
      tag: '地鐵公車必備',
      useDays: '全程通用',
      priceText: 'NT$ 110 起',
      reason: '釜山地鐵 1、2 號線與甘川洞小巴刷卡免找零，超商也可付款。',
      url: 'https://www.klook.com/zh-TW/activity/84049-wowpass-card-korea/'
    },
    {
      id: 'pass-busan-airport-transfer',
      kind: 'airport-transfer',
      name: '金海機場 ⇄ 市區專車接送',
      provider: 'Trip.com',
      tag: '多人同行省時',
      useDays: '機場往返',
      priceText: '每車 NT$ 1,150 起',
      reason: '紅眼班機或 3–4 人同行直接專車直達飯店，免搬行李轉輕軌。',
      url: 'https://tw.trip.com/airport-transfers/'
    }
  ],
  seoul: [
    {
      id: 'pass-seoul-arex',
      name: '仁川機場 AREX 直達列車電子票',
      provider: 'Klook',
      tag: '最快進首爾',
      useDays: '機場往返',
      priceText: 'NT$ 225 起',
      reason: '43 分鐘直達首爾站，全車對號座免擠普通車。',
      url: 'https://www.klook.com/'
    },
    {
      id: 'pass-seoul-climate',
      name: '首爾氣候同行卡 / WOWPASS 儲值卡',
      provider: 'KKday',
      tag: '地鐵公車無限搭',
      useDays: '全程通用',
      priceText: 'NT$ 240 起',
      reason: '首爾市區地鐵與公車頻繁移動時最划算，短天數選 1/2/3/5 日方案。',
      url: 'https://www.kkday.com/'
    },
    {
      id: 'pass-seoul-discover',
      kind: 'attraction-pass',
      coveredPlaceIds: ['seoul-gyeongbokgung', 'seoul-namsan-tower', 'seoul-lotte-world'],
      name: 'Discover Seoul Pass 首爾轉轉卡',
      provider: 'Trip.com',
      tag: '景點＋交通合一',
      useDays: 'Day 2 – Day 3',
      priceText: 'NT$ 1,180 起',
      reason: '含景福宮、N 首爾塔、樂天世界與機場快線優惠，跑景點最省。',
      url: 'https://tw.trip.com/things-to-do/'
    }
  ],
  kansai: [
    {
      id: 'pass-kansai-osaka-amazing',
      kind: 'attraction-pass',
      coveredPlaceIds: ['kansai-osaka-castle', 'kansai-umeda'],
      name: '大阪周遊卡（Osaka Amazing Pass）',
      provider: 'Klook',
      tag: '大阪景點＋地鐵回本',
      useDays: '大阪市區日',
      priceText: 'NT$ 760 起',
      reason: '含大阪城天守閣、梅田藍天大廈空中庭園等景點與大阪市區交通，同一天跑兩個付費景點比較容易回本。',
      url: 'https://www.klook.com/'
    },
    {
      id: 'pass-kansai-rapit',
      name: '南海電鐵 Rapi:t 特急電子車票',
      provider: 'Klook',
      tag: '關西機場直達難波',
      useDays: 'Day 1 · Day 5',
      priceText: 'NT$ 295 起',
      reason: '34 分鐘直達南海難波站、全車對號座，預購電子票比現場更便宜。',
      url: 'https://www.klook.com/zh-TW/activity/599-nankai-line-airport-express-osaka/'
    },
    {
      id: 'pass-kansai-keihan',
      name: '京阪電車京都觀光 1 日券',
      provider: 'KKday',
      tag: '京都避塞車神器',
      useDays: 'Day 2',
      priceText: 'NT$ 180 起',
      reason: '一天內無限搭乘京阪本線往返伏見稻荷、清水五條與祇園四條。',
      url: 'https://www.kkday.com/zh-tw/product/19255'
    },
    {
      id: 'pass-kansai-rail',
      name: 'JR 關西地區鐵路周遊券（1–4 日）',
      provider: 'Trip.com',
      tag: '跨城彈性方案',
      useDays: 'Day 2 – Day 4',
      priceText: 'NT$ 620 起',
      reason: '跨大阪、京都、神戶、奈良與環球影城時可依搭乘頻率選購。',
      url: 'https://tw.trip.com/things-to-do/detail/38315578/'
    }
  ],
  tokyo: [
    {
      id: 'pass-tokyo-skyliner',
      name: '京成電鐵 Skyliner 特急（成田 ⇄ 上野）',
      provider: 'Klook',
      tag: '進城最快直達',
      useDays: 'Day 1 · Day 5',
      priceText: 'NT$ 490 起',
      reason: '41 分鐘直達上野與日暮里，回程拖行李免擠山手線。',
      url: 'https://www.klook.com/'
    },
    {
      id: 'pass-tokyo-subway',
      name: 'Tokyo Subway Ticket（24H / 48H / 72H）',
      provider: 'KKday',
      tag: '市區搭地鐵超省',
      useDays: 'Day 2 – Day 4',
      priceText: 'NT$ 265 起',
      reason: '東京 Metro 與都營地鐵全線搭到飽，一天搭 4 趟以上即回本。',
      url: 'https://www.kkday.com/'
    }
  ],
  okinawa: [
    {
      id: 'pass-okinawa-car',
      kind: 'rental-car',
      name: '沖繩那霸機場租車比價（含中文導航）',
      provider: 'Trip.com',
      tag: '家族親子首選',
      useDays: '全程通用',
      priceText: '每日 NT$ 1,180 起',
      reason: '往返美國村、美麗海水族館與古宇利島最省時彈性。',
      url: 'https://tw.trip.com/carhire/'
    },
    {
      id: 'pass-okinawa-monorail',
      name: '沖繩單軌電車 Yui Rail 1 日／2 日券',
      provider: 'Klook',
      tag: '那霸市區免開車',
      useDays: 'Day 1 · Day 4',
      priceText: 'NT$ 175 起',
      reason: '機場進出國際通與市區飯店，不自駕時刷 QR Code 直接搭。',
      url: 'https://www.klook.com/'
    }
  ],
  shikoku: [
    {
      id: 'pass-shikoku-jr',
      name: 'JR 四國鐵路周遊券（3 / 4 / 5 日）',
      provider: 'KKday',
      tag: '不自駕孝親必買',
      useDays: '全程通用',
      priceText: 'NT$ 2,750 起',
      reason: '涵蓋高松 ⇄ 琴平 ⇄ 松山 JR 特急列車，來回一趟松山即回本。',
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
      reason: '三代同堂或攜帶長輩大行李，機場直接取車點對點移動最輕鬆。',
      url: 'https://tw.trip.com/carhire/'
    }
  ]
}
