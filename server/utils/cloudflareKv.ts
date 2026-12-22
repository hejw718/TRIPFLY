import type { H3Event } from 'h3'

export interface CloudflareKVNamespaceLike {
  get: (key: string, type?: 'text' | 'json') => Promise<unknown>
  put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>
  delete?: (key: string) => Promise<void>
}

/**
 * 取得 Cloudflare Pages 綁定的 TRIPS_KV（與雲端共編行程同一個 KV namespace）。
 * 本機開發 / Node 部署沒有這個 binding，回傳 null，呼叫端改用 Nitro storage。
 */
export function getCloudflareKv(event?: H3Event): CloudflareKVNamespaceLike | null {
  const env = (event?.context as { cloudflare?: { env?: Record<string, unknown> } } | undefined)
    ?.cloudflare?.env
  const kv = env?.TRIPS_KV as CloudflareKVNamespaceLike | undefined
  if (kv && typeof kv.get === 'function' && typeof kv.put === 'function') {
    return kv
  }
  return null
}

/** 是否跑在 Cloudflare runtime（有 context 但可能沒綁 KV）。 */
export function isCloudflareRuntime(event?: H3Event): boolean {
  return Boolean(
    (event?.context as { cloudflare?: unknown } | undefined)?.cloudflare
  )
}
