import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

// public/sw.js 是純 JS 靜態檔，單元測試直接載入它註冊的 fetch handler，
// 用假的 caches/fetch 驗證導覽 fallback，不啟動瀏覽器。
function loadFetchHandler(network: () => Promise<Response>, cached?: Response) {
  const handlers = new Map<string, (event: unknown) => void>()
  const self = {
    location: { origin: 'https://tripfly.pages.dev' },
    addEventListener: (name: string, handler: (event: unknown) => void) => handlers.set(name, handler),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() }
  }
  const caches = {
    open: vi.fn(async () => ({ addAll: vi.fn(), put: vi.fn() })),
    keys: vi.fn(async () => []),
    delete: vi.fn(async () => true),
    match: vi.fn(async () => cached)
  }
  const code = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8')
  runInNewContext(code, { self, caches, fetch: network, URL, Promise })
  return handlers.get('fetch')!
}

async function navigate(handler: (event: unknown) => void, path: string): Promise<Response> {
  let response: Promise<Response> | undefined
  handler({
    request: new Request(`https://tripfly.pages.dev${path}`),
    respondWith: (res: Promise<Response>) => { response = res }
  })
  return response!
}

describe('service worker 頁面導覽 fallback', () => {
  it('伺服器回 500 時回離線快取頁，不丟錯誤頁', async () => {
    const cached = new Response('cached planner', { status: 200 })
    const handler = loadFetchHandler(async () => new Response('error', { status: 500 }), cached)
    const res = await navigate(handler, '/planner/e5g8wek756')
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('cached planner')
  })

  it('伺服器回 500 且沒有快取時照實回 500', async () => {
    const handler = loadFetchHandler(async () => new Response('error', { status: 500 }))
    const res = await navigate(handler, '/my-trips')
    expect(res.status).toBe(500)
  })

  it('404 不誤用快取（頁面真的不存在要照實顯示）', async () => {
    const cached = new Response('cached', { status: 200 })
    const handler = loadFetchHandler(async () => new Response('not found', { status: 404 }), cached)
    const res = await navigate(handler, '/planner/not-exist')
    expect(res.status).toBe(404)
  })

  it('離線時回快取頁', async () => {
    const cached = new Response('cached my trips', { status: 200 })
    const handler = loadFetchHandler(async () => { throw new Error('offline') }, cached)
    const res = await navigate(handler, '/my-trips')
    expect(await res.text()).toBe('cached my trips')
  })
})

describe('私人頁不走 SSR', () => {
  it('planner 與 my-trips 是前端渲染，公開頁維持 ISR', () => {
    const config = readFileSync(new URL('../../nuxt.config.ts', import.meta.url), 'utf8')
    expect(config).toContain("'/planner/**': { ssr: false }")
    expect(config).toContain("'/my-trips': { ssr: false }")
    expect(config).toContain("'/itinerary/**': { isr: 60 }")
  })
})
