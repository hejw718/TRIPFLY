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

// 韓國大型超市／百貨是「每月固定日期」公休（各分店規則不同，如釜山樂天超市
// 每月第二、四週一），不是每週公休。AI 查營業時間曾把每月公休誤判成
// 「週四公休」跳警告（2026-12-14 使用者釜山樂天超市光復店 12/17 週四實際有開）。
// 這類站點不套每週公休判定，只提示每月有公休日、出發前確認分店公告。
export const KOREAN_MONTHLY_CLOSED_RE =
  /樂天超市|lotte\s*mart|롯데마트|emart|易買得|이마트|homeplus|홈플러스|樂天百貨|lotte\s*department|롯데백화점|新世界百貨|shinsegae|신세계백화점|現代百貨|hyundai\s*department|the\s*hyundai|현대백화점/i

export const MONTHLY_CLOSED_NOTE = '每月有公休日，出發前確認分店公告'

export function isKoreanMonthlyClosedStore(name?: string | null): boolean {
  return KOREAN_MONTHLY_CLOSED_RE.test(String(name || ''))
}

/**
 * 排的時間跟營業時間衝突嗎（時間軸「營業時間衝突」警告與加景點挑位置共用同一套判定）。
 * 只認得「HH:MM–HH:MM」；24 小時、戶外、跨午夜營業、看不懂的格式都當作不衝突。
 */
export function openHoursClash(
  openHours: string | null | undefined,
  startMin: number,
  endMin: number,
): { kind: 'early' | 'late'; openMin: number; closeMin: number } | null {
  const raw = (openHours || '').trim()
  if (!raw) return null
  if (/24\s*小時|全天|全日|outdoor/i.test(raw)) return null
  // 分段營業（午餐 11:00–15:00／晚餐 17:00–22:00）要逐段判定：
  // 只看第一段會把晚餐時段誤判打烊（人形町今半 18:25 被跳衝突警告）
  const ranges = [...raw.matchAll(/(\d{1,2}):(\d{2})\s*[-–—~至]\s*(\d{1,2}):(\d{2})/g)]
    .map((m) => ({
      openMin: Number(m[1]) * 60 + Number(m[2]),
      closeMin: Number(m[3]) * 60 + Number(m[4]),
    }))
    .filter((r) => r.closeMin > r.openMin)
    .sort((a, b) => a.openMin - b.openMin)
  if (!ranges.length) return null
  for (const r of ranges) {
    if (startMin >= r.openMin && endMin <= r.closeMin) return null
  }
  const next = ranges.find((r) => startMin < r.openMin)
  if (next) return { kind: 'early', openMin: next.openMin, closeMin: next.closeMin }
  const last = ranges[ranges.length - 1]
  return { kind: 'late', openMin: last.openMin, closeMin: last.closeMin }
}

/**
 * 從 openHours 解析每週公休星期（回傳「一」..「日」陣列）。
 * 支援「週四公休」「週四、週日公休」「星期四、星期日公休」。
 * 「可能公休」「公休出發前確認」等不確定寫法不判定。
 */
export function parseClosedWeekdays(openHours?: string | null): string[] {
  const raw = String(openHours || '')
  if (/可能公休|公休[^，。；)]*確認|確認[^，。；)]*公休/.test(raw)) return []
  const m = raw.match(/((?:週|星期)[一二三四五六日天](?:[、，,／/及和](?:週|星期)?[一二三四五六日天])*)\s*(?:公休|休息|休館|休園|定休)/)
  if (!m) return []
  const days = [...m[1].matchAll(/[一二三四五六日天]/g)].map((x) => (x[0] === '天' ? '日' : x[0]))
  return [...new Set(days)]
}

export function isClosedOnWeekday(openHours: string | null | undefined, weekdayChar?: string | null): boolean {
  if (!weekdayChar) return false
  return parseClosedWeekdays(openHours).includes(weekdayChar === '天' ? '日' : weekdayChar)
}
