// 分帳本連結：金鑰放在 #key=（瀏覽器不會送給伺服器，也不會經由 Referer 外洩）
export const SPLIT_KEY_HEADER = 'x-split-key'
export const SPLIT_KEY_STORAGE_PREFIX = 'tripfly_split_key_'

export function splitShareUrl(origin: string, id: string, editKey: string): string {
  return `${origin}/split/${encodeURIComponent(id)}#key=${encodeURIComponent(editKey)}`
}

/** 從網址 hash 取金鑰（#key=xxx） */
export function splitKeyFromHash(hash: string): string {
  const m = hash.match(/[#&]key=([^&]+)/)
  try {
    return m ? decodeURIComponent(m[1]) : ''
  } catch {
    return ''
  }
}
