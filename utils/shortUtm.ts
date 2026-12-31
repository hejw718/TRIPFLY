// 超短來源參數（?r=th、?r=th_busan 等）自動展開為標準 UTM，供 GTM / GA4 原生歸因。
// 讓貼在 Threads / IG / LINE 的網址只多 5-12 字，不必貼上落落長的 utm_source=...。

const SOURCE_MAP: Record<string, { source: string; medium: string }> = {
  th: { source: 'threads', medium: 'social' },
  threads: { source: 'threads', medium: 'social' },
  ig: { source: 'instagram', medium: 'social' },
  instagram: { source: 'instagram', medium: 'social' },
  fb: { source: 'facebook', medium: 'social' },
  facebook: { source: 'facebook', medium: 'social' },
  line: { source: 'line', medium: 'social' },
  ln: { source: 'line', medium: 'social' },
  yt: { source: 'youtube', medium: 'video' },
  youtube: { source: 'youtube', medium: 'video' },
  dc: { source: 'dcard', medium: 'social' },
  dcard: { source: 'dcard', medium: 'social' },
  ptt: { source: 'ptt', medium: 'social' },
  x: { source: 'x', medium: 'social' },
  tw: { source: 'x', medium: 'social' }
}

export interface ExpandedShortUtm {
  utm_source: string
  utm_medium: string
  utm_campaign?: string
}

/** 解析短代碼，例如 "th" -> threads/social，"th_busan" 或 "th-busan" -> threads/social/busan */
export function parseShortUtmCode(raw: string | null | undefined): ExpandedShortUtm | null {
  const cleaned = String(raw || '').trim()
  if (!cleaned || cleaned.length > 64) return null
  const sepIdx = cleaned.search(/[_-]/)
  const prefix = (sepIdx >= 0 ? cleaned.slice(0, sepIdx) : cleaned).toLowerCase()
  const rest = sepIdx >= 0 ? cleaned.slice(sepIdx + 1).trim() : ''
  if (!/^[a-z0-9]+$/.test(prefix)) return null

  const mapped = SOURCE_MAP[prefix] || { source: prefix, medium: 'referral' }
  const campaign = rest
    .replace(/[^\w\u4e00-\u9fff-]/g, '')
    .slice(0, 48)
  return {
    utm_source: mapped.source,
    utm_medium: mapped.medium,
    ...(campaign ? { utm_campaign: campaign } : {})
  }
}

/**
 * 若網址帶有 `?r=...` 且尚未有 `utm_source`，回傳展開後的相對路徑（pathname + search + hash）；
 * 否則回傳 null。
 */
export function expandShortUtmInUrl(href: string): string | null {
  try {
    const url = new URL(href)
    const rawR = url.searchParams.get('r')
    if (!rawR || url.searchParams.has('utm_source')) return null
    const expanded = parseShortUtmCode(rawR)
    if (!expanded) return null

    url.searchParams.delete('r')
    url.searchParams.set('utm_source', expanded.utm_source)
    url.searchParams.set('utm_medium', expanded.utm_medium)
    if (expanded.utm_campaign && !url.searchParams.has('utm_campaign')) {
      url.searchParams.set('utm_campaign', expanded.utm_campaign)
    }
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return null
  }
}
