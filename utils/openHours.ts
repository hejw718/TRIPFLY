// 營業時間顯示清理：「依現場公告」是以前查不到資料時塞的占位字眼，
// 對使用者沒有意義，一律當作沒資料（不顯示），絕不再出現。
const PLACEHOLDER_RE = /^(依現場(營業)?公告|現場公告|依官方公告|營業時間未確認|未確認|未知)$/

export function cleanOpenHours(value?: string | null): string {
  const raw = String(value || '').trim()
  if (!raw || PLACEHOLDER_RE.test(raw)) return ''
  // Google Places weekdayDescriptions 單日格式「星期一: 08:00–20:00」只留時間
  const singleDay = raw.match(/^星期[一二三四五六日天]\s*[:：]\s*(.+)$/)
  const text = singleDay ? singleDay[1].trim() : raw
  if (PLACEHOLDER_RE.test(text)) return ''
  return text.replace(/\s*-\s*/g, '–')
}

export function formatOpenHoursLabel(value?: string | null): string {
  const clean = cleanOpenHours(value)
  if (!clean) return ''
  if (clean.startsWith('營業時間')) return clean
  if (/^\d{1,2}:\d{2}/.test(clean) || clean.includes('24 小時') || clean.includes('24小時')) {
    return `營業時間 ${clean}`
  }
  return clean
}

/**
 * Google Places regularOpeningHours.weekdayDescriptions（週一到週日）整理成一行：
 * 每天都一樣就只寫時間（08:00–20:00），不一樣才逐日列出。
 */
export function summarizeWeekdayDescriptions(descriptions?: string[]): string {
  const list = (descriptions || []).map((d) => String(d || '').trim()).filter(Boolean)
  if (list.length === 0) return ''
  const times = list.map((d) => {
    const m = d.match(/^[^:：]+[:：]\s*(.+)$/)
    return (m ? m[1] : d).trim()
  })
  const unique = [...new Set(times)]
  if (unique.length === 1) return cleanOpenHours(unique[0])
  return list
    .map((d) => d.replace(/\s*-\s*/g, '–'))
    .join('；')
}
