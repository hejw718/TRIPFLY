import type { CityId, ItineraryPassItem } from '~/types/travel'
import { withCombos, type BaseCityId } from '~/data/cityCombos'

// 六大熱門城市通用交通套票庫（工作台與公開行程共用，確保每個城市皆有實戰票券）
const BASE_CITY_PASSES: Record<BaseCityId, ItineraryPassItem[]> = {
  busan: [
    {
      id: 'pass-busan-vbp',
      kind: 'attraction-pass',
      // 2026-12-21 依 visitbusanpass.com 補上免費設施（Moving Photo 只是折扣，不列入）
      coveredPlaceIds: [
        'busan-songdo-cable',
        'busan-blueline-mipo',
        'busan-spa-land',
        'busan-ibgogage',
        'busan-flipbook-studio',
        'busan-songdo-laser-arena',
        'busan-arte-museum',
        'busan-cheongsapo-beach-train',
        'busan-x-the-sky',
        'busan-club-d-oasis',
        'busan-skyline-luge',
        'busan-lotte-world',
        'busan-running-man',
        'busan-samjeong-laser-arena'
      ],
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
      // 氣候同行卡與 WOWPASS 是兩張實體卡：前者無限搭要算回本，後者逐段扣款
      id: 'pass-seoul-climate',
      name: '首爾氣候同行卡（短期 1／2／3／5／7 日）',
      provider: 'KKday',
      tag: '地鐵公車無限搭',
      useDays: '全程通用',
      // 1 日券韓幣 5,000 ＋ 空卡費韓幣 3,000 ＝ 韓幣 8,000（匯率 0.025）
      priceText: 'NT$ 200 起',
      reason:
        '首爾市區地鐵與市公車無限搭，1 日券韓幣 5,000 另加一次性空卡費韓幣 3,000；仁川機場站只能下車不能上車，新盆唐線、GTX、機場巴士與首爾以外站點不適用。',
      url: 'https://www.kkday.com/'
    },
    {
      id: 'pass-seoul-wowpass',
      name: 'WOWPASS / T-money 交通儲值卡',
      provider: 'Klook',
      tag: '地鐵公車必備',
      useDays: '全程通用',
      priceText: 'NT$ 110 起',
      reason:
        '先儲值再逐段扣款，首爾地鐵與公車刷卡免找零；氣候同行卡沒回本、或行程會跑到首爾以外時改用這張。',
      url: 'https://www.klook.com/zh-TW/activity/84049-wowpass-card-korea/'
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
      id: 'pass-kansai-icoca',
      name: 'ICOCA 交通儲值卡',
      provider: 'KKday',
      tag: '關西交通必備',
      useDays: '全程通用',
      priceText: 'NT$ 420 起',
      reason: '大阪、京都、神戶、奈良的 JR、地鐵、私鐵與公車都能刷，先儲值逐段扣款。',
      url: 'https://www.kkday.com/'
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
      id: 'pass-tokyo-suica',
      name: 'Suica 交通儲值卡',
      provider: 'Klook',
      tag: '東京交通必備',
      useDays: '全程通用',
      priceText: 'NT$ 420 起',
      reason: 'JR、地鐵、私鐵與公車都能刷，先儲值逐段扣款，超商也能付款。',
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
      id: 'pass-okinawa-enjoy',
      kind: 'attraction-pass',
      coveredPlaceIds: ['okinawa-churaumi', 'okinawa-world'],
      name: '沖繩樂享周遊券（Enjoy Pass）',
      provider: 'KKday',
      tag: '景點回本',
      useDays: '景點日',
      priceText: 'NT$ 900 起',
      reason: '可選美麗海水族館、沖繩世界等景點組合，同一趟跑兩個付費景點比較容易回本，涵蓋清單以官方為準。',
      url: 'https://www.kkday.com/'
    },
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
  ],
  hokkaido: [
    {
      id: 'pass-hokkaido-jr',
      name: 'JR 北海道鐵路周遊券',
      provider: 'KKday',
      tag: '北海道跨城必買',
      useDays: '跨城移動日',
      priceText: 'NT$ 4,200 起',
      reason: '涵蓋札幌、小樽、函館、旭川等 JR 特急，札幌⇄函館來回就接近回本，特急全車指定席要先劃位。',
      url: 'https://www.kkday.com/'
    },
    {
      id: 'pass-sapporo-subway',
      name: '札幌地鐵一日券',
      provider: 'Klook',
      tag: '札幌市區搭到飽',
      useDays: '札幌市區日',
      priceText: 'NT$ 175 起',
      reason: '札幌市營地鐵全線一日無限搭，假日有更便宜的版本，市區跑多個點划算。',
      url: 'https://www.klook.com/'
    },
    {
      id: 'pass-hakodate-tram',
      name: '函館市電一日券',
      provider: 'Klook',
      tag: '函館市區移動',
      useDays: '函館市區日',
      priceText: 'NT$ 130 起',
      reason: '函館市電全線一日搭到飽，函館山纜車口、五稜郭、朝市都靠它串。',
      url: 'https://www.klook.com/'
    },
    {
      id: 'pass-hokkaido-car',
      kind: 'rental-car',
      name: '北海道租車比價（含中文導航）',
      provider: 'Trip.com',
      tag: '自駕首選',
      useDays: '全程彈性',
      priceText: '每日 NT$ 1,580 起',
      reason: '富良野、美瑛、洞爺湖等郊區自駕最順，冬季雪駕需評估經驗。',
      url: 'https://tw.trip.com/carhire/'
    }
  ],
  jeju: [
    {
      id: 'pass-jeju-car',
      kind: 'rental-car',
      name: '濟州島自駕租車比價',
      provider: 'Trip.com',
      tag: '環島推薦',
      useDays: '全程彈性',
      priceText: '每日 NT$ 1,180 起',
      reason: '濟州景點分散，自駕繞島最順，國際駕照與租車規定出發前確認。',
      url: 'https://tw.trip.com/carhire/'
    },
    {
      id: 'pass-korea-tmoney',
      name: 'T-money 交通儲值卡',
      provider: 'Klook',
      tag: '韓國交通必備',
      useDays: '全程通用',
      priceText: 'NT$ 110 起',
      reason: '全韓國地鐵與公車都能刷，先儲值逐段扣款，超商也能付款。',
      url: 'https://www.klook.com/'
    }
  ]
}
// 多城市組合：兩城票券合併（例如 AREX 進首爾、Visit Busan Pass 玩釜山）
export const CITY_PASSES: Record<CityId, ItineraryPassItem[]> = withCombos(BASE_CITY_PASSES, (a, b) => [...a, ...b])


// 自訂目的地票券庫：內建六城以外，凡是目的地解析／推薦景點池支援的
// 城市與地區都要有代表性票券，不能因為 customDestination 就整片空白。
// 複合目的地（例如「日本北九州（熊本・長崎・佐世保・福岡）」）依文字中
// 各城市出現順序合併；generic 群組（只寫國家名）只在沒有更精準的
// 城市群組命中時才出現，避免 JR 全國券跟 JR 九州券互相矛盾。
// 票價為約略台幣起價，試算文案一律標粗估、以官方為準。
export interface DestinationPassGroup {
  aliases: string[]
  passes: ItineraryPassItem[]
  generic?: boolean
}

const koreaTmoney: ItineraryPassItem = {
  id: 'pass-korea-tmoney',
  name: 'T-money 交通儲值卡',
  provider: 'Klook',
  tag: '韓國交通必備',
  useDays: '全程通用',
  priceText: 'NT$ 110 起',
  reason: '全韓國地鐵與公車都能刷，先儲值逐段扣款，超商也能付款。',
  url: 'https://www.klook.com/'
}

const japanIcCard: ItineraryPassItem = {
  id: 'pass-japan-ic',
  name: 'Suica / ICOCA 交通儲值卡',
  provider: 'Klook',
  tag: '日本交通必備',
  useDays: '全程通用',
  priceText: 'NT$ 420 起',
  reason: '日本各地 JR、地鐵、私鐵與公車多能互刷，先儲值逐段扣款。',
  url: 'https://www.klook.com/'
}

function rentalCar(id: string, place: string, price: string, reason: string): ItineraryPassItem {
  return {
    id,
    kind: 'rental-car',
    name: `${place}租車比價（含中文導航）`,
    provider: 'Trip.com',
    tag: '自駕首選',
    useDays: '全程通用',
    priceText: price,
    reason,
    url: 'https://tw.trip.com/carhire/'
  }
}

export const CUSTOM_DESTINATION_PASSES: DestinationPassGroup[] = [
  // 內建城市名被填進「其他國家」時，也要帶出該城市票券
  { aliases: ['釜山', 'busan'], passes: CITY_PASSES.busan },
  { aliases: ['首爾', 'seoul'], passes: CITY_PASSES.seoul },
  { aliases: ['京阪神', '關西', 'kansai', '大阪', 'osaka', '京都', 'kyoto'], passes: CITY_PASSES.kansai },
  { aliases: ['東京', 'tokyo'], passes: CITY_PASSES.tokyo },
  { aliases: ['沖繩', 'okinawa', '那霸', 'naha'], passes: CITY_PASSES.okinawa },
  { aliases: ['四國', 'shikoku', '高松', 'takamatsu', '松山', 'matsuyama', '德島', 'tokushima', '高知', 'kochi'], passes: CITY_PASSES.shikoku },
  {
    aliases: ['仁川', 'incheon'],
    passes: CITY_PASSES.seoul.filter((pass) => pass.id !== 'pass-seoul-discover')
  },
  {
    aliases: ['神戶', 'kobe', '奈良', 'nara'],
    passes: CITY_PASSES.kansai.filter((pass) =>
      ['pass-kansai-icoca', 'pass-kansai-rail'].includes(pass.id)
    )
  },
  {
    aliases: ['橫濱', 'yokohama', '鎌倉', 'kamakura'],
    passes: [
      {
        id: 'pass-kamakura-enoden',
        name: '江之電一日券（のりおりくん）',
        provider: 'Klook',
        tag: '鎌倉江之島必買',
        useDays: '鎌倉日',
        priceText: 'NT$ 170 起',
        reason: '江之電全線一日無限搭，鎌倉站往返長谷、江之島跑三段以上就回本。',
        url: 'https://www.klook.com/'
      },
      {
        id: 'pass-yokohama-subway',
        name: '橫濱地鐵一日券',
        provider: 'KKday',
        tag: '橫濱市區移動',
        useDays: '橫濱日',
        priceText: 'NT$ 155 起',
        reason: '橫濱市營地鐵全線一日搭到飽，市區跑多個點比較划算。',
        url: 'https://www.kkday.com/'
      },
      japanIcCard
    ]
  },
  // 九州
  {
    aliases: ['北九州', 'kitakyushu', '九州', 'kyushu', '小倉', 'kokura', '門司港', 'mojiko', '別府', 'beppu', '由布院', '湯布院', 'yufuin', '大分', 'oita', '鹿兒島', 'kagoshima'],
    passes: [
      {
        id: 'pass-kyushu-jr',
        validDays: 3,
        validOperators: ['JR_KYUSHU'],
        excludedRouteKeys: ['HAKATA_KOKURA_SHINKANSEN'],
        mutualExclusionGroup: 'KYUSHU_INTERCITY',
        category: 'PRIMARY_PASS',
        name: 'JR 九州鐵路周遊券（北九州 3 日版）',
        provider: 'KKday',
        tag: '九州跨城必買',
        useDays: '跨城移動日',
        priceText: 'NT$ 3,100 起',
        reason: '北九州版連續 3 天，涵蓋福岡、熊本、長崎、佐世保、小倉等 JR 特急與新幹線（指定範圍，博多↔小倉山陽新幹線不含），跨兩座城市以上通常回本。',
        url: 'https://www.kkday.com/'
      },
      {
        id: 'pass-kyushu-sunq',
        validDays: 2,
        validOperators: ['HIGHWAY_BUS', 'CITY_BUS'],
        mutualExclusionGroup: 'KYUSHU_INTERCITY',
        category: 'PRIMARY_PASS',
        name: 'SUNQ PASS 九州巴士周遊券',
        provider: 'Klook',
        tag: '高速巴士跨城',
        useDays: '跨城移動日',
        priceText: 'NT$ 1,900 起',
        reason: '九州高速巴士與市區巴士搭到飽，不搭 JR、靠巴士跨城時考慮。',
        url: 'https://www.klook.com/'
      },
      {
        id: 'pass-sanyo-shinkansen-hakata-kokura',
        validDays: 1,
        validOperators: ['JR_WEST_SHINKANSEN'],
        category: 'SUPPLEMENT_PASS',
        kind: 'transport-pass',
        name: '山陽新幹線博多↔小倉車票（JR 西日本）',
        provider: 'Klook',
        tag: '博多往返小倉',
        useDays: '小倉日',
        priceText: '約 NT$ 470 起',
        reason: '博多↔小倉是 JR 西日本的山陽新幹線，JR 九州鐵路周遊券不涵蓋，去小倉當天需另外買這段車票。',
        url: 'https://www.klook.com/'
      },
      rentalCar('pass-kyushu-car', '九州', '每日 NT$ 1,380 起', '阿蘇、由布院、別府等郊區景點自駕最順，機場與車站周邊都能取車。')
    ]
  },
  {
    aliases: ['福岡', 'fukuoka', '博多', 'hakata', '太宰府', 'dazaifu'],
    passes: [
      {
        id: 'pass-fukuoka-subway',
        validDays: 1,
        validOperators: ['FUKUOKA_SUBWAY'],
        category: 'SUPPLEMENT_PASS',
        name: '福岡地鐵一日券',
        provider: 'Klook',
        tag: '福岡市區含機場站搭到飽',
        useDays: '福岡市區日',
        priceText: 'NT$ 135 起',
        reason: '福岡市營地鐵全線一日無限搭，含福岡機場站；一天搭三趟以上就回本。',
        url: 'https://www.klook.com/'
      },
      {
        id: 'pass-dazaifu-nishitetsu',
        validDays: 1,
        validOperators: ['NISHITETSU'],
        category: 'SUPPLEMENT_PASS',
        name: '西鐵電車太宰府觀光套票',
        provider: 'KKday',
        tag: '太宰府來回',
        useDays: '太宰府日',
        priceText: 'NT$ 300 起',
        reason: '西鐵福岡（天神）往返太宰府的套票，去太宰府天滿宮當天用。',
        url: 'https://www.kkday.com/'
      },
      japanIcCard
    ]
  },
  {
    aliases: ['熊本', 'kumamoto', '阿蘇', 'aso'],
    passes: [
      {
        id: 'pass-kumamoto-tram',
        validDays: 1,
        validOperators: ['KUMAMOTO_TRAM'],
        category: 'SUPPLEMENT_PASS',
        name: '熊本市電一日券',
        provider: 'Klook',
        tag: '熊本市區移動',
        useDays: '熊本市區日',
        priceText: 'NT$ 105 起',
        reason: '熊本市電全線一日搭到飽，熊本城、水前寺等市區景點串聯用。',
        url: 'https://www.klook.com/'
      },
      rentalCar('pass-kumamoto-car', '熊本', '每日 NT$ 1,380 起', '去阿蘇火山、草千里自駕最彈性，市區景點再搭市電。')
    ]
  },
  {
    aliases: ['長崎', 'nagasaki'],
    passes: [
      {
        id: 'pass-nagasaki-tram',
        validDays: 1,
        validOperators: ['NAGASAKI_TRAM'],
        category: 'SUPPLEMENT_PASS',
        name: '長崎路面電車一日券',
        provider: 'Klook',
        tag: '長崎市區移動',
        useDays: '長崎市區日',
        priceText: 'NT$ 130 起',
        reason: '長崎電氣軌道全線一日搭到飽，哥拉巴園、和平公園、稻佐山纜車口都靠它串。',
        url: 'https://www.klook.com/'
      },
      japanIcCard
    ]
  },
  {
    aliases: ['佐世保', 'sasebo', '豪斯登堡', 'huis'],
    passes: [
      {
        id: 'pass-huis-ten-bosch',
        kind: 'single-ticket',
        coveredPlaceIds: ['kyushu-huis-ten-bosch'],
        name: '豪斯登堡一日門票',
        provider: 'KKday',
        tag: '主題園區門票',
        useDays: '豪斯登堡日',
        priceText: 'NT$ 1,650 起',
        reason: '豪斯登堡入園門票，建議安排大半天至整天，票種與設施範圍以官方為準。',
        url: 'https://www.kkday.com/'
      },
      japanIcCard
    ]
  },
  // 北海道與日本其他城市
  {
    aliases: ['北海道', 'hokkaido', '小樽', 'otaru'],
    passes: [
      {
        id: 'pass-hokkaido-jr',
        name: 'JR 北海道鐵路周遊券',
        provider: 'KKday',
        tag: '北海道跨城必買',
        useDays: '跨城移動日',
        priceText: 'NT$ 4,200 起',
        reason: '涵蓋札幌、小樽、函館、旭川等 JR 特急，跨兩座城市以上通常回本。',
        url: 'https://www.kkday.com/'
      },
      rentalCar('pass-hokkaido-car', '北海道', '每日 NT$ 1,580 起', '富良野、美瑛、洞爺湖等郊區自駕最順，冬季雪駕需評估經驗。')
    ]
  },
  {
    aliases: ['札幌', 'sapporo'],
    passes: [
      {
        id: 'pass-sapporo-subway',
        name: '札幌地鐵一日券',
        provider: 'Klook',
        tag: '札幌市區搭到飽',
        useDays: '札幌市區日',
        priceText: 'NT$ 175 起',
        reason: '札幌市營地鐵全線一日無限搭，假日有更便宜的版本，市區跑多個點划算。',
        url: 'https://www.klook.com/'
      },
      japanIcCard
    ]
  },
  {
    aliases: ['函館', 'hakodate'],
    passes: [
      {
        id: 'pass-hakodate-tram',
        name: '函館市電一日券',
        provider: 'Klook',
        tag: '函館市區移動',
        useDays: '函館市區日',
        priceText: 'NT$ 130 起',
        reason: '函館市電全線一日搭到飽，函館山纜車口、五稜郭、朝市都靠它串。',
        url: 'https://www.klook.com/'
      },
      japanIcCard
    ]
  },
  {
    aliases: ['名古屋', 'nagoya'],
    passes: [
      {
        id: 'pass-nagoya-subway',
        name: '名古屋地鐵一日券',
        provider: 'Klook',
        tag: '名古屋市區搭到飽',
        useDays: '名古屋市區日',
        priceText: 'NT$ 160 起',
        reason: '名古屋市營地鐵全線一日無限搭，名古屋城、榮、大須串聯用。',
        url: 'https://www.klook.com/'
      },
      {
        id: 'pass-nagoya-meitetsu-airport',
        name: '名鐵特急機場票（中部機場 ⇄ 名古屋）',
        provider: 'KKday',
        tag: '機場進城最快',
        useDays: '機場往返',
        priceText: 'NT$ 260 起',
        reason: '名鐵 μ-SKY 特急約 28 分鐘直達名古屋站，全車對號座。',
        url: 'https://www.kkday.com/'
      },
      japanIcCard
    ]
  },
  {
    aliases: ['廣島', 'hiroshima', '宮島', 'miyajima'],
    passes: [
      {
        id: 'pass-hiroshima-tram',
        name: '廣島電鐵＋宮島渡輪一日券',
        provider: 'Klook',
        tag: '廣島宮島一日',
        useDays: '廣島宮島日',
        priceText: 'NT$ 235 起',
        reason: '廣島電鐵全線加宮島渡輪一日搭到飽，市區與嚴島神社同一天最划算。',
        url: 'https://www.klook.com/'
      },
      {
        id: 'pass-jrwest-hiroshima',
        name: 'JR 西日本關西廣島鐵路周遊券',
        provider: 'KKday',
        tag: '關西廣島跨城',
        useDays: '跨城移動日',
        priceText: 'NT$ 3,600 起',
        reason: '涵蓋新大阪、京都、神戶、廣島、宮島口等 JR 與新幹線（指定範圍），跨城才回本。',
        url: 'https://www.kkday.com/'
      }
    ]
  },
  {
    aliases: ['岡山', 'okayama', '倉敷', 'kurashiki'],
    passes: [
      {
        id: 'pass-okayama-tram',
        name: '岡山路面電車一日券',
        provider: 'Klook',
        tag: '岡山市區移動',
        useDays: '岡山市區日',
        priceText: 'NT$ 85 起',
        reason: '岡山電氣軌道全線一日搭到飽，後樂園、岡山城周邊串聯用。',
        url: 'https://www.klook.com/'
      },
      {
        id: 'pass-jrwest-okayama',
        name: 'JR 西日本關西廣島鐵路周遊券',
        provider: 'KKday',
        tag: '岡山跨城移動',
        useDays: '跨城移動日',
        priceText: 'NT$ 3,600 起',
        reason: '岡山往返關西、廣島、倉敷的 JR 與新幹線（指定範圍）跨城才回本。',
        url: 'https://www.kkday.com/'
      }
    ]
  },
  {
    aliases: ['仙台', 'sendai'],
    passes: [
      {
        id: 'pass-sendai-subway',
        name: '仙台地鐵一日券',
        provider: 'Klook',
        tag: '仙台市區搭到飽',
        useDays: '仙台市區日',
        priceText: 'NT$ 185 起',
        reason: '仙台市營地鐵全線一日無限搭，市區景點跑多個點划算。',
        url: 'https://www.klook.com/'
      },
      {
        id: 'pass-jreast-tohoku',
        name: 'JR 東日本東北鐵路周遊券',
        provider: 'KKday',
        tag: '東北跨城必買',
        useDays: '跨城移動日',
        priceText: 'NT$ 6,300 起',
        reason: '涵蓋東京、仙台、盛岡、青森等東北新幹線與 JR，跨城多趟才回本。',
        url: 'https://www.kkday.com/'
      }
    ]
  },
  {
    aliases: ['日本', 'japan'],
    generic: true,
    passes: [
      {
        id: 'pass-japan-rail',
        name: 'JR 全國鐵路周遊券（7 / 14 / 21 日）',
        provider: 'KKday',
        tag: '日本跨區移動',
        useDays: '跨城移動日',
        priceText: 'NT$ 10,500 起',
        reason: '全國 JR 與新幹線（指定範圍）搭到飽，只跑單一城市通常不回本，跨區多趟再買。',
        url: 'https://www.kkday.com/'
      },
      japanIcCard
    ]
  },
  // 韓國其他城市
  {
    aliases: ['大邱', 'daegu', '全州', 'jeonju'],
    passes: [koreaTmoney]
  },
  {
    aliases: ['濟州', 'jeju'],
    passes: [
      rentalCar('pass-jeju-car', '濟州島', '每日 NT$ 1,180 起', '濟州景點分散，自駕繞島最順，國際駕照與租車規定出發前確認。'),
      koreaTmoney
    ]
  },
  {
    aliases: ['慶州', 'gyeongju'],
    passes: [
      rentalCar('pass-gyeongju-car', '慶州', '每日 NT$ 1,180 起', '佛國寺、良洞村等景點分散，自駕或包車比等公車省時。'),
      koreaTmoney
    ]
  },
  {
    aliases: ['韓國', 'korea'],
    generic: true,
    passes: [
      {
        id: 'pass-korea-korail',
        name: 'KORAIL PASS 韓國鐵路周遊券',
        provider: 'KKday',
        tag: '韓國跨城移動',
        useDays: '跨城移動日',
        priceText: 'NT$ 3,050 起',
        reason: '韓國 KTX 與一般列車搭到飽，只跑單一城市不用買，跨城多趟再考慮。',
        url: 'https://www.kkday.com/'
      },
      koreaTmoney
    ]
  },
  // 紐西蘭
  {
    aliases: ['紐西蘭', 'newzealand', 'new zealand', '奧克蘭', 'auckland', '羅托魯瓦', 'rotorua', '威靈頓', 'wellington', '基督城', 'christchurch', '皇后鎮', 'queenstown', '哈比村', 'hobbiton', '懷托摩', 'waitomo', '漢密爾頓', 'hamilton'],
    passes: [
      rentalCar('pass-nz-car', '紐西蘭', '每日 NT$ 1,480 起', '北島奧克蘭、羅托魯瓦、哈比村、懷托摩之間自駕最順，靠左行駛需先熟悉。'),
      {
        id: 'pass-nz-intercity',
        name: 'InterCity 巴士通票（FlexiPass）',
        provider: 'Klook',
        tag: '不自駕跨城',
        useDays: '跨城移動日',
        priceText: 'NT$ 1,900 起',
        reason: '紐西蘭長途巴士依時數扣抵，不自駕跨城時用，班次與路線以官方為準。',
        url: 'https://www.klook.com/'
      }
    ]
  },
  {
    aliases: ['奧克蘭', 'auckland'],
    passes: [
      {
        id: 'pass-auckland-athop',
        name: 'AT HOP 交通儲值卡',
        provider: 'Klook',
        tag: '奧克蘭交通必備',
        useDays: '全程通用',
        priceText: 'NT$ 200 起',
        reason: '奧克蘭公車、火車與渡輪刷卡，先儲值逐段扣款，比現金票便宜。',
        url: 'https://www.klook.com/'
      }
    ]
  },
  {
    aliases: ['威靈頓', 'wellington'],
    passes: [
      {
        id: 'pass-wellington-snapper',
        name: 'Snapper 交通儲值卡',
        provider: 'Klook',
        tag: '威靈頓交通必備',
        useDays: '全程通用',
        priceText: 'NT$ 200 起',
        reason: '威靈頓公車與火車刷卡，先儲值逐段扣款。',
        url: 'https://www.klook.com/'
      }
    ]
  },
  {
    aliases: ['基督城', 'christchurch'],
    passes: [
      {
        id: 'pass-christchurch-metrocard',
        name: 'Metrocard 交通儲值卡',
        provider: 'Klook',
        tag: '基督城交通必備',
        useDays: '全程通用',
        priceText: 'NT$ 200 起',
        reason: '基督城公車刷卡，先儲值逐段扣款，比現金票便宜。',
        url: 'https://www.klook.com/'
      }
    ]
  },
  {
    aliases: ['皇后鎮', 'queenstown'],
    passes: [
      {
        id: 'pass-queenstown-beecard',
        name: 'Bee Card 交通儲值卡',
        provider: 'Klook',
        tag: '皇后鎮交通必備',
        useDays: '全程通用',
        priceText: 'NT$ 200 起',
        reason: '皇后鎮 Orbus 公車刷卡，先儲值逐段扣款。',
        url: 'https://www.klook.com/'
      }
    ]
  },
  {
    aliases: ['哈比村', 'hobbiton', '懷托摩', 'waitomo'],
    passes: [
      {
        id: 'pass-nz-hobbiton-waitomo',
        kind: 'single-ticket',
        coveredPlaceIds: ['nz-hobbiton', 'nz-waitomo'],
        name: '哈比人村＋懷托摩螢火蟲洞套票',
        provider: 'KKday',
        tag: '北島必去組合',
        useDays: '哈比村懷托摩日',
        priceText: 'NT$ 3,600 起',
        reason: '兩個景點都要預約梯次，組合票通常比單買便宜，梯次與集合方式以官方為準。',
        url: 'https://www.kkday.com/'
      }
    ]
  },
  // 泰國曼谷
  {
    aliases: ['曼谷', 'bangkok'],
    passes: [
      {
        id: 'pass-bangkok-bts',
        name: 'BTS 空鐵一日券',
        provider: 'Klook',
        tag: '曼谷市區搭到飽',
        useDays: '曼谷市區日',
        priceText: 'NT$ 135 起',
        reason: 'BTS 全線一日無限搭，暹羅、Asok、河岸景點串聯，一天搭四趟以上回本。',
        url: 'https://www.klook.com/'
      },
      {
        id: 'pass-bangkok-rabbit',
        name: 'Rabbit 交通儲值卡',
        provider: 'KKday',
        tag: '曼谷交通必備',
        useDays: '全程通用',
        priceText: 'NT$ 100 起',
        reason: 'BTS 刷卡先儲值逐段扣款，免每次排隊買單程票。',
        url: 'https://www.kkday.com/'
      },
      {
        id: 'pass-bangkok-arl',
        name: '曼谷機場快線票（ARL）',
        provider: 'Klook',
        tag: '機場進城',
        useDays: '機場往返',
        priceText: 'NT$ 45 起',
        reason: '素萬那普機場搭機場快線進市區，避開曼谷塞車。',
        url: 'https://www.klook.com/'
      }
    ]
  },
  {
    aliases: ['泰國', 'thailand'],
    generic: true,
    passes: [rentalCar('pass-thailand-car', '泰國', '每日 NT$ 980 起', '郊區景點分散時自駕或包車最順，市區尖峰時段搭大眾運輸較快。')]
  },
  // 越南
  {
    aliases: ['峴港', 'danang', '會安', 'hoian'],
    passes: [
      rentalCar('pass-danang-car', '峴港', '每日 NT$ 1,180 起', '峴港、會安、巴拿山之間包車或自駕最順，含司機方案最省事。'),
      {
        id: 'pass-banahills',
        kind: 'single-ticket',
        coveredPlaceIds: [],
        name: '巴拿山纜車門票',
        provider: 'KKday',
        tag: '峴港必去門票',
        useDays: '巴拿山日',
        priceText: 'NT$ 1,150 起',
        reason: '巴拿山纜車與園區門票，黃金橋在園區內，票種範圍以官方為準。',
        url: 'https://www.kkday.com/'
      }
    ]
  },
  {
    aliases: ['胡志明', 'hochiminh', 'saigon'],
    passes: [
      {
        id: 'pass-hcmc-metro',
        name: '胡志明地鐵交通卡',
        provider: 'Klook',
        tag: '胡志明市區移動',
        useDays: '全程通用',
        priceText: 'NT$ 50 起',
        reason: '胡志明地鐵刷卡搭乘，先儲值逐段扣款，路線範圍以官方為準。',
        url: 'https://www.klook.com/'
      }
    ]
  },
  {
    aliases: ['越南', 'vietnam'],
    generic: true,
    passes: [rentalCar('pass-vietnam-car', '越南', '每日 NT$ 1,180 起', '景點分散時包車最順，含司機方案免自己開車。')]
  },
  // 法國巴黎
  {
    aliases: ['巴黎', 'paris'],
    passes: [
      {
        id: 'pass-paris-museum',
        kind: 'attraction-pass',
        coveredPlaceIds: [],
        name: 'Paris Museum Pass 博物館周遊券（2／4／6 日）',
        provider: 'Klook',
        tag: '博物館回本',
        useDays: '博物館日',
        // 官方沒有 1 日版，最低門檻就是 2 日券 €85（匯率 34）
        priceText: 'NT$ 2,890 起',
        reason: '涵蓋羅浮宮、奧賽美術館、凡爾賽宮等，官方最短是連續 48 小時的 2 日券，只排一天博物館多半不回本；涵蓋清單與預約規定以官方為準。',
        url: 'https://www.klook.com/'
      },
      {
        id: 'pass-paris-navigo',
        name: 'Navigo Easy 交通儲值卡',
        provider: 'KKday',
        tag: '巴黎交通必備',
        useDays: '全程通用',
        priceText: 'NT$ 150 起',
        reason: '巴黎地鐵與公車刷卡，先儲值逐段扣款，免買紙票。',
        url: 'https://www.kkday.com/'
      },
      {
        id: 'pass-paris-rer-airport',
        name: 'RER B 機場票（戴高樂機場 ⇄ 巴黎市區）',
        provider: 'Klook',
        tag: '機場進城',
        useDays: '機場往返',
        priceText: 'NT$ 450 起',
        reason: '戴高樂機場搭 RER B 進巴黎市區，避開塞車。',
        url: 'https://www.klook.com/'
      }
    ]
  },
  {
    aliases: ['法國', 'france'],
    generic: true,
    passes: [rentalCar('pass-france-car', '法國', '每日 NT$ 1,680 起', '巴黎以外小鎮與鄉村自駕最順，市區搭地鐵就好。')]
  },
  // 冰島
  {
    aliases: ['冰島', 'iceland', '雷克雅維克', 'reykjavik'],
    passes: [
      rentalCar('pass-iceland-car', '冰島', '每日 NT$ 2,180 起', '黃金圈、南岸、冰河湖自駕最順，冬季路況與保險出發前確認。'),
      {
        id: 'pass-iceland-flybus',
        name: 'Flybus 機場巴士票（凱夫拉維克 ⇄ 雷克雅維克）',
        provider: 'Klook',
        tag: '機場進城',
        useDays: '機場往返',
        priceText: 'NT$ 950 起',
        reason: '凱夫拉維克機場往返雷克雅維克市區的機場巴士，班次配合航班。',
        url: 'https://www.klook.com/'
      },
      {
        id: 'pass-reykjavik-citycard',
        kind: 'attraction-pass',
        coveredPlaceIds: [],
        name: '雷克雅維克城市卡（City Card）',
        provider: 'KKday',
        tag: '市區景點＋公車',
        useDays: '雷克雅維克日',
        priceText: 'NT$ 1,450 起',
        reason: '含市區公車與多座博物館、溫泉泳池，市區跑多個付費點才回本，涵蓋清單以官方為準。',
        url: 'https://www.kkday.com/'
      }
    ]
  },
  // 台灣
  {
    aliases: ['台灣', 'taiwan'],
    passes: [
      {
        id: 'pass-taiwan-thsr',
        name: '台灣高鐵周遊券',
        provider: 'KKday',
        tag: '台灣跨城移動',
        useDays: '跨城移動日',
        priceText: 'NT$ 2,200 起',
        reason: '高鐵指定天數搭到飽，跨兩座城市以上才回本，資格與範圍以官方為準。',
        url: 'https://www.kkday.com/'
      }
    ]
  },
  {
    aliases: ['台北', 'taipei'],
    passes: [
      {
        id: 'pass-taipei-mrt',
        name: '台北捷運一日票',
        provider: 'Klook',
        tag: '台北市區搭到飽',
        useDays: '台北市區日',
        priceText: 'NT$ 150 起',
        reason: '台北捷運全線一日無限搭，市區跑多個點才回本。',
        url: 'https://www.klook.com/'
      },
      {
        id: 'pass-taiwan-easycard',
        name: '悠遊卡交通儲值卡',
        provider: 'KKday',
        tag: '台灣交通必備',
        useDays: '全程通用',
        priceText: 'NT$ 100 起',
        reason: '全台捷運、公車、台鐵多能刷，先儲值逐段扣款。',
        url: 'https://www.kkday.com/'
      }
    ]
  },
  {
    aliases: ['高雄', 'kaohsiung'],
    passes: [
      {
        id: 'pass-kaohsiung-mrt',
        name: '高雄捷運一日票',
        provider: 'Klook',
        tag: '高雄市區搭到飽',
        useDays: '高雄市區日',
        priceText: 'NT$ 150 起',
        reason: '高雄捷運與輕軌一日無限搭，市區跑多個點才回本。',
        url: 'https://www.kkday.com/'
      }
    ]
  },
  {
    aliases: ['台南', 'tainan'],
    passes: [
      {
        id: 'pass-tainan-bus',
        name: '台南公車一日券',
        provider: 'Klook',
        tag: '台南市區移動',
        useDays: '台南市區日',
        priceText: 'NT$ 90 起',
        reason: '台南市區公車一日搭到飽，古蹟與美食點串聯用。',
        url: 'https://www.klook.com/'
      }
    ]
  }
]
