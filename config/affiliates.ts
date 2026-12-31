// 全站合作平台連結統一設定檔
// 填入真實平台 ID 後即會自動附加對應參數；未填寫時自動輸出乾淨原網址，絕不露出假佔位符

export type AffiliateProvider = 'Trip.com' | 'Klook' | 'KKday' | 'Agoda' | 'Booking'

export const AFFILIATE_CONFIG = {
  tripCom: {
    allianceId: '11682231',
    sid: '338170939',
    sub3: 'D22073172'
  },
  klook: {
    aid: '147447',
    affAdid: '1636409'
  },
  kkday: {
    cid: '28687'
  },
  agoda: {
    cid: ''
  },
  booking: {
    aid: ''
  }
} as const

function isConfiguredId(value: string): boolean {
  const trimmed = value.trim()
  return Boolean(trimmed) && !trimmed.startsWith('YOUR_')
}

export function buildAffiliateUrl(
  provider: AffiliateProvider,
  baseUrl: string,
  subId = 'tripfly'
): string {
  try {
    const url = new URL(baseUrl)
    const cleanSub = subId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)

    switch (provider) {
      case 'Trip.com':
        if (isConfiguredId(AFFILIATE_CONFIG.tripCom.allianceId) && isConfiguredId(AFFILIATE_CONFIG.tripCom.sid)) {
          // 統一轉成台灣繁中版 tw.trip.com，避免 id/in/us/sg 等外站子網域跳出外文或外幣
          if (url.hostname.endsWith('trip.com')) {
            url.hostname = 'tw.trip.com'
          }
          url.searchParams.set('Allianceid', AFFILIATE_CONFIG.tripCom.allianceId)
          url.searchParams.set('SID', AFFILIATE_CONFIG.tripCom.sid)
          url.searchParams.set('trip_sub1', cleanSub)
          if (isConfiguredId(AFFILIATE_CONFIG.tripCom.sub3)) {
            url.searchParams.set('trip_sub3', AFFILIATE_CONFIG.tripCom.sub3)
          }
        }
        break
      case 'Klook':
        if (isConfiguredId(AFFILIATE_CONFIG.klook.aid)) {
          // Klook 官方規範：在 www.klook.com 網址後直接加上 ?aid=xxxx 即可追蹤成效
          // （s.klook.com 短網址無法追蹤，cap/guest 等子網域一併正規化為 www.klook.com，
          // 並統一轉為 /zh-TW/activity/ 繁體中文頁）
          if (url.hostname.endsWith('klook.com') && url.hostname !== 's.klook.com') {
            url.hostname = 'www.klook.com'
            url.pathname = url.pathname.replace(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?activity\//i, '/zh-TW/activity/')
            url.searchParams.set('aid', AFFILIATE_CONFIG.klook.aid)
            if (isConfiguredId(AFFILIATE_CONFIG.klook.affAdid)) {
              url.searchParams.set('aff_adid', AFFILIATE_CONFIG.klook.affAdid)
            }
            url.searchParams.set('utm_campaign', cleanSub)
            return url.toString()
          }
        }
        break
      case 'KKday':
        if (isConfiguredId(AFFILIATE_CONFIG.kkday.cid)) {
          // 統一轉為 /zh-tw/product/ 繁體中文頁
          if (url.hostname.endsWith('kkday.com')) {
            url.pathname = url.pathname.replace(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?product\//i, '/zh-tw/product/')
          }
          url.searchParams.set('cid', AFFILIATE_CONFIG.kkday.cid)
          url.searchParams.set('ud1', cleanSub)
        }
        break
      case 'Agoda':
        if (isConfiguredId(AFFILIATE_CONFIG.agoda.cid)) {
          url.searchParams.set('cid', AFFILIATE_CONFIG.agoda.cid)
          url.searchParams.set('tag', cleanSub)
        }
        break
      case 'Booking':
        if (isConfiguredId(AFFILIATE_CONFIG.booking.aid)) {
          url.searchParams.set('aid', AFFILIATE_CONFIG.booking.aid)
          url.searchParams.set('label', cleanSub)
        }
        break
    }

    return url.toString()
  } catch {
    return baseUrl
  }
}

/**
 * 票券連結只給「直達商品頁」：平台搜尋頁、分類頁、城市頁與首頁
 * 一律不算（點進去還要自己找，等於沒賣）。沒有已確認的直達商品
 * 就不顯示連結，不用搜尋頁充數。
 */
export function isDirectAffiliateProductUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl)
    const path = url.pathname
    if (url.hostname.endsWith('klook.com')) return /\/activity\/\d+(-|\/|$)/.test(path)
    if (url.hostname.endsWith('kkday.com')) return /\/product\/\d+(-|\/|$)/.test(path)
    if (url.hostname.endsWith('trip.com')) return /\/things-to-do\/detail\/\d+/.test(path)
    return false
  } catch {
    return false
  }
}

export interface DirectTicketLink {
  provider: AffiliateProvider
  url: string
}
// 已確認的直達商品頁（2026-12-12 逐項查證 Klook／KKday／Trip.com，
// 網址取自搜尋結果的商品頁；追蹤參數已清除，分潤參數由 buildAffiliateUrl 附加）。
// 平台沒賣單票的（長崎電車、名古屋／札幌／仙台地鐵、江之電、岡山電車、
// 首爾氣候同行卡、Navigo、紐西蘭本地交通卡、胡志明地鐵卡等）不列，
// 連結自動隱藏，不用搜尋頁充數。順序即優先序：具體名稱排前面。
type LinkTuple = [AffiliateProvider, string]
const P = (pattern: RegExp, links: LinkTuple[]) => ({
  pattern,
  links: links.map(([provider, url]) => ({ provider, url }))
})

const DIRECT_TICKET_PRODUCTS: Array<{
  pattern: RegExp
  links: Array<{ provider: AffiliateProvider; url: string }>
}> = [
  // ---- eSIM（依國家；站點提示用城市名時也對得到）----
  P(/(?=.*esim)(日本|東京|大阪|京都|沖繩|九州|北海道|福岡|名古屋|神戶|奈良|廣島|仙台|橫濱|鎌倉|四國|高松|松山)/i, [
    ['Klook', 'https://www.klook.com/activity/109393-japan-esim-high-speed-internet-qr-code-voucher/'],
    ['KKday', 'https://www.kkday.com/en/product/154783'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/45999298']
  ]),
  P(/(?=.*esim)(韓國|首爾|釜山|濟州|仁川|大邱|慶州|全州)/i, [
    ['Klook', 'https://www.klook.com/en-US/activity/74292-4g-esim-southkorea/'],
    ['KKday', 'https://www.kkday.com/en-us/product/138273-korea-network-card-korea-express-esim-500mb-5gb-50gb-unlimited-plan-south-korea'],
    ['Trip.com', 'https://id.trip.com/things-to-do/detail/46000611/']
  ]),
  P(/(?=.*esim)(紐西蘭|奧克蘭|羅托魯瓦|威靈頓|基督城)/i, [
    ['Klook', 'https://www.klook.com/activity/109341-new-zealand-esim-high-speed-internet-qr-code-voucher/'],
    ['KKday', 'https://www.kkday.com/en/product/575105'],
    ['Trip.com', 'https://us.trip.com/things-to-do/detail/46005472']
  ]),
  P(/(?=.*esim)(泰國|曼谷|清邁|普吉)/i, [
    ['Klook', 'https://www.klook.com/activity/110438-thailand-esim-high-speed-internet-qr-code-in-the-voucher/'],
    ['KKday', 'https://www.kkday.com/en/product/622025'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/89076159/']
  ]),
  P(/(?=.*esim)(越南|峴港|胡志明|河內|會安)/i, [
    ['Klook', 'https://www.klook.com/activity/123902-vietnam-esim-high-speed-internet-qr-code-voucher/'],
    ['KKday', 'https://www.kkday.com/en/product/580231'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/105150078']
  ]),
  P(/(?=.*esim)(法國|巴黎)/i, [
    ['Klook', 'https://www.klook.com/en-GB/activity/161040-5g-esim-france-orange-sfr/'],
    ['KKday', 'https://www.kkday.com/en/product/182907'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/116649316/']
  ]),
  P(/(?=.*esim)(冰島|雷克雅維克)/i, [
    ['Klook', 'https://www.klook.com/en-IN/activity/216182-iceland-esim-travel/'],
    ['KKday', 'https://www.kkday.com/en-hk/product/933007'],
    ['Trip.com', 'https://sg.trip.com/things-to-do/detail/110700263/']
  ]),
  P(/(?=.*esim)(中國|上海|北京|廣州|深圳|成都|廈門)/i, [
    ['Klook', 'https://www.klook.com/en-CA/activity/128576-china-esim-high-speed-internet-qr-code-voucher/'],
    ['KKday', 'https://www.kkday.com/en/product/931966'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/49267952']
  ]),
  P(/(?=.*esim)香港/i, [
    ['Klook', 'https://www.klook.com/en-US/activity/132216-esim-hong-kong-with-high-speed-and-stable-internet-connection/'],
    ['KKday', 'https://www.kkday.com/en-in/product/932204'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/93409303']
  ]),
  P(/(?=.*esim)澳門/i, [['KKday', 'https://www.kkday.com/en-in/product/932204']]),
  P(/(?=.*esim)新加坡/i, [
    ['Klook', 'https://www.klook.com/activity/107849-singapore-esim-high-speed-internet/'],
    ['KKday', 'https://www.kkday.com/en/product/546902'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/96680330']
  ]),
  P(/(?=.*esim)(馬來西亞|吉隆坡|檳城)/i, [
    ['Klook', 'https://www.klook.com/activity/110713-malaysia-esim-high-speed-internet-qr-code-in-the-voucher/'],
    ['KKday', 'https://www.kkday.com/en/product/145366'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/100454071']
  ]),
  P(/(?=.*esim)(菲律賓|馬尼拉|宿霧|長灘)/i, [
    ['Klook', 'https://www.klook.com/en-PH/activity/151203-philippines-esim-high-speed-internet-qr-code-voucher/'],
    ['KKday', 'https://www.kkday.com/en/product/570621'],
    ['Trip.com', 'https://ph.trip.com/things-to-do/detail/57490039']
  ]),
  P(/(?=.*esim)(印尼|峇里|雅加達)/i, [
    ['Klook', 'https://www.klook.com/activity/109371-indonesia-esim-high-speed-internet-qr-code-voucher/'],
    ['KKday', 'https://www.kkday.com/en/product/859117'],
    ['Trip.com', 'https://in.trip.com/things-to-do/detail/46278708/']
  ]),
  P(/(?=.*esim)(美國|紐約|洛杉磯|夏威夷|舊金山|西雅圖|拉斯維加斯)/i, [
    ['Klook', 'https://www.klook.com/activity/108033-usa-esim-travel/'],
    ['KKday', 'https://www.kkday.com/en/product/139105'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/108166501/']
  ]),
  P(/(?=.*esim)(英國|倫敦)/i, [
    ['Klook', 'https://www.klook.com/activity/110722-uk-esim-high-speed-internet-qr-code-in-the-voucher/'],
    ['KKday', 'https://www.kkday.com/en-ph/product/764907'],
    ['Trip.com', 'https://sg.trip.com/things-to-do/detail/116648591/']
  ]),
  P(/(?=.*esim)(德國|柏林|慕尼黑|法蘭克福)/i, [
    ['Klook', 'https://www.klook.com/en-IN/activity/204745-5g-esim-germany-o2/'],
    ['KKday', 'https://www.kkday.com/en/product/550345'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/100911961/']
  ]),
  P(/(?=.*esim)(義大利|羅馬|米蘭|威尼斯|佛羅倫斯)/i, [
    ['Klook', 'https://www.klook.com/activity/153169-5g-italy-unlimited-data-esim-vodafone-italy/'],
    ['KKday', 'https://www.kkday.com/en/product/550345'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/99975608']
  ]),
  P(/(?=.*esim)(西班牙|巴塞隆納|馬德里)/i, [
    ['Klook', 'https://www.klook.com/en-US/activity/163606/'],
    ['KKday', 'https://www.kkday.com/en/product/535371'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/116650041/']
  ]),
  P(/(?=.*esim)(澳洲|雪梨|墨爾本|布里斯本|伯斯)/i, [
    ['Klook', 'https://www.klook.com/en-GB/activity/109206-australia-esim-high-speed-internet-qr-code-voucher/'],
    ['KKday', 'https://www.kkday.com/en-us/product/155270'],
    ['Trip.com', 'https://my.trip.com/things-to-do/detail/81473078']
  ]),
  P(/(?=.*esim)(加拿大|溫哥華|多倫多)/i, [
    ['Klook', 'https://www.klook.com/en-US/activity/110812-canada-esim-high-speed-internet-qr-code-in-the-voucher/'],
    ['KKday', 'https://www.kkday.com/en/product/144369-canada-network-card-1-3-5-10-gb-total-esim'],
    ['Trip.com', 'https://nz.trip.com/things-to-do/detail/53821377/']
  ]),

  // ---- 韓國票券 ----
  P(/visit busan pass/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/84003-visit-busan-pass/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/138477'],
    ['Trip.com', 'https://in.trip.com/things-to-do/detail/50618334/']
  ]),
  P(/discover seoul pass|首爾轉轉卡/i, [
    ['Klook', 'https://www.klook.com/en-AU/activity/3819-discover-seoul-pass-seoul/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/12827-korea-discover-seoul-pass-card-version'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/69947788/']
  ]),
  P(/wowpass/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/84049-wowpass-card-korea/'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/66033197']
  ]),
  P(/t-?money/i, [
    ['Klook', 'https://www.klook.com/activity/18054-klook-t-money-card-seoul/'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/108463086/']
  ]),
  P(/korail/i, [
    ['Klook', 'https://www.klook.com/en-SG/activity/2847-korea-rail-pass-seoul/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/2930-korea-ktx-train-discounted-korail-day-pass'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/88358168/']
  ]),
  P(/\barex\b|仁川機場.*直達列車/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/1163-airport-railroad-express-arex-seoul/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/2878-arex-incheon-airport-express-train-one-way-nonstop-ticket-to-seoul-station-south-korea'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/50095890']
  ]),
  P(/金海機場.*(接送|專車)/, [['KKday', 'https://www.kkday.com/zh-tw/product/18410']]),

  // ---- 日本鐵路周遊券（具體在前）----
  P(/jr.*九州|九州.*jr/i, [
    ['Klook', 'https://www.klook.com/en-SG/activity/2371-jr-kyushu-jr-pass/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/3494-jr-kyushu-rail-pass'],
    ['Trip.com', 'https://ph.trip.com/things-to-do/detail/76269847/']
  ]),
  P(/jr.*北海道/i, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/122531'],
    ['Trip.com', 'https://pk.trip.com/things-to-do/detail/47329728/']
  ]),
  P(/jr.*東日本|jr.*東北/i, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/6681-jr-east-pass-tohoku-area'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/85285958/']
  ]),
  P(/jr.*關西廣島|關西廣島.*周遊/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/3278-5-day-jr-kansai-hiroshima-area-pass-jr-pass/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/20310-jr-west-kansai-hiroshima-area-pass-e-mco-voucher-japan'],
    ['Trip.com', 'https://tw.trip.com/things-to-do/detail/82398844/']
  ]),
  P(/jr.*關西地區|關西地區.*鐵路周遊/i, [
    ['Klook', 'https://www.klook.com/en-US/activity/3276-4-day-jr-west-kansai-rail-pass-jr-pass/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/25777-jr-kansai-area-pass-japan'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/102276634']
  ]),
  P(/jr\s*四國|四國鐵路周遊/i, [
    ['Klook', 'https://www.klook.com/en-SG/activity/68089-7-day-jr-all-shikoku-rail-pass/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/22003'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/42251350/']
  ]),
  P(/jr.*全國|japan rail pass|日本鐵路周遊/i, [
    ['Klook', 'https://www.klook.com/en-GB/activity/1420-7-day-whole-japan-rail-pass-jr-pass/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/20291-all-japan-rail-pass-with-delivery-to-taiwan-hong-kong-south-korea-singapore'],
    ['Trip.com', 'https://ca.trip.com/things-to-do/detail/101815453']
  ]),
  P(/山陽新幹線/, [
    ['Klook', 'https://www.klook.com/zh-HK/activity/79827-jr-sanyo-shinkansen/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/144768-japan-transportation-one-way-ticket-jr-sanyo-shinkansen'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/52573087']
  ]),
  P(/haruka|はるか/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/18400-jr-haruka-airport-express-train-tickets-osaka/'],
    ['KKday', 'https://www.kkday.com/en/product/18940-kansai-airport-haruka-ticket-japan'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/87364606']
  ]),
  P(/n'ex|成田特快/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/173165-narita-express-n-ex-round-trip-train-ticket-narita-airport-tokyo/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/529712']
  ]),
  P(/skyliner/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/1410-skyliner-tokyo/'],
    ['KKday', 'https://www.kkday.com/en/product/7913-keisei-skyliner-narita-airport-express-ticket'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/91365213/']
  ]),
  P(/rapi:t|南海電鐵/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/599-nankai-line-airport-express-osaka/'],
    ['KKday', 'https://www.kkday.com/en-us/product/19691'],
    ['Trip.com', 'https://in.trip.com/things-to-do/detail/57078589/']
  ]),
  P(/京阪電車.*(1\s*日|一日|觀光)/, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/9882-kyoto-osaka-sightseeing-pass-japan/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/19255'],
    ['Trip.com', 'https://tw.trip.com/things-to-do/detail/87422276/']
  ]),

  // ---- 日本市區交通／景點周遊券 ----
  P(/大阪周遊卡|osaka amazing pass/i, [
    ['Klook', 'https://www.klook.com/en-HK/activity/82312-amazing-pass-osaka/'],
    ['KKday', 'https://www.kkday.com/en/product/12156-osaka-amazing-pass-e-ticket-japan']
  ]),
  P(/tokyo subway|東京地鐵.*(24|48|72|一日|券)/i, [
    ['Klook', 'https://www.klook.com/activity/1552-subway-ticket-tokyo/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/5989-24-48-72-hr-tokyo-subway-ticket-japan'],
    ['Trip.com', 'https://pk.trip.com/things-to-do/detail/24465457/']
  ]),
  P(/suica/i, [['Klook', 'https://www.klook.com/activity/16917-suica-ic-card-tokyo/']]),
  P(/icoca/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/1754-icoca-ic-card-osaka/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/37493-japan-prepaid-transportation-card-icoca-osaka-kansai-airpot-pick-up']
  ]),
  P(/沖繩樂享周遊|enjoy pass|have fun in okinawa/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/97490-have-fun-in-okinawa/'],
    ['KKday', 'https://www.kkday.com/zh-hk/product/634699'],
    ['Trip.com', 'https://tw.trip.com/things-to-do/detail/110647809/']
  ]),
  P(/yui rail|沖繩單軌/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/94557-okinawa-monorail-yuirail/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/151513-okinawa-yui-rail-e-ticket-japan']
  ]),
  P(/sunq/i, [
    ['Klook', 'https://www.klook.com/activity/28320-kyushu-sunq-pass/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/144706-sunq-pass-unlimited-bus-ferry-tickets-kyushu-shimonoseki-nagato-japan'],
    ['Trip.com', 'https://us.trip.com/things-to-do/detail/56562963/']
  ]),
  P(/福岡地鐵/, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/26871-fukuoka-subway-unlimited-pass/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/19755-fukuoka-city-subway-day-pass-japan'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/53919882']
  ]),
  P(/熊本市電|熊本.*一日乘車/, [['KKday', 'https://www.kkday.com/zh-tw/product/183991']]),
  P(/西鐵.*太宰府|太宰府.*套票/, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/208352-fukuoka-nishitetsu-sightseeing-pass-round-trip-fukuoka-dazaifu/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/21437-japan-kyushu-tickets-dazaifu-yanagawa-tour-package'],
    ['Trip.com', 'https://in.trip.com/things-to-do/detail/103086200/']
  ]),
  P(/豪斯登堡/, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/7254-huis-ten-bosch-ticket-fukuoka-kumamoto/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/3988-japan-nagasaki-huis-ten-bosch-ticket']
  ]),
  P(/名鐵.*(機場|特急)|中部機場.*名古屋/, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/15411-central-japan-international-airport-nagoya/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/20418-chubu-centrair-international-airport-express-train-transfer-to-nagoya']
  ]),
  P(/函館市電|函館.*套票/, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/135031-hakodate-special-ticket-2023-instant-reservation-japan']
  ]),
  P(/橫濱地鐵|橫濱.*一日券|minato burari/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/111555-minato-burari-ticket/']
  ]),
  P(/廣島電鐵|廣島.*(宮島|周遊|一日券)|visit hiroshima/i, [
    ['Klook', 'https://www.klook.com/en-AU/activity/17095-hiroshima-tourist-pass-kyushu-fukuoka-kumamoto/'],
    ['KKday', 'https://www.kkday.com/zh-hk/product/139942-visit-hiroshima-tourist-pass-hiroshima'],
    ['Trip.com', 'https://us.trip.com/things-to-do/detail/89310735/']
  ]),
  P(/箱根周遊|hakone free ?pass/i, [
    ['Klook', 'https://www.klook.com/activity/821-hakone-transport-day-pass-tokyo/'],
    ['KKday', 'https://www.kkday.com/en-us/product/2329-hakone-freepass'],
    ['Trip.com', 'https://tw.trip.com/things-to-do/detail/48503545/']
  ]),
  P(/江之島鎌倉|鎌倉.*周遊/, [
    ['Klook', 'https://www.klook.com/en-MY/activity/241456-enoshima-kamakura-freepass/']
  ]),

  // ---- 台灣／東南亞／歐洲／紐西蘭 ----
  P(/台灣高鐵周遊|高鐵周遊券|thsr/i, [
    ['Klook', 'https://www.klook.com/activity/808-thsr-unlimited-rail-pass-2-3-5-day/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/2700-taiwan-high-speed-rail-unlimited-pass'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/104556586']
  ]),
  P(/台北捷運|台北.*一日票/, [
    ['Klook', 'https://www.klook.com/activity/91567-taipei-metro-day-pass/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/173079-taipei-mrt-ticket-unlimited-rides'],
    ['Trip.com', 'https://sg.trip.com/things-to-do/detail/62831582/']
  ]),
  P(/高雄捷運/, [
    ['Klook', 'https://www.klook.com/activity/22715-unlimited-mrt-pass-kaohsiung/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/101864-1-day-2-day-kaohsiung-mrt-light-rail-ticket-taiwan'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/54194967']
  ]),
  P(/台南公車/, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/37288-tainan-tourist-bus-number-98-day-pass/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/30619'],
    ['Trip.com', 'https://tw.trip.com/things-to-do/detail/111354429/']
  ]),
  P(/悠遊卡|easycard/i, [
    ['Klook', 'https://www.klook.com/en-SG/activity/5777-public-transport-easycard-taipei/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/36319-easycard-taiwan-public-transit-card-unlimited-4g-sim-card-taoyuan-airport'],
    ['Trip.com', 'https://in.trip.com/things-to-do/detail/76188525/']
  ]),
  P(/bts.*(一日|空鐵)|空鐵一日/i, [
    ['Klook', 'https://www.klook.com/activity/10329-bangkok-sky-train-bts-one-day-pass-bangkok/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/141557-bangkok-bts-skytrain-one-day-pass'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/71927053/']
  ]),
  P(/rabbit/i, [
    ['Klook', 'https://www.klook.com/activity/11626-bts-skytrain-rabbit-card-bangkok/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/264846'],
    ['Trip.com', 'https://sg.trip.com/things-to-do/detail/71910519-bangkok-bts-skytrain-rabbit-card/']
  ]),
  P(/巴拿山/, [
    ['Klook', 'https://www.klook.com/en-SG/activity/13283-ba-na-hills-ticket-da-nang/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/26212-ba-na-hills-da-nang-cable-car-ticket'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/98297528/']
  ]),
  P(/paris museum pass|博物館周遊/i, [
    ['Klook', 'https://www.klook.com/en-US/activity/3310-museum-pass-paris/'],
    ['KKday', 'https://www.kkday.com/en/product/120855-paris-museum-pass-france-europe'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/114984010/']
  ]),
  P(/rer b|戴高樂.*巴黎/, [
    ['Klook', 'https://www.klook.com/activity/37072-shared-charles-de-gaulle-airport-transfers-paris/']
  ]),
  P(/雷克雅維克城市卡|reykjavik city/i, [
    ['Klook', 'https://www.klook.com/en-NZ/activity/107911-reykjavik-city-pass/'],
    ['KKday', 'https://www.kkday.com/en-us/product/250897'],
    ['Trip.com', 'https://ph.trip.com/things-to-do/detail/48921886/']
  ]),
  P(/flybus/i, [
    ['Klook', 'https://www.klook.com/activity/3517-keflavik-airport-shuttle-flybus-reykjavik/'],
    ['KKday', 'https://www.kkday.com/en/product/602883'],
    ['Trip.com', 'https://www.trip.com/things-to-do/detail/100161757/']
  ]),
  // 奧克蘭（2026-12-27 查證 Klook 商品頁）
  P(/奧克蘭博物館|auckland museum/i, [
    ['Klook', 'https://www.klook.com/activity/17842-war-memorial-museum-ticket-auckland/']
  ]),
  P(/奧克蘭天空塔|sky tower/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/2213-sky-tower-auckland/']
  ]),
  P(/哈比人村|哈比村|hobbiton/i, [
    ['Klook', 'https://www.klook.com/en-AU/activity/96027-hobbiton-guided-day-tour/'],
    ['KKday', 'https://www.kkday.com/en-au/product/9606-hobbiton-movie-set-tour-new-zealand']
  ]),
  P(/懷托摩|螢火蟲洞|waitomo/i, [
    ['Klook', 'https://www.klook.com/en-HK/activity/122902-waitomo-glow-worm-caves/'],
    ['KKday', 'https://www.kkday.com/en/product/932174']
  ]),

  // ---- 景點門票／站點導購（具體景點才給，泛稱不給）----
  P(/迪士尼/, [
    ['Klook', 'https://www.klook.com/en-US/activity/695-tokyo-disney-resort-1-day-pass-tokyo/'],
    ['KKday', 'https://www.kkday.com/en/product/19252']
  ]),
  P(/環球影城|universal studios|\busj\b/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/46604-universal-studios-japan-e-ticket-osaka-qr-code/'],
    ['KKday', 'https://www.kkday.com/en/product/2247-universal-studios-japan-ticket-osaka']
  ]),
  P(/美麗海水族館/, [['KKday', 'https://www.kkday.com/en-id/product/18680-okinawa-churaumi-aquarium-admission-ticket-japan']]),
  P(/海遊館/, [
    ['Klook', 'https://www.klook.com/activity/598-osaka-aquarium-kaiyukan-japan/'],
    ['KKday', 'https://www.kkday.com/en/product/4849-osaka-aquarium-kaiyukan-ticket']
  ]),
  // SEA LIFE 釜山水族館（2026-12-23 查證直達商品頁；官網另有售票，
  // 平台商品含水族館單票與 Brickman 套票選項，購買時看清方案）
  P(/(?=.*(sea\s*life|水族館))(釜山|海雲台|busan)/i, [
    ['Klook', 'https://www.klook.com/en-CA/activity/1251-sea-life-aquarium-busan/'],
    ['KKday', 'https://www.kkday.com/en/product/2880-sea-life-busan-aquarium-tickets-korea']
  ]),
  P(/首爾塔|n seoul tower/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/412-n-seoul-tower-seoul/'],
    ['KKday', 'https://www.kkday.com/en/product/2768-n-seoul-tower-observatory-ticket-south-korea']
  ]),
  P(/晴空塔|skytree/i, [['Klook', 'https://www.klook.com/en-US/activity/41352-tokyo-skytree/']]),
  // 東京池需購票補連結（2026-12-26 查證直達商品頁；淺草文化展望台免費、
  // 國立博物館／科學博物館／國立新美術館／葛西臨海水族園／河口湖美術館／木之花美術館
  // 無平台直達單票，不硬湊）
  P(/teamlab\s*planets/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/25300-teamlab-planets-toyosu-tokyo-ticket/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/22396-japan-teamlab-planets-tokyo-ticket']
  ]),
  P(/富士急樂園|fuji-q/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/95879-fujiq-highland-admission-ticket/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/20133-fuji-q-highland-e-ticket']
  ]),
  P(/陽光水族館|sunshine aquarium/i, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/14547-sunshine-aquarium-ticket-tokyo/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/166262-sunshine-aquarium-60-observation-deck-park-ikebukuro-tokyo']
  ]),
  P(/音樂與森之美術館|音樂森林美術館/, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/138288-yamanashi-kawaguchiko-music-forest-museum-admission-ticket']
  ]),
  P(/森美術館|mori art museum/i, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/18946-tokyo-city-view-ticket-roppongi-hills-observatory']
  ]),
  // 福岡塔／九州國立博物館（2026-12-24 查證直達商品頁）
  P(/福岡塔|fukuoka tower/i, [
    ['Klook', 'https://www.klook.com/activity/19854-tower-entrance-ticket-fukuoka/'],
    ['KKday', 'https://www.kkday.com/en/product/18813-japan-fukuoka-tower-e-ticket']
  ]),
  P(/九州國立博物館|kyushu national museum/i, [
    ['Klook', 'https://www.klook.com/activity/35833-kyushu-national-museum-admission/'],
    ['KKday', 'https://www.kkday.com/en/product/568052']
  ]),
  P(/梅田藍天|空中庭園展望台/, [
    ['Klook', 'https://www.klook.com/en-US/activity/35861-umeda-sky-building-kuchu-teien-observatory-ticket/']
  ]),
  P(/大阪城/, [['Klook', 'https://www.klook.com/activity/30110-osaka-castle-ticket/']]),
  P(/釜山樂天世界|樂天世界.*釜山/, [
    ['Klook', 'https://www.klook.com/activity/75094-lotte-world-busan/'],
    ['KKday', 'https://www.kkday.com/en-us/product/19296-busan-lotte-world-adventure-tickets-korea']
  ]),
  P(/樂天世界/, [
    ['Klook', 'https://www.klook.com/activity/251-lotte-world-seoul/'],
    ['KKday', 'https://www.kkday.com/en-my/product/2948-lotte-world-ticket-seoul-korea']
  ]),
  P(/玉泉洞|沖繩世界/, [
    ['Klook', 'https://www.klook.com/en-HK/activity/37791-okinawa-world-ticket/'],
    ['KKday', 'https://www.kkday.com/en/product/178749']
  ]),
  P(/天空膠囊|海岸列車/, [
    ['Klook', 'https://www.klook.com/activity/133293-haeundae-blueline-park-ticket-in-busan/'],
    ['KKday', 'https://www.kkday.com/en/product/123012-haeundae-blueline-park-sky-capsule-beach-train-ticket']
  ]),
  P(/松島.*纜車|海上纜車/, [
    ['Klook', 'https://www.klook.com/activity/29068-busan-air-cruise-cable-car-ticket/'],
    ['KKday', 'https://www.kkday.com/en/product/19674']
  ]),
  P(/x the sky/i, [
    ['Klook', 'https://www.klook.com/en-IN/activity/81280-busan-haeundae-lct-x-the-sky-admission-ticket/'],
    ['KKday', 'https://www.kkday.com/en-ph/product/105514-busan-x-the-sky-observatory-ticket-haeundae']
  ]),
  P(/嵐山小火車|嵐山.*火車|sagano/i, [
    ['Klook', 'https://www.klook.com/en-SG/activity/17066-sagano-romantic-train-ticket-kyoto/'],
    ['KKday', 'https://www.kkday.com/en/product/131948-sagano-romantic-train-one-way-ticket-saga-kameoka']
  ]),
  P(/河口湖纜車|富士山.*纜車|全景纜車/, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/89462-mt-fuji-panoramic-ropeway-round-trip-ticket-yamanashi/'],
    ['KKday', 'https://www.kkday.com/en/product/141628-lake-kawaguchi-mt-fuji-panoramic-ropeway-round-trip-ticket']
  ]),
  // ---- 近郊一日遊跟團（2026-12-23 查證，挑市區出發、行程最貼近該區的團；
  //      搜尋字來自 data/dayTripAreas.ts 的 tourKeyword）----
  P(/富士山.*一日遊/, [
    ['Klook', 'https://www.klook.com/activity/93901-mtfuji-one-day-tour-tokyo/'],
    ['KKday', 'https://www.kkday.com/en-us/product/148912-mount-fuji-day-tour-from-tokyo-with-optional-meal-japan']
  ]),
  P(/鎌倉.*江之島.*一日遊/, [
    ['Klook', 'https://www.klook.com/activity/25457-kamakura-enoshima-day-tour-tokyo/'],
    ['KKday', 'https://www.kkday.com/en-us/product/19096-tokyo-bus-tour-tsurugaoka-hachimangu-hasedera-temple-kamakura-buddha-enoshima-japan']
  ]),
  P(/姬路.*一日遊/, [
    ['Klook', 'https://www.klook.com/activity/82959-himeji-himeji-castle-join-one-day-bus-tour-osaka/'],
    ['KKday', 'https://www.kkday.com/en-us/product/578569']
  ]),
  P(/有馬.*一日遊/, [
    ['Klook', 'https://www.klook.com/activity/220782-osaka-arima-onsen-rokkosan-farm-full-day-tour/'],
    ['KKday', 'https://www.kkday.com/en/product/140011-kobe-day-tou-from-osaka-sanda-premium-outlet-arima-onsen-mt-rokko-night-view-round-trip-transfer']
  ]),
  P(/(?=.*韓服)(釜山|甘川)/, [
    ['Klook', 'https://www.klook.com/en-US/activity/44779-busan-gamcheon-cultural-village-hanbok-rental/'],
    ['KKday', 'https://www.kkday.com/en/product/580327'],
    ['Trip.com', 'https://tw.trip.com/things-to-do/detail/111354534/']
  ]),
  P(/韓服/, [
    ['Klook', 'https://www.klook.com/activity/7955-hanbok-rental-voucher-at-kyeonbokgung-store-in-hanboknam-seoul/'],
    ['KKday', 'https://www.kkday.com/en/product/262429'],
    ['Trip.com', 'https://tw.trip.com/things-to-do/detail/62013158/']
  ]),
  P(/olive young/i, [['Klook', 'https://www.klook.com/activity/126803-olive-young-cash-voucher/']]),
  // ---- 需購票補連結（2026-12-30 逐個查證直達商品頁；套票／特展票／通票不列，
  //      查無直達的在卡片標「現場購票」，不硬湊搜尋頁）----
  P(/通天閣/, [['Klook','https://www.klook.com/zh-TW/activity/76766-osaka-tsutenkaku-admission-ticket/'],['KKday','https://www.kkday.com/zh-tw/product/174504']]),
  P(/大阪歷史博物館/, [['Klook','https://www.klook.com/zh-HK/activity/150785-osaka-museum-of-history-ticket/']]),
  P(/布引香草園/, [['Klook','https://www.klook.com/zh-TW/activity/37865-kobe-nunobiki-herb-gardens-ticket/'],['KKday','https://www.kkday.com/zh-tw/product/138694']]),
  P(/高知城歷史博物館/, [['KKday','https://www.kkday.com/zh-tw/product/133794']]),
  P(/坂本龍馬紀念館/, [['Klook','https://www.klook.com/zh-HK/activity/249302-kochi-prefectural-sakamoto-ryoma-memorial-museum/'],['KKday','https://www.kkday.com/zh-tw/product/133761-sakamoto-ryoma-memorial-museum-kochi-japan']]),
  P(/junglia/i, [['Klook','https://www.klook.com/zh-TW/activity/141671-junglia-okinawa/'],['KKday','https://www.kkday.com/zh-tw/product/265423-okinawa-junglia-ticket']]),
  P(/沖繩縣立博物館/, [['KKday','https://www.kkday.com/zh-tw/product/139352-okinawa-prefectural-museum-art-museum-ticket-naha']]),
  P(/東南植物樂園/, [['Klook','https://www.klook.com/zh-TW/activity/13582-southeast-botanical-gardens-e-ticket-okinawa/'],['KKday','https://www.kkday.com/zh-tw/product/31146']]),
  P(/飛鳥乃湯泉/, [['Klook','https://www.klook.com/zh-TW/activity/137498-dogo-onsen/'],['KKday','https://www.kkday.com/zh-tw/product/124904-dogo-onsen-annex-asuka-no-yu-ticket-private-room-lounge-ehime']]),
  P(/札幌電視塔/, [['Klook','https://www.klook.com/zh-TW/activity/1304-sapporo-tv-tower-ticket-hokkaido/'],['KKday','https://www.kkday.com/zh-tw/product/23607-sapporo-tv-tower-observation-deck-ticket-japan']]),
  P(/藻岩山/, [['Klook','https://www.klook.com/zh-TW/activity/99611-mt-moiwa-ropeway/'],['KKday','https://www.kkday.com/zh-tw/product/145835-mt-moiwa-ropeway-mini-cable-car-round-trip-ticket-package-japan']]),
  P(/天狗山纜車/, [['Klook','https://www.klook.com/zh-TW/activity/50815-mt-tengu-ropeway-otaru/'],['KKday','https://www.kkday.com/zh-tw/product/125844-otaru-tenguyama-ropeway-ticket']]),
  P(/尼克斯海洋公園/, [['Klook','https://www.klook.com/zh-TW/activity/14723-noboribetsu-marine-park-nixe-admission-ticket-hokkaido/'],['KKday','https://www.kkday.com/zh-tw/product/20514']]),
  P(/有珠山纜車/, [['Klook','https://www.klook.com/activity/7754-usuzan-ropeway-round-trip-ticket-hokkaido/']]),
  P(/函館山纜車/, [['KKday','https://www.kkday.com/zh-tw/product/548082']]),
  P(/aoao/i, [['Klook','https://www.klook.com/zh-TW/activity/106605-aoao-sapporo-aquarium-hokkaido/'],['KKday','https://www.kkday.com/zh-tw/product/488772']]),
  P(/北海道博物館/, [['Klook','https://www.klook.com/zh-TW/activity/94560-hokkaido-museum-general-exhibition/'],['KKday','https://www.kkday.com/zh-tw/product/170055']]),
  P(/小樽水族館/, [['KKday','https://www.kkday.com/zh-tw/product/139823-otaru-aquarium-admission-ticket-hokkaido']]),
  P(/dmm.*水族館/i, [['Klook','https://www.klook.com/zh-TW/activity/55241-dmm-kariyushi-aquarium-ticket-okinawa/'],['KKday','https://www.kkday.com/zh-tw/product/116588-okinawa-dmm-kariyushi-aquarium-ticket-japan']]),
  P(/國立科學博物館/, [['Klook','https://www.klook.com/zh-TW/activity/38549-national-museum-nature-science-ticket-tokyo/'],['KKday','https://www.kkday.com/zh-tw/product/573902']]),
  P(/東京國立博物館/, [['Klook','https://www.klook.com/zh-TW/activity/115796-tokyo-national-museum/']]),
  P(/京都水族館/, [['Klook','https://www.klook.com/zh-TW/activity/15334-aquarium-admission-ticket-kyoto/'],['KKday','https://www.kkday.com/zh-tw/product/149556-kyoto-aquarium-admission-ticket-japan']]),
  P(/京都鐵道博物館/, [['Klook','https://www.klook.com/zh-TW/activity/27246-kyoto-railway-museum-ticket/'],['KKday','https://www.kkday.com/zh-tw/product/123551-kyoto-railway-museum-tickets-japan']]),
  P(/奈良國立博物館/, [['KKday','https://www.kkday.com/zh-tw/product/622060']]),
  P(/枚方公園/, [['Klook','https://www.klook.com/zh-TW/activity/49191-hirakata-park/'],['KKday','https://www.kkday.com/zh-tw/product/145316']]),
  P(/四國水族館/, [['Klook','https://www.klook.com/activity/74358-shikoku-aquarium/']]),
  P(/愛寶樂園|everland/i, [['Klook','https://www.klook.com/zh-TW/activity/252-everland-seoul/'],['KKday','https://www.kkday.com/zh-tw/product/2914-everland-theme-park-admission-ticket-korea']]),
  P(/club d oasis/i, [['Klook','https://www.klook.com/zh-TW/activity/98838-clubd-oasis-spa-water-park-admission-busan/'],['KKday','https://www.kkday.com/zh-tw/product/158792']]),
  P(/熊本城/, [['Klook','https://www.klook.com/zh-TW/activity/149422-kumamoto-castle-ticket/'],['KKday','https://www.kkday.com/zh-tw/product/270648']]),
  P(/哥拉巴園/, [['Klook','https://www.klook.com/zh-TW/activity/96420-glover-garden/'],['KKday','https://www.kkday.com/zh-tw/product/185359']]),
  P(/^出島$/, [['KKday','https://www.kkday.com/zh-tw/product/536464']]),
  P(/小倉城/, [['KKday','https://www.kkday.com/zh-tw/product/284265']]),
  P(/別府地獄/, [['Klook','https://www.klook.com/zh-TW/activity/29063-beppu-jigoku-onsen-ticket/'],['KKday','https://www.kkday.com/zh-tw/product/122902-beppu-hell-tour-common-admission-ticket-advance-ticket-japan']]),
  P(/仙巖園/, [['Klook','https://www.klook.com/zh-TW/activity/38419-sengan-en-garden-ticket-kagoshima/'],['KKday','https://www.kkday.com/zh-tw/product/248971']]),
  P(/名古屋城/, [['Klook','https://www.klook.com/zh-TW/activity/136815-nagoya-castle-ticket/']]),
  P(/磁浮.*鐵道館/, [['Klook','https://www.klook.com/zh-TW/activity/142201-scmaglev-and-railway-park-ticket/']]),
  P(/吉卜力公園/, [['Klook','https://www.klook.com/zh-TW/activity/132673-ghibli-park-ticket/']]),
  P(/名古屋港水族館/, [['Klook','https://www.klook.com/zh-TW/activity/1759-port-of-nagoya-public-aquarium-nagoya/'],['KKday','https://www.kkday.com/zh-tw/product/4862']]),
  P(/鳥羽水族館/, [['KKday','https://www.kkday.com/zh-tw/product/139801-mie-toba-aquarium-admission-ticket']]),
  P(/yokohama air cabin/i, [['KKday','https://www.kkday.com/zh-tw/product/124708-yokohama-air-cabin-cosmo-clock-21-ticket']]),
  P(/橫濱麵包超人/, [['Klook','https://www.klook.com/zh-HK/activity/181093-yokohama-anpanman-chidlren-museum/']]),
  P(/廣島和平紀念資料館/, [['Klook','https://www.klook.com/zh-TW/activity/106604-hiroshima-peace-memorial-museum-permanent-exhibitions-admission/']]),
  P(/蒂普亞|te puia/i, [['Klook','https://www.klook.com/zh-TW/activity/2216-te-puia-night-cultural-experience-rotorua/'],['KKday','https://www.kkday.com/zh-tw/product/123256-te-puia-tour-maori-culture-experience-pohutu-geyser-haka-dance-rotorua']]),
  P(/波利尼西亞溫泉/, [['Klook','https://www.klook.com/zh-TW/activity/87842-polynesian-spa-geothermal-hot-springs-rotorua-new-zealand/'],['KKday','https://www.kkday.com/en/product/123722-polynesian-spa-rotorua-new-zealand']]),

  // ---- 熱門名店線上訂位（2026-12-30 / 12-31 逐店查證直達商品頁，只放有確認商品 ID 的餐廳）----
  P(/淺草今半/, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/99123-asakusa-imahan-kokusai-street-head-restaurant-reservation-asakusa/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/149414']
  ]),
  P(/敘敘苑.*晴空塔|敘敘苑.*solamachi/i, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/278509']
  ]),
  P(/bazooka\s*f/i, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/207456']
  ]),
  P(/牛たん\s*荒/, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/199368']
  ]),
  P(/湯豆腐\s*嵯峨野/, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/125156-yudoufu-sagano-japanese-wasyoku-meal-in-kyoto/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/165433']
  ]),
  P(/wassia/i, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/220615']
  ]),
  P(/王妃家.*明洞/, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/94600-wangbijip-myeongdong-main-store/']
  ]),
  P(/目利銀次/, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/81361-mekikinogenjishintoshin-okinawa/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/138667']
  ]),
  P(/札幌螃蟹本家/, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/15668-kani-honke-sapporo-hokkaido/'],
    ['KKday', 'https://www.kkday.com/zh-tw/product/276581']
  ]),
  P(/札幌啤酒園/, [
    ['Klook', 'https://www.klook.com/zh-TW/activity/5012-sapporo-beer-garden-hokkaido/']
  ]),
  P(/成吉思汗だるま/, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/238947']
  ]),
  P(/阿佐利本店/, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/238077']
  ]),
  P(/やきとり番長/, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/237889']
  ]),
  P(/燒肉本部牧場.*國際通/, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/141237']
  ]),
  P(/燒肉本部牧場.*本部/, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/213404']
  ]),
  P(/炭燒鰻富士/, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/227699']
  ]),
  P(/かわ屋祇園/, [
    ['KKday', 'https://www.kkday.com/zh-tw/product/278275']
  ])
]

const COMPARE_PROVIDER_ORDER: AffiliateProvider[] = ['Klook', 'KKday', 'Trip.com']

/**
 * 依票券名稱回傳直達商品連結（帶分潤參數）。
 * own 是資料本身帶的連結，只有直達商品頁才採用；
 * 找不到任何直達商品時回傳空陣列，呼叫端不顯示連結。
 */
export function directTicketLinksFor(
  name: string,
  subId = 'tripfly',
  own?: { provider: AffiliateProvider; url?: string } | null
): DirectTicketLink[] {
  const byProvider = new Map<AffiliateProvider, string>()
  if (own?.url && isDirectAffiliateProductUrl(own.url)) {
    byProvider.set(own.provider, own.url)
  }
  for (const product of DIRECT_TICKET_PRODUCTS) {
    if (!product.pattern.test(name)) continue
    for (const link of product.links) {
      if (!byProvider.has(link.provider)) byProvider.set(link.provider, link.url)
    }
  }
  return COMPARE_PROVIDER_ORDER.filter((provider) => byProvider.has(provider)).map(
    (provider) => ({
      provider,
      url: buildAffiliateUrl(provider, byProvider.get(provider)!, subId)
    })
  )
}

/** 推薦住宿訂房搜尋連結：飯店名＋城市關鍵字，帶分潤參數。 */
export function buildHotelSearchUrl(
  provider: AffiliateProvider,
  hotelName: string,
  cityName: string,
  subId = 'tripfly',
  dates?: { checkIn?: string; checkOut?: string }
): string {
  const cleanHotel = hotelName.replace(/（.*?）|\(.*?\)/g, ' ').trim()
  // 城市名太長（自訂目的地）會稀釋搜尋，飯店名本身已含地名就不加
  const keyword = cityName && cityName.length <= 6 && !cleanHotel.includes(cityName)
    ? `${cleanHotel} ${cityName}`
    : cleanHotel
  const encoded = encodeURIComponent(keyword)
  const checkIn = dates?.checkIn && /^\d{4}-\d{2}-\d{2}$/.test(dates.checkIn) ? dates.checkIn : ''
  const checkOut = dates?.checkOut && /^\d{4}-\d{2}-\d{2}$/.test(dates.checkOut) ? dates.checkOut : ''
  const los = checkIn && checkOut
    ? Math.max(1, Math.round((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000))
    : 0
  const baseUrl =
    provider === 'Agoda'
      ? `https://www.agoda.com/zh-tw/search?textToSearch=${encoded}${checkIn ? `&checkIn=${checkIn}` : ''}${los > 0 ? `&los=${los}` : ''}`
      : provider === 'Booking'
        ? `https://www.booking.com/searchresults.zh-tw.html?ss=${encoded}${checkIn ? `&checkin=${checkIn}` : ''}${checkOut ? `&checkout=${checkOut}` : ''}`
        : provider === 'Klook'
          ? `https://www.klook.com/zh-TW/search/result/?query=${encoded}`
          : provider === 'KKday'
            ? `https://www.kkday.com/zh-tw/product/productlist?keyword=${encoded}`
            : `https://tw.trip.com/hotels/list?keyword=${encoded}${checkIn ? `&checkin=${checkIn}` : ''}${checkOut ? `&checkout=${checkOut}` : ''}`
  return buildAffiliateUrl(provider, baseUrl, subId)
}

/**
 * 需購票但沒有直達商品連結時，卡片要誠實講哪裡買，不要只寫需購票讓人猜。
 * 多數是現場購票；少數指定日期／預約制要先上官網買。
 */
export function ticketPurchaseNoteFor(name: string): string {
  if (/麵包超人|合味道紀念館/.test(name)) return '需購票・先上官網買日期票'
  if (/由布院之森/.test(name)) return '需購票・先上官網訂位'
  return '需購票・現場購票'
}
