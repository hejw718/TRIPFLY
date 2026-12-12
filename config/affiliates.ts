// 全站合作平台連結統一設定檔
// 填入真實平台 ID 後即會自動附加對應參數；未填寫時自動輸出乾淨原網址，絕不露出假佔位符

export type AffiliateProvider = 'Trip.com' | 'Klook' | 'KKday' | 'Agoda' | 'Booking'

export const AFFILIATE_CONFIG = {
  tripCom: {
    allianceId: '11682231',
    sid: '338170939'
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
          url.searchParams.set('Allianceid', AFFILIATE_CONFIG.tripCom.allianceId)
          url.searchParams.set('SID', AFFILIATE_CONFIG.tripCom.sid)
          url.searchParams.set('trip_sub1', cleanSub)
        }
        break
      case 'Klook':
        if (isConfiguredId(AFFILIATE_CONFIG.klook.aid)) {
          const redirectUrl = new URL('https://affiliate.klook.com/redirect')
          redirectUrl.searchParams.set('aid', AFFILIATE_CONFIG.klook.aid)
          if (isConfiguredId(AFFILIATE_CONFIG.klook.affAdid)) {
            redirectUrl.searchParams.set('aff_adid', AFFILIATE_CONFIG.klook.affAdid)
          }
          redirectUrl.searchParams.set('k_site', baseUrl)
          redirectUrl.searchParams.set('utm_campaign', cleanSub)
          return redirectUrl.toString()
        }
        break
      case 'KKday':
        if (isConfiguredId(AFFILIATE_CONFIG.kkday.cid)) {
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
 * 統一產生三大平台（Klook / KKday / Trip.com）的精準票券搜尋頁連結並自動帶入追蹤碼，
 * 避免硬寫商品 ID 造成下架、404 或對應到錯的商品。
 */
export function buildTicketSearchUrl(
  provider: AffiliateProvider,
  rawName: string,
  subId = 'tripfly'
): string {
  // 清理括號內備註與斜線，保留最精準的商品關鍵字
  const cleanKw = rawName
    .replace(/（.*?）|\(.*?\)/g, ' ')
    .replace(/[／/].*$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  const encoded = encodeURIComponent(cleanKw || rawName.trim())

  let baseUrl = `https://www.klook.com/zh-TW/search/result/?query=${encoded}`
  if (provider === 'KKday') {
    baseUrl = `https://www.kkday.com/zh-tw/product/productlist?keyword=${encoded}`
  } else if (provider === 'Trip.com') {
    baseUrl = `https://tw.trip.com/things-to-do/list?keyword=${encoded}`
  }
  return buildAffiliateUrl(provider, baseUrl, subId)
}

/** 推薦住宿訂房搜尋連結：飯店名＋城市關鍵字，帶分潤參數。 */
export function buildHotelSearchUrl(
  provider: AffiliateProvider,
  hotelName: string,
  cityName: string,
  subId = 'tripfly'
): string {
  const keyword = `${hotelName.replace(/（.*?）|\(.*?\)/g, ' ').trim()} ${cityName}`.trim()
  const encoded = encodeURIComponent(keyword)
  const baseUrl =
    provider === 'Klook'
      ? `https://www.klook.com/zh-TW/search/result/?query=${encoded}`
      : provider === 'KKday'
        ? `https://www.kkday.com/zh-tw/product/productlist?keyword=${encoded}`
        : `https://tw.trip.com/hotels/list?keyword=${encoded}`
  return buildAffiliateUrl(provider, baseUrl, subId)
}
