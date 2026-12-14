import { describe, expect, it } from 'vitest'
import { aiQuotaKeys, createWindowCounter, reserveAiQuotaWith } from '~/server/utils/rateLimit'

describe('createWindowCounter：記憶體限流', () => {
  it('時間窗內超過上限就擋，並告知要等幾秒', () => {
    const c = createWindowCounter()
    const t0 = 1_000_000
    for (let i = 0; i < 3; i++) expect(c.hit('a', 3, 60_000, t0 + i).ok).toBe(true)
    const blocked = c.hit('a', 3, 60_000, t0 + 10_000)
    expect(blocked.ok).toBe(false)
    expect(blocked.retryAfterSec).toBe(50)
  })

  it('時間窗過了重新計算', () => {
    const c = createWindowCounter()
    const t0 = 1_000_000
    c.hit('a', 1, 60_000, t0)
    expect(c.hit('a', 1, 60_000, t0 + 59_999).ok).toBe(false)
    expect(c.hit('a', 1, 60_000, t0 + 60_000).ok).toBe(true)
  })

  it('不同 IP／不同 API 各算各的', () => {
    const c = createWindowCounter()
    expect(c.hit('geocode:1.1.1.1', 1, 60_000, 0).ok).toBe(true)
    expect(c.hit('geocode:2.2.2.2', 1, 60_000, 0).ok).toBe(true)
    expect(c.hit('parse-ig:1.1.1.1', 1, 60_000, 0).ok).toBe(true)
    expect(c.hit('geocode:1.1.1.1', 1, 60_000, 0).ok).toBe(false)
  })

  it('key 太多時清掉過期的，記憶體不會一直長', () => {
    const c = createWindowCounter(3)
    c.hit('a', 5, 1000, 0)
    c.hit('b', 5, 1000, 0)
    c.hit('c', 5, 1000, 0)
    c.hit('d', 5, 1000, 5000)
    expect(c.size()).toBe(1)
  })
})

function fakeKv(fail = false) {
  const store = new Map<string, string>()
  return {
    store,
    async get(key: string) {
      if (fail) throw new Error('kv down')
      return store.get(key) ?? null
    },
    async put(key: string, value: string) {
      if (fail) throw new Error('kv down')
      store.set(key, value)
    }
  }
}

describe('reserveAiQuotaWith：Gemini 額度（KV）', () => {
  const now = new Date('2026-12-14T10:20:00Z')

  it('同一 IP 每小時超過上限就不呼叫 Gemini', async () => {
    const kv = fakeKv()
    for (let i = 0; i < 10; i++) {
      expect(await reserveAiQuotaWith(kv, 'city-places', '1.1.1.1', 1000, now)).toBe(true)
    }
    expect(await reserveAiQuotaWith(kv, 'city-places', '1.1.1.1', 1000, now)).toBe(false)
    // 別的 IP、或下一個小時不受影響
    expect(await reserveAiQuotaWith(kv, 'city-places', '2.2.2.2', 1000, now)).toBe(true)
    expect(await reserveAiQuotaWith(kv, 'city-places', '1.1.1.1', 1000, new Date('2026-12-14T11:00:00Z'))).toBe(true)
  })

  it('全站每天的總上限：不同 IP、不同 API 合計', async () => {
    const kv = fakeKv()
    expect(await reserveAiQuotaWith(kv, 'city-places', 'a', 3, now)).toBe(true)
    expect(await reserveAiQuotaWith(kv, 'destination-profile', 'b', 3, now)).toBe(true)
    expect(await reserveAiQuotaWith(kv, 'place-hours', 'c', 3, now)).toBe(true)
    expect(await reserveAiQuotaWith(kv, 'place-hours', 'd', 3, now)).toBe(false)
    expect(kv.store.get(aiQuotaKeys('x', 'y', now).dayKey)).toBe('3')
  })

  it('沒有 KV 或 KV 出錯時放行，不誤傷使用者', async () => {
    expect(await reserveAiQuotaWith(null, 'city-places', 'a', 1, now)).toBe(true)
    expect(await reserveAiQuotaWith(fakeKv(true), 'city-places', 'a', 1, now)).toBe(true)
  })

  it('計數鍵依 UTC 小時與日期切分', () => {
    expect(aiQuotaKeys('place-hours', '1.1.1.1', now)).toEqual({
      ipKey: 'ratelimit:ai:place-hours:1.1.1.1:2026-12-14T10',
      dayKey: 'ratelimit:ai:all:2026-12-14'
    })
  })
})
