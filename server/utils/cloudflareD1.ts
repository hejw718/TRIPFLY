import type { H3Event } from 'h3'

export interface D1StatementLike {
  bind: (...values: unknown[]) => D1StatementLike
  all: <T = unknown>() => Promise<{ results?: T[] }>
  run: () => Promise<unknown>
}

export interface D1DatabaseLike {
  prepare: (sql: string) => D1StatementLike
  batch?: (statements: D1StatementLike[]) => Promise<unknown[]>
}

/**
 * 取得 Cloudflare Pages 綁定的 D1（binding 名稱 TRIPS_DB）。
 * 專案沒有 wrangler.toml，binding 在 Pages 後台加；還沒綁時回 null，呼叫端照舊走 KV。
 */
export function getCloudflareD1(event?: H3Event): D1DatabaseLike | null {
  const env = (event?.context as { cloudflare?: { env?: Record<string, unknown> } } | undefined)
    ?.cloudflare?.env
  const db = env?.TRIPS_DB as D1DatabaseLike | undefined
  return db && typeof db.prepare === 'function' ? db : null
}

/** 多句一起送：D1 的 batch 是單一交易，沒有 batch 的實作（測試假 D1）退回逐句執行。 */
export async function runD1Statements(
  db: D1DatabaseLike,
  statements: D1StatementLike[]
): Promise<void> {
  if (!statements.length) return
  if (typeof db.batch === 'function') {
    await db.batch(statements)
    return
  }
  for (const statement of statements) await statement.run()
}
