// 全站聯盟行銷夥伴統一設定檔
// 上線核准各平台帳號後，只需替換以下對應 ID，全站所有導購連結即會自動帶入分潤追蹤參數

export type AffiliateProvider = 'Trip.com' | 'Klook' | 'KKday' | 'Agoda' | 'Booking'

export const AFFILIATE_CONFIG = {
  tripCom: {
    allianceId: 'YOUR_TRIP_ALLIANCE_ID',
    sid: 'YOUR_TRIP_SID'
  },
  klook: {
    aid: 'YOUR_KLOOK_AID'
  },
  kkday: {
    cid: 'YOUR_KKDAY_CID'
  },
  agoda: {
    cid: 'YOUR_AGODA_CID'
  },
  booking: {
    aid: 'YOUR_BOOKING_AID'
  }
} as const

// 自動將聯盟追蹤參數與來源頁面標記（Sub-ID）附加至目標網址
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
        url.searchParams.set('Allianceid', AFFILIATE_CONFIG.tripCom.allianceId)
        url.searchParams.set('SID', AFFILIATE_CONFIG.tripCom.sid)
        url.searchParams.set('trip_sub1', cleanSub)
        break
      case 'Klook':
        url.searchParams.set('aid', AFFILIATE_CONFIG.klook.aid)
        url.searchParams.set('utm_campaign', cleanSub)
        break
      case 'KKday':
        url.searchParams.set('cid', AFFILIATE_CONFIG.kkday.cid)
        url.searchParams.set('ud1', cleanSub)
        break
      case 'Agoda':
        url.searchParams.set('cid', AFFILIATE_CONFIG.agoda.cid)
        url.searchParams.set('tag', cleanSub)
        break
      case 'Booking':
        url.searchParams.set('aid', AFFILIATE_CONFIG.booking.aid)
        url.searchParams.set('label', cleanSub)
        break
    }

    return url.toString()
  } catch {
    return baseUrl
  }
}
