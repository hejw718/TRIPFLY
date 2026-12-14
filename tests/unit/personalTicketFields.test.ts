import { describe, expect, it } from 'vitest'
import { stripPersonalTicketFields, validateAndSanitizePlan } from '~/server/utils/tripStore'
import { restorePersonalTicketFields } from '~/utils/personalTicketFields'
import type { PlannerState } from '~/types/travel'
import { makeState } from './fixtures'

/** 作者裝置上的完整行程：每站票券有憑證連結與訂單編號，套票有購買來源 */
function makeLocalPlan(): PlannerState {
  return makeState({
    ownedPassIds: ['visit-busan'],
    ownedPassLinks: { 'visit-busan': 'https://example.com/voucher/123' },
    ownedPassSources: { 'visit-busan': 'Klook' },
    days: [
      {
        dayNumber: 1,
        title: '第 1 天',
        placeIds: ['hotel', 'museum', 'tower', 'hotel'],
        tickets: {
          1: { purchased: true, entryTime: '10:00', note: '訂單 A-001', ticketUrl: 'https://example.com/a', priceLocal: 15000 },
          2: { purchased: true, note: '訂單 B-002', ticketUrl: 'https://example.com/b' }
        }
      },
      {
        dayNumber: 2,
        title: '第 2 天',
        placeIds: ['hotel', 'park', 'park'],
        tickets: {
          1: { purchased: true, ticketUrl: 'https://example.com/park-am' },
          2: { purchased: true, ticketUrl: 'https://example.com/park-pm' }
        }
      }
    ]
  })
}

describe('stripPersonalTicketFields：雲端行程不存個人票券資訊', () => {
  it('拿掉每站憑證連結、訂單編號，以及套票購買來源與憑證連結', () => {
    const cloud = stripPersonalTicketFields(makeLocalPlan())
    expect(cloud.ownedPassLinks).toBeUndefined()
    expect(cloud.ownedPassSources).toBeUndefined()
    for (const day of cloud.days) {
      for (const ticket of Object.values(day.tickets || {})) {
        expect(ticket).not.toHaveProperty('ticketUrl')
        expect(ticket).not.toHaveProperty('note')
      }
    }
  })

  it('保留行程本身需要的欄位：是否已購、入場時段、已付金額、持有的套票', () => {
    const cloud = stripPersonalTicketFields(makeLocalPlan())
    expect(cloud.days[0].tickets?.[1]).toEqual({ purchased: true, entryTime: '10:00', priceLocal: 15000 })
    expect(cloud.days[0].tickets?.[2]).toEqual({ purchased: true })
    expect(cloud.ownedPassIds).toEqual(['visit-busan'])
  })

  it('不修改傳進來的原始資料', () => {
    const local = makeLocalPlan()
    const snapshot = JSON.parse(JSON.stringify(local))
    stripPersonalTicketFields(local)
    expect(local).toEqual(snapshot)
  })
})

describe('validateAndSanitizePlan：存雲端前的檢查', () => {
  it('通過檢查的行程會拿掉個人票券資訊', () => {
    const result = validateAndSanitizePlan(makeLocalPlan())
    expect(result.ok).toBe(true)
    expect(result.sanitized?.days[0].tickets?.[1]).not.toHaveProperty('ticketUrl')
    expect(result.sanitized?.ownedPassLinks).toBeUndefined()
  })

  it('超過 21 天拒絕', () => {
    const days = Array.from({ length: 22 }, (_, i) => ({ dayNumber: i + 1, title: '', placeIds: [] }))
    expect(validateAndSanitizePlan(makeState({ days })).ok).toBe(false)
  })

  it('超過 120 KB 拒絕', () => {
    const result = validateAndSanitizePlan(makeState({ title: 'x'.repeat(130 * 1024) }))
    expect(result.ok).toBe(false)
  })

  it('格式不對拒絕', () => {
    expect(validateAndSanitizePlan({} as PlannerState).ok).toBe(false)
  })
})

describe('restorePersonalTicketFields：載入雲端版時從本機補回', () => {
  it('存雲端再載回來，個人欄位完整補回', () => {
    const local = makeLocalPlan()
    const cloud = stripPersonalTicketFields(local)
    const restored = restorePersonalTicketFields(cloud, local)
    expect(restored.days).toEqual(local.days)
    expect(restored.ownedPassLinks).toEqual(local.ownedPassLinks)
    expect(restored.ownedPassSources).toEqual(local.ownedPassSources)
  })

  it('共編者調過站點順序時，依景點對應補回，不會掛錯站', () => {
    const local = makeLocalPlan()
    const cloud = stripPersonalTicketFields(local)
    // 雲端版第 1 天變成 飯店、tower、museum、飯店，票券也跟著換位置
    cloud.days[0].placeIds = ['hotel', 'tower', 'museum', 'hotel']
    cloud.days[0].tickets = { 1: { purchased: true }, 2: { purchased: true, entryTime: '10:00', priceLocal: 15000 } }
    restorePersonalTicketFields(cloud, local)
    expect(cloud.days[0].tickets?.[1]?.ticketUrl).toBe('https://example.com/b')
    expect(cloud.days[0].tickets?.[2]?.ticketUrl).toBe('https://example.com/a')
    expect(cloud.days[0].tickets?.[2]?.note).toBe('訂單 A-001')
  })

  it('同一天同一個景點出現兩次時，依第幾次出現對應', () => {
    const local = makeLocalPlan()
    const cloud = stripPersonalTicketFields(local)
    restorePersonalTicketFields(cloud, local)
    expect(cloud.days[1].tickets?.[1]?.ticketUrl).toBe('https://example.com/park-am')
    expect(cloud.days[1].tickets?.[2]?.ticketUrl).toBe('https://example.com/park-pm')
  })

  it('共編者已取消的票券不會被加回來', () => {
    const local = makeLocalPlan()
    const cloud = stripPersonalTicketFields(local)
    delete cloud.days[0].tickets?.[2]
    restorePersonalTicketFields(cloud, local)
    expect(cloud.days[0].tickets?.[2]).toBeUndefined()
  })

  it('景點已被移除時不補', () => {
    const local = makeLocalPlan()
    const cloud = stripPersonalTicketFields(local)
    cloud.days[0].placeIds = ['hotel', 'tower', 'hotel']
    cloud.days[0].tickets = { 1: { purchased: true } }
    restorePersonalTicketFields(cloud, local)
    expect(cloud.days[0].tickets?.[1]?.ticketUrl).toBe('https://example.com/b')
    expect(Object.keys(cloud.days[0].tickets || {})).toEqual(['1'])
  })

  it('雲端版已經有值時不覆蓋', () => {
    const local = makeLocalPlan()
    const cloud = stripPersonalTicketFields(local)
    cloud.days[0].tickets![1].ticketUrl = 'https://example.com/newer'
    restorePersonalTicketFields(cloud, local)
    expect(cloud.days[0].tickets?.[1]?.ticketUrl).toBe('https://example.com/newer')
  })

  it('本機沒有副本時原樣回傳', () => {
    const cloud = stripPersonalTicketFields(makeLocalPlan())
    const snapshot = JSON.parse(JSON.stringify(cloud))
    expect(restorePersonalTicketFields(cloud, null)).toEqual(snapshot)
  })
})
