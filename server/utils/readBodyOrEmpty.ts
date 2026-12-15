import { readBody, type H3Event } from 'h3'

/**
 * 讀 JSON body；解析失敗或沒有 body 時回空物件。
 * 呼叫端各欄位本來就逐一檢查型別與預設值，這裡只讓型別保留 T，
 * 不會因為 `.catch(() => ({}))` 退化成 `{}`。
 */
export async function readBodyOrEmpty<T extends object>(event: H3Event): Promise<T> {
  const body = await readBody<T>(event).catch(() => null)
  return (body || {}) as T
}
