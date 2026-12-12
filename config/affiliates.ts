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
 * 票券連結只給「直達商品頁」：平台搜尋頁、分類頁、城市頁與首頁
 * 一律不算（點進去還要自己找，等於沒賣）。沒有已確認的直達商品
 * 就不顯示連結，不用搜尋頁充數。
 */
export function isDirectAffiliateProductUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl)
    const path = url.pathname
    if (url.hostname.endsWith('klook.com')) return /\/activity\/\d+-/.test(path)
    if (url.hostname.endsWith('kkday.com')) return /\/product\/\d+\/?$/.test(path)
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

// 已確認的直達商品頁（沿用站內既有資料的商品網址，不猜新商品）。
// 之後要新增票券連結，先確認平台真的有賣並把商品頁加進這裡。
const DIRECT_TICKET_PRODUCTS: Array<{
  pattern: RegExp
  links: Array<{ provider: AffiliateProvider; url: string }>
}> = [
  {
    pattern: /visit busan pass/i,
    links: [
      { provider: 'Klook', url: 'https://www.klook.com/zh-TW/activity/84003-visit-busan-pass/' },
      { provider: 'KKday', url: 'https://www.kkday.com/zh-tw/product/138477' }
    ]
  },
  {
    pattern: /wowpass/i,
    links: [{ provider: 'Klook', url: 'https://www.klook.com/zh-TW/activity/84049-wowpass-card-korea/' }]
  },
  {
    pattern: /rapi:t|南海電鐵/i,
    links: [{ provider: 'Klook', url: 'https://www.klook.com/zh-TW/activity/599-nankai-line-airport-express-osaka/' }]
  },
  {
    pattern: /京阪電車.*(1\s*日|一日|觀光)/,
    links: [{ provider: 'KKday', url: 'https://www.kkday.com/zh-tw/product/19255' }]
  },
  {
    pattern: /jr\s*四國|四國鐵路周遊/i,
    links: [{ provider: 'KKday', url: 'https://www.kkday.com/zh-tw/product/22003' }]
  },
  {
    pattern: /\barex\b/i,
    links: [{ provider: 'Klook', url: 'https://www.klook.com/zh-TW/activity/1163-airport-railroad-express-arex-seoul/' }]
  },
  {
    pattern: /skyliner/i,
    links: [{ provider: 'Klook', url: 'https://www.klook.com/zh-TW/activity/1410-skyliner-tokyo/' }]
  },
  {
    pattern: /環球影城|universal studios|\busj\b/i,
    links: [{ provider: 'Klook', url: 'https://www.klook.com/zh-TW/activity/46604-universal-studios-japan-e-ticket-osaka-qr-code/' }]
  }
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
