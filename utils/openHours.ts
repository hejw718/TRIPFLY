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

// 冬季：日本、韓國景點的冬季時段多數落在 11–3 月，取比較短的時間（寧可早到，不要關門後才到）
const WINTER_MONTHS = [11, 12, 1, 2, 3]
const HHMM = String.raw`(\d{1,2}):(\d{2})`
const toMinutes = (h: string, m: string) => Number(h) * 60 + Number(m)
const fmt = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

function monthsOfSegment(seg: string): number[] | null {
  if (/冬季/.test(seg)) return WINTER_MONTHS
  const range = seg.match(/(\d{1,2})\s*[–\-~至]\s*(\d{1,2})\s*月/)
  if (range) {
    const a = Number(range[1])
    const b = Number(range[2])
    const out: number[] = []
    for (let m = a; ; m = (m % 12) + 1) {
      out.push(m)
      if (m === b || out.length > 12) break
    }
    return out
  }
  const single = seg.match(/(?:^|[^\d])(\d{1,2})\s*月/)
  return single ? [Number(single[1])] : null
}

/**
 * 依月份換成當季營業時間：「06:00 - 17:00（冬季 07:00 - 16:00）」在 1 月回傳「07:00 - 16:00」。
 * 認得：冬季 HH:MM - HH:MM、冬季 HH:MM 開、冬季至 HH:MM、M–N月至 HH:MM、M–N月 HH:MM 開、M月 HH:MM - HH:MM。
 * 夏季延長、點燈、末班、最終入場、授與所這類附註不改（照平常時間排不會關門後才到）。
 * 沒有月份、沒有季節寫法、看不懂就原樣回傳。
 */
export function seasonalOpenHours(openHours: string | null | undefined, month?: number | null): string {
  const raw = String(openHours || '')
  if (!raw || month == null) return raw
  const head = raw.split(/[（(]/)[0]
  const base = head.match(new RegExp(`${HHMM}\\s*[-–—~至]\\s*${HHMM}`)) || raw.match(new RegExp(`${HHMM}\\s*[-–—~至]\\s*${HHMM}`))
  if (!base) return raw
  let open = toMinutes(base[1], base[2])
  let close = toMinutes(base[3], base[4])
  let changed = false
  const notes = [...raw.matchAll(/[（(]([^）)]*)[）)]/g)].map((m) => m[1]).join('、')
  for (const seg of notes.split(/[、，,；;]/)) {
    if (/點燈|末班|最終|最後|授與所|L\.?O|夏季/.test(seg)) continue
    const months = monthsOfSegment(seg)
    if (!months || !months.includes(month)) continue
    const full = seg.match(new RegExp(`${HHMM}\\s*[-–—~]\\s*${HHMM}`))
    const opens = seg.match(new RegExp(`${HHMM}\\s*開`))
    const until = seg.match(new RegExp(`至\\s*${HHMM}`))
    if (full) {
      open = toMinutes(full[1], full[2])
      close = toMinutes(full[3], full[4])
      changed = true
    } else {
      if (opens) { open = toMinutes(opens[1], opens[2]); changed = true }
      if (until) { close = toMinutes(until[1], until[2]); changed = true }
    }
  }
  return changed ? `${fmt(open)} - ${fmt(close)}` : raw
}

/**
 * 排的時間跟營業時間衝突嗎（時間軸「營業時間衝突」警告與加景點挑位置共用同一套判定）。
 * 只認得「HH:MM–HH:MM」；24 小時、戶外、跨午夜營業、看不懂的格式都當作不衝突。
 */
export function openHoursClash(
  openHours: string | null | undefined,
  startMin: number,
  endMin: number,
  /** 這天的月份：有季節時段（冬季 16:00 關）就照當季判定 */
  month?: number | null,
): { kind: 'early' | 'late'; openMin: number; closeMin: number } | null {
  const raw = seasonalOpenHours(openHours, month).trim()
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
  // 「週三、週日休」這種只寫一個「休」的，只在營業時間是主時段（數字開頭）時才算：
  // 「境內自由參拜（交流館 … 週二休）」休的是附屬設施，景點本身天天能去
  const re = /^\d/.test(raw.trim())
    ? /((?:週|星期)[一二三四五六日天](?:[、，,／/及和](?:週|星期)?[一二三四五六日天])*)\s*(?:公休|休息|休館|休園|定休|休(?!市))/
    : /((?:週|星期)[一二三四五六日天](?:[、，,／/及和](?:週|星期)?[一二三四五六日天])*)\s*(?:公休|休息|休館|休園|定休)/
  const m = raw.match(re)
  if (!m) return []
  // 「每月第 2 個週二公休」是每月一次，不是每週都休
  if (/(?:第\s*\S{1,2}\s*個|最後一個)\s*$/.test(raw.slice(0, m.index))) return []
  const days = [...m[1].matchAll(/[一二三四五六日天]/g)].map((x) => (x[0] === '天' ? '日' : x[0]))
  return [...new Set(days)]
}

export function isClosedOnWeekday(openHours: string | null | undefined, weekdayChar?: string | null): boolean {
  if (!weekdayChar) return false
  return parseClosedWeekdays(openHours).includes(weekdayChar === '天' ? '日' : weekdayChar)
}
