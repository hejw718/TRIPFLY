// 依目的地國家自動產生 eSIM 購買連結（三家平台搜尋頁，帶各自的分潤參數）。
// 國家只用行程既有資料判斷（itinerary.country、站點 place.country、
// destination 解析結果）；判斷不出或國內（台灣）一律不顯示，絕不亂猜。
import { buildTicketSearchUrl, type AffiliateProvider } from '~/config/affiliates'

export interface EsimOfferGroup {
  country: string
  links: Array<{ provider: AffiliateProvider; url: string }>
}

const DOMESTIC_COUNTRIES = new Set(['台灣', '臺灣', 'taiwan'])

// subId 只能用英數（buildAffiliateUrl 會把其他字元換成底線），
// 常見國家給英文代稱，其餘用序號，確保來源標籤看得出是哪一國。
const COUNTRY_SUB_SLUGS: Record<string, string> = {
  韓國: 'korea',
  日本: 'japan',
  紐西蘭: 'newzealand',
  泰國: 'thailand',
  越南: 'vietnam',
  法國: 'france',
  冰島: 'iceland',
  中國: 'china',
  香港: 'hongkong',
  澳門: 'macau',
  新加坡: 'singapore',
  馬來西亞: 'malaysia',
  菲律賓: 'philippines',
  印尼: 'indonesia',
  美國: 'usa',
  英國: 'uk',
  德國: 'germany',
  義大利: 'italy',
  西班牙: 'spain',
  澳洲: 'australia',
  加拿大: 'canada'
}

/** 清理並去重國家清單：去掉空白、待確認與台灣（國內不用買 eSIM）。 */
export function normalizeEsimCountries(
  raw: Array<string | null | undefined>
): string[] {
  const seen = new Set<string>()
  const countries: string[] = []
  for (const value of raw) {
    const country = String(value || '').trim()
    if (!country || country.includes('待確認')) continue
    if (DOMESTIC_COUNTRIES.has(country.toLowerCase())) continue
    if (seen.has(country)) continue
    seen.add(country)
    countries.push(country)
  }
  return countries
}

/**
 * 每個國家一組 Klook / KKday / Trip.com eSIM 搜尋連結。
 * subPrefix 註明來源頁（例如 itinerary slug），subId 會是 esim_國家_來源。
 */
export function buildEsimOfferGroups(
  rawCountries: Array<string | null | undefined>,
  subPrefix: string
): EsimOfferGroup[] {
  const providers: AffiliateProvider[] = ['Klook', 'KKday', 'Trip.com']
  return normalizeEsimCountries(rawCountries).map((country, idx) => {
    const countrySlug = COUNTRY_SUB_SLUGS[country] || `c${idx + 1}`
    const subId = `esim_${countrySlug}_${subPrefix}`
    return {
      country,
      links: providers.map((provider) => ({
        provider,
        url: buildTicketSearchUrl(provider, `${country} eSIM`, subId)
      }))
    }
  })
}
