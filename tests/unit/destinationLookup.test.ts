import { afterEach, describe, expect, it } from 'vitest'
import {
  clearDestinationLookups,
  getDestinationCurrency,
  getDestinationTimezoneInfo,
  isKnownDestination,
  registerDestinationLookup,
  resolveDestinationAirport,
  resolveDestinationCountry,
  resolveDestinationProfile,
  sanitizeDestinationLookup
} from '~/utils/destination'

const greece = {
  label: '希臘',
  country: '希臘',
  iana: 'Europe/Athens',
  airportCode: 'ath',
  airportName: '雅典國際機場',
  currencyCode: 'EUR',
  currencyLabel: '歐元',
  rateToTwd: 35
}

afterEach(() => clearDestinationLookups())

describe('sanitizeDestinationLookup：AI 回傳的目的地資料要驗證過才用', () => {
  it('合格資料整理後保留，機場代碼轉大寫', () => {
    expect(sanitizeDestinationLookup(greece, '希臘')).toEqual({
      query: '希臘',
      label: '希臘',
      country: '希臘',
      iana: 'Europe/Athens',
      airportCode: 'ATH',
      airportName: '雅典國際機場',
      currencyCode: 'EUR',
      currencyLabel: '歐元',
      rateToTwd: 35
    })
  })

  it('時區不是有效 IANA、缺國家或名稱（不存在的地方）時整筆不要', () => {
    expect(sanitizeDestinationLookup({ ...greece, iana: 'Europe/Atlantis' }, '希臘')).toBeNull()
    expect(sanitizeDestinationLookup({ ...greece, iana: 'UTC+2' }, '希臘')).toBeNull()
    expect(sanitizeDestinationLookup({ ...greece, country: '' }, '希臘')).toBeNull()
    expect(sanitizeDestinationLookup({ label: '' }, '亞特蘭提斯')).toBeNull()
    expect(sanitizeDestinationLookup(null, '希臘')).toBeNull()
    expect(sanitizeDestinationLookup('希臘', '希臘')).toBeNull()
  })

  it('機場代碼不合格就當沒有機場，幣別不合理就不帶幣別，其他照用', () => {
    const r = sanitizeDestinationLookup({ ...greece, airportCode: 'Athens', rateToTwd: -1 }, '希臘')!
    expect(r.airportCode).toBe('')
    expect(r.airportName).toBe('')
    expect(r.currencyCode).toBeUndefined()
    expect(r.iana).toBe('Europe/Athens')
  })

  it('去掉 HTML 與控制字元', () => {
    const r = sanitizeDestinationLookup({ ...greece, label: '<b>希臘</b>' }, '希臘')!
    expect(r.label).toBe('b希臘/b')
  })
})

describe('registerDestinationLookup：查得的資料讓時差、機場、國家、幣別各處都解析得到', () => {
  it('登記前查不到，登記後全部帶入', () => {
    expect(resolveDestinationProfile('希臘')).toBeNull()
    expect(isKnownDestination('希臘')).toBe(false)
    expect(getDestinationCurrency('busan', '希臘')).toBeNull()

    expect(registerDestinationLookup(sanitizeDestinationLookup(greece, '希臘'), '希臘')).toBe(true)
    expect(resolveDestinationProfile('希臘')?.aiLookup).toBe(true)
    expect(resolveDestinationAirport('busan', '希臘')).toEqual({ code: 'ATH', name: '雅典國際機場' })
    expect(resolveDestinationCountry('busan', '希臘')).toBe('希臘')
    const tz = getDestinationTimezoneInfo('busan', '希臘', new Date('2027-01-15T12:00:00Z'))
    expect(tz.iana).toBe('Europe/Athens')
    expect(tz.offsetHours).toBe(2)
    expect(getDestinationCurrency('busan', '希臘')).toEqual({ code: 'EUR', label: '歐元', rateToTwd: 35 })
    // AI 查得的不算在名單內，畫面會提示使用者確認
    expect(isKnownDestination('希臘')).toBe(false)
  })

  it('目的地文字已改成別的地方時不套用舊結果', () => {
    expect(registerDestinationLookup(sanitizeDestinationLookup(greece, '希臘'), '土耳其')).toBe(false)
    expect(resolveDestinationProfile('希臘')).toBeNull()
  })

  it('名單內的目的地不受影響', () => {
    expect(isKnownDestination('法國巴黎')).toBe(true)
    expect(resolveDestinationProfile('法國巴黎')?.aiLookup).toBeUndefined()
    expect(isKnownDestination('')).toBe(true)
  })
})
