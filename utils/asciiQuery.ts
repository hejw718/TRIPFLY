/**
 * 將含中文／空白的搜尋關鍵字編碼成純 ASCII（Base64URL）網址參數，
 * 避免 iOS Safari 分享或複製網址貼到 Threads／LINE 時，中文字造成連結截斷或解析失敗。
 * 純英數單字維持原本 ?q= 可讀寫法；讀取時同時相容舊的 ?q= 與新版 ?sq=。
 */

const SAFE_ASCII_RE = /^[A-Za-z0-9._-]+$/

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64')
  }
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!)
  return btoa(bin)
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'))
  }
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export function encodeBase64UrlUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text)
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeBase64UrlUtf8(token: string): string {
  const normalized = token.replace(/-/g, '+').replace(/_/g, '/')
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4))
  try {
    const bytes = base64ToBytes(normalized + pad)
    return new TextDecoder().decode(bytes)
  } catch {
    return ''
  }
}

/** 產出給 router.replace 用的搜尋參數：純英數用 q，含中文或空白用純 ASCII 的 sq */
export function buildAsciiSearchQuery(raw: string): { q?: string; sq?: string } {
  const clean = raw.trim()
  if (!clean) return {}
  if (SAFE_ASCII_RE.test(clean)) return { q: clean }
  return { sq: encodeBase64UrlUtf8(clean) }
}

/** 從 route.query 還原搜尋字串（優先讀 sq，相容舊連結 q） */
export function readSearchQuery(query: Record<string, unknown>): string {
  const rawSq = Array.isArray(query.sq) ? query.sq[0] : query.sq
  if (typeof rawSq === 'string' && rawSq.trim()) {
    const decoded = decodeBase64UrlUtf8(rawSq.trim())
    if (decoded) return decoded
  }
  const rawQ = Array.isArray(query.q) ? query.q[0] : query.q
  return typeof rawQ === 'string' ? rawQ : ''
}

const COUNTRY_TO_CODE: Record<string, string> = {
  日本: 'jp',
  韓國: 'kr',
  台灣: 'tw',
  紐西蘭: 'nz'
}
const CODE_TO_COUNTRY: Record<string, string> = {
  jp: '日本',
  kr: '韓國',
  tw: '台灣',
  nz: '紐西蘭'
}

/** 將國家名稱轉為網址安全的純 ASCII 代碼（未知國家則轉 Base64URL） */
export function encodeCountryQuery(country: string): string | undefined {
  const clean = country.trim()
  if (!clean || clean === 'all') return undefined
  if (COUNTRY_TO_CODE[clean]) return COUNTRY_TO_CODE[clean]
  if (SAFE_ASCII_RE.test(clean)) return clean
  return `b64_${encodeBase64UrlUtf8(clean)}`
}

/** 從網址參數還原國家名稱（相容舊版中文 ?country=日本 與新版 ?country=jp） */
export function decodeCountryQuery(raw: unknown): string {
  const val = Array.isArray(raw) ? raw[0] : raw
  if (typeof val !== 'string' || !val.trim()) return 'all'
  const clean = val.trim()
  if (CODE_TO_COUNTRY[clean]) return CODE_TO_COUNTRY[clean]
  if (clean.startsWith('b64_')) {
    return decodeBase64UrlUtf8(clean.slice(4)) || 'all'
  }
  return clean
}
