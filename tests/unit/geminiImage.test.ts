import { afterEach, describe, expect, it, vi } from 'vitest'
import { geminiJsonFromImages } from '~/server/utils/geminiImage'

function fakeKv() {
  const store = new Map<string, string>()
  return {
    store,
    get: vi.fn(async (key: string) => store.get(key) ?? null),
    put: vi.fn(async (key: string, value: string) => {
      store.set(key, value)
    }),
  }
}

function makeEvent(env: Record<string, unknown> = {}) {
  return {
    context: { cloudflare: { env: { GEMINI_API_KEY: 'test-key', ...env } } },
    node: { req: { headers: { 'cf-connecting-ip': '1.2.3.4' } } },
  } as any
}

const okJson = (obj: unknown) =>
  new Response(
    JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  )

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('geminiJsonFromImages 備援模型與額度退回', () => {
  it('主模型回 503 過載時，自動切換備援模型成功', async () => {
    const calledUrls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calledUrls.push(url)
        if (calledUrls.length === 1) return new Response('overloaded', { status: 503 })
        return okJson({ flights: [{ flightNo: 'BR198' }], hotels: [] })
      }),
    )

    const kv = fakeKv()
    const res = await geminiJsonFromImages(
      makeEvent({ TRIPS_KV: kv, GEMINI_MODEL: 'gemini-3.5-flash-lite' }),
      [{ mimeType: 'image/jpeg', data: 'abc' }],
      'prompt',
      'parse-booking',
      { retryDelayMs: 0 },
    )

    expect(res).toEqual({ ok: true, raw: { flights: [{ flightNo: 'BR198' }], hotels: [] } })
    expect(calledUrls).toHaveLength(2)
    expect(calledUrls[0]).toContain('/models/gemini-3.5-flash-lite:generateContent')
    expect(calledUrls[1]).toContain('/models/gemini-2.5-flash-lite:generateContent')
    // 成功時保留 IP 額度計數（1 次）
    const ipCount = [...kv.store.entries()].find(([k]) => k.includes(':parse-booking:'))?.[1]
    expect(ipCount).toBe('1')
  })

  it('前兩個模型 503／429 時，切到第三個備援模型成功', async () => {
    const calledUrls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calledUrls.push(url)
        if (calledUrls.length === 1) return new Response('busy', { status: 503 })
        if (calledUrls.length === 2) return new Response('rate limit', { status: 429 })
        return okJson({ flights: [], hotels: [{ name: '新宿飯店' }] })
      }),
    )

    const res = await geminiJsonFromImages(
      makeEvent({ GEMINI_MODEL: 'gemini-3.5-flash-lite' }),
      [{ mimeType: 'image/jpeg', data: 'abc' }],
      'prompt',
      'parse-booking',
      { retryDelayMs: 0 },
    )

    expect(res).toEqual({ ok: true, raw: { flights: [], hotels: [{ name: '新宿飯店' }] } })
    expect(calledUrls.map((u) => u.match(/models\/([^:]+)/)?.[1])).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-2.5-flash-lite',
      'gemini-2.5-flash',
    ])
  })

  it('401/403 權限錯誤不浪費重試其他模型，並退回每 IP 額度', async () => {
    const fetchMock = vi.fn(async () => new Response('unauthorized', { status: 403 }))
    vi.stubGlobal('fetch', fetchMock)

    const kv = fakeKv()
    const res = await geminiJsonFromImages(
      makeEvent({ TRIPS_KV: kv, GEMINI_MODEL: 'gemini-3.5-flash-lite' }),
      [{ mimeType: 'image/jpeg', data: 'abc' }],
      'prompt',
      'parse-booking',
      { retryDelayMs: 0 },
    )

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(res).toEqual({ ok: false, source: 'gemini-error', status: 403 })
    const ipCount = [...kv.store.entries()].find(([k]) => k.includes(':parse-booking:'))?.[1]
    expect(ipCount).toBe('0')
  })

  it('全部模型都 503 時退回每 IP 額度，並回傳 status: 503', async () => {
    const fetchMock = vi.fn(async () => new Response('overloaded', { status: 503 }))
    vi.stubGlobal('fetch', fetchMock)

    const kv = fakeKv()
    const res = await geminiJsonFromImages(
      makeEvent({ TRIPS_KV: kv, GEMINI_MODEL: 'gemini-3.5-flash-lite' }),
      [{ mimeType: 'image/jpeg', data: 'abc' }],
      'prompt',
      'parse-booking',
      { retryDelayMs: 0 },
    )

    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(res).toEqual({ ok: false, source: 'gemini-error', status: 503 })
    const ipCount = [...kv.store.entries()].find(([k]) => k.includes(':parse-booking:'))?.[1]
    expect(ipCount).toBe('0')
  })

  it('主模型回傳壞 JSON 時改試備援模型成功', async () => {
    let calls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        calls++
        if (calls === 1) {
          return new Response(
            JSON.stringify({ candidates: [{ content: { parts: [{ text: '{broken json' }] } }] }),
            { status: 200 },
          )
        }
        return okJson({ flights: [], hotels: [{ name: '京都飯店' }] })
      }),
    )

    const res = await geminiJsonFromImages(
      makeEvent({ GEMINI_MODEL: 'gemini-3.5-flash-lite' }),
      [{ mimeType: 'image/jpeg', data: 'abc' }],
      'prompt',
      'parse-booking',
      { retryDelayMs: 0 },
    )

    expect(calls).toBe(2)
    expect(res).toEqual({ ok: true, raw: { flights: [], hotels: [{ name: '京都飯店' }] } })
  })
})
