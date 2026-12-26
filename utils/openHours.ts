// 營業時間顯示清理：「依現場公告」是以前查不到資料時塞的占位字眼，
// 對使用者沒有意義，一律當作沒資料（不顯示），絕不再出現。
const PLACEHOLDER_RE = /^(依現場(營業)?公告|現場公告|依官方公告|營業時間未確認|未確認|未知)$/

const WEEKDAY_EN: Record<string, string> = {
  mo: '一', mon: '一', monday: '一',
  tu: '二', tue: '二', tues: '二', tuesday: '二',
  we: '三', wed: '三', wednesday: '三',
  th: '四', thu: '四', thur: '四', thurs: '四', thursday: '四',
  fr: '五', fri: '五', friday: '五',
  sa: '六', sat: '六', saturday: '六',
  su: '日', sun: '日', sunday: '日',
}
const WEEKDAY_EN_RE = String.raw`(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Tues|Wed|Thu|Thur|Thurs|Fri|Sat|Sun|Mo|Tu|We|Th|Fr|Sa|Su)`
const MONTH_EN: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
  apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
  aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
}
const MONTH_EN_RE = String.raw`(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)`

/**
 * OSM opening_hours／Google 英文營業時間轉中文顯示。
 * 例：Su, Tu–Th 09:30–17:00; Fr–Sa 09:30–20:00; "last admission: 16:30"
 *  → 週日、週二至週四 09:30–17:00；週五至週六 09:30–20:00；最後入場 16:30
 * 只翻譯已知格式，不猜缺漏的星期是否公休；不認得的英文原樣保留，避免把資訊吃掉。
 */
// 營業時段「10:00-18:00」「11:00～14:00、17:00-22:00」拆成一段段的時分。
// 這條規則以前被抄在 autoGenerateTrip、edgeDayRefill、routeMath 三個檔案裡，
// 跨夜那次的修正就漏掉其中一處，所以收成一份。
const RANGE_RE = /(\d{1,2}):(\d{2})\s*[-–—~至]\s*(\d{1,2}):(\d{2})/g

/** 回傳每段的 [開, 關]，單位是當天分鐘數；沒有時段就回空陣列 */
export function openHoursRanges(text?: string | null): Array<[number, number]> {
  return [...String(text || '').matchAll(RANGE_RE)].map((m) => [
    Number(m[1]) * 60 + Number(m[2]),
    Number(m[3]) * 60 + Number(m[4]),
  ])
}

export function normalizeOpenHoursText(value?: string | null): string {
  let text = String(value || '').trim()
  if (!text) return ''
  if (/^24\s*\/\s*7$/.test(text)) return '24 小時營業'

  // OSM 註解引號只包說明文字，顯示時拿掉引號即可
  text = text.replace(/["“]([^"”]+)["”]/g, '$1')
  text = text
    .replace(/\b24\s*\/\s*7\b/g, '24 小時營業')
    .replace(/\bopen\s+24\s+hours?\b/gi, '24 小時營業')
    .replace(/\bcheck[-\s]?in\b/gi, '入住')
    .replace(/\bcheck[-\s]?out\b/gi, '退房')
    .replace(/\blast\s+(?:admission|entry)\s*(?:at|:)?\s*/gi, '最後入場 ')
    .replace(/\b(?:admission|entry)\s+(?:until|closes?\s+at)\s*/gi, '最後入場 ')
    .replace(/\blast\s+order\s*(?:at|:)?\s*/gi, '最後點餐 ')
    .replace(/\bL\.?\s*O\.?\s*(?:at|:)?\s*(?=\d)/gi, '最後點餐 ')
    .replace(/\bpublic\s+holidays?\b/gi, '國定假日')
    .replace(/\bschool\s+holidays?\b/gi, '學校假期')
    .replace(/\bPH\b/g, '國定假日')
    .replace(/\bSH\b/g, '學校假期')
    .replace(/\bweekdays?\b/gi, '平日')
    .replace(/\bweekends?\b/gi, '週末')
    .replace(/\b(?:every\s+day|daily)\b/gi, '每日')
    .replace(/\bsunrise\b/gi, '日出')
    .replace(/\bsunset\b/gi, '日落')
    .replace(/\bdawn\b/gi, '清晨')
    .replace(/\bdusk\b/gi, '黃昏')
    .replace(/\bLuge\b/g, '斜坡滑車')

  // AM/PM 轉 24 小時制（9:00 AM–5:00 PM → 09:00–17:00）
  text = text.replace(
    /\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?\b/gi,
    (_m, h: string, min: string | undefined, ap: string) => {
      let hour = Number(h) % 12
      if (ap.toLowerCase() === 'p') hour += 12
      return `${String(hour).padStart(2, '0')}:${min || '00'}`
    },
  )

  // 月份範圍與單月（Jan–Mar / July）
  text = text.replace(
    new RegExp(String.raw`\b(${MONTH_EN_RE})\s*[-–—~]\s*(${MONTH_EN_RE})\b`, 'gi'),
    (_m, a: string, b: string) => `${MONTH_EN[a.toLowerCase()]}月至${MONTH_EN[b.toLowerCase()]}月`,
  )
  text = text.replace(
    new RegExp(String.raw`\b(${MONTH_EN_RE})\b`, 'gi'),
    (m) => `${MONTH_EN[m.toLowerCase()]}月`,
  )

  // 星期範圍先換（Tu–Th → 週二至週四），再換單日與清單（Su, Tu → 週日、週二）
  text = text.replace(
    new RegExp(String.raw`\b(${WEEKDAY_EN_RE})\s*[-–—~]\s*(${WEEKDAY_EN_RE})\b`, 'gi'),
    (_m, a: string, b: string) => `週${WEEKDAY_EN[a.toLowerCase()]}至週${WEEKDAY_EN[b.toLowerCase()]}`,
  )
  text = text.replace(
    new RegExp(String.raw`\b(${WEEKDAY_EN_RE})\b`, 'gi'),
    (m) => `週${WEEKDAY_EN[m.toLowerCase()]}`,
  )
  text = text
    .replace(/(週[一二三四五六日](?:至週[一二三四五六日])?)\s*,\s*(?=週)/g, '$1、')
    .replace(/(週[一二三四五六日](?:至週[一二三四五六日])?(?:、週[一二三四五六日](?:至週[一二三四五六日])?)*)\s+(?:off|closed)\b/gi, '$1公休')
    .replace(/\b(?:off|closed)\b/gi, '公休')
    .replace(/(國定假日|學校假期|平日|週末|每日)\s+公休/g, '$1公休')
    .replace(/\bopen\b/gi, '營業')

  return text
    .replace(/\s*\|\|\s*/g, '；')
    .replace(/\s*\/\s*/g, '／')
    .replace(/\s*;\s*/g, '；')
    .replace(/(\d{1,2}:\d{2})\s*,\s*(?=\d{1,2}:\d{2})/g, '$1、')
    .replace(/\s*,\s*/g, '，')
    .replace(/(\d{1,2}:\d{2})\s*[-–—~]\s*(\d{1,2}:\d{2})/g, '$1–$2')
    .replace(/\s+/g, ' ')
    .replace(/([\u4e00-\u9fff])\s*:\s*/g, '$1：')
    .replace(/\s+([；，、）)])/g, '$1')
    .replace(/([（(])\s+/g, '$1')
    .trim()
}

export function cleanOpenHours(value?: string | null): string {
  const raw = String(value || '').trim()
  if (!raw || PLACEHOLDER_RE.test(raw)) return ''
  // Google Places weekdayDescriptions 單日格式「星期一: 08:00–20:00」只留時間
  const singleDay = raw.match(/^星期[一二三四五六日天]\s*[:：]\s*(.+)$/)
  const text = singleDay ? singleDay[1].trim() : raw
  if (PLACEHOLDER_RE.test(text)) return ''
  return normalizeOpenHoursText(text)
}

export function formatOpenHoursLabel(value?: string | null): string {
  const clean = cleanOpenHours(value)
  if (!clean) return ''
  if (clean.startsWith('營業時間')) return clean
  if (
    /^\d{1,2}:\d{2}/.test(clean)
    || clean.includes('24 小時')
    || clean.includes('24小時')
    || (/^(?:週[一二三四五六日]|每日|平日|週末|國定假日)/.test(clean) && /\d{1,2}:\d{2}/.test(clean))
  ) {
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
    return cleanOpenHours(m ? m[1] : d)
  })
  const unique = [...new Set(times)]
  if (unique.length === 1) return unique[0]
  return list
    .map((d) => {
      const m = d.match(/^([^:：]+)[:：]\s*(.+)$/)
      if (!m) return cleanOpenHours(d)
      const day = normalizeOpenHoursText(m[1]).replace(/^星期/, '週')
      const time = cleanOpenHours(m[2])
      return time === '公休' ? `${day}公休` : `${day} ${time}`
    })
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
  const raw = /[A-Za-z]/.test(String(openHours || '')) ? normalizeOpenHoursText(openHours) : String(openHours || '')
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
): { kind: 'early' | 'late'; openMin: number; closeMin: number; prevCloseMin?: number } | null {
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
    // 跨午夜的時段（居酒屋 17:00–02:00）展開成 17:00–26:00 再判。
    // 直接丟掉的話，「11:00–14:00、17:00–02:00」的店只剩午餐那段，
    // 晚上 18:00 去會被說「超過營業時間：14:00 打烊」——店其實正開著。
    // 收起來（closeMin === openMin）的畸形時段仍然濾掉。
    .map((r) => (r.closeMin < r.openMin ? { ...r, closeMin: r.closeMin + 1440 } : r))
    .filter((r) => r.closeMin > r.openMin)
    .sort((a, b) => a.openMin - b.openMin)
  if (!ranges.length) return null
  for (const r of ranges) {
    if (startMin >= r.openMin && endMin <= r.closeMin) return null
    // 站的分鐘數還落在凌晨（沒有跨過 1440）時，對照前一天那段跨午夜營業
    if (r.closeMin > 1440 && startMin + 1440 >= r.openMin && endMin + 1440 <= r.closeMin) return null
  }
  const next = ranges.find((r) => startMin < r.openMin)
  if (next) {
    // 分段營業的店剛好卡在中間（午餐 11:30-14:00 的店 14:15 到）：
    // 只說「17:00 才營業」會讓人以為是晚餐店，要連「午餐時段剛結束」一起講。
    const prev = [...ranges].reverse().find((r) => r.closeMin <= startMin && r.closeMin <= 1440)
    return prev
      ? { kind: 'early', openMin: next.openMin, closeMin: next.closeMin, prevCloseMin: prev.closeMin }
      : { kind: 'early', openMin: next.openMin, closeMin: next.closeMin }
  }
  const last = ranges[ranges.length - 1]
  return { kind: 'late', openMin: last.openMin, closeMin: last.closeMin }
}

/**
 * 從 openHours 解析每週公休星期（回傳「一」..「日」陣列）。
 * 支援「週四公休」「週四、週日公休」「星期四、星期日公休」。
 * 「可能公休」「公休出發前確認」等不確定寫法不判定。
 */
export function parseClosedWeekdays(openHours?: string | null): string[] {
  const raw = /[A-Za-z]/.test(String(openHours || '')) ? normalizeOpenHoursText(openHours) : String(openHours || '')
  if (/可能公休|公休[^，。；)]*確認|確認[^，。；)]*公休/.test(raw)) return []
  // 「週三、週日休」這種只寫一個「休」的，只在營業時間是主時段（數字開頭）時才算：
  // 「境內自由參拜（交流館 … 週二休）」休的是附屬設施，景點本身天天能去
  const re = /^\d/.test(raw.trim())
    ? /((?:週|星期)[一二三四五六日天](?:(?:[、，,／/及和]|至)(?:週|星期)?[一二三四五六日天])*)\s*(?:公休|休息|休館|休園|定休|休(?!市))/
    : /((?:週|星期)[一二三四五六日天](?:(?:[、，,／/及和]|至)(?:週|星期)?[一二三四五六日天])*)\s*(?:公休|休息|休館|休園|定休)/
  const m = raw.match(re)
  if (!m) return []
  // 「每月第 2 個週二公休」是每月一次，不是每週都休
  if (/(?:第\s*\S{1,2}\s*個|最後一個)\s*$/.test(raw.slice(0, m.index))) return []
  const order = ['一', '二', '三', '四', '五', '六', '日']
  const days: string[] = []
  for (const part of m[1].split(/[、，,／/及和]/)) {
    const chars = [...part.matchAll(/[一二三四五六日天]/g)].map((x) => (x[0] === '天' ? '日' : x[0]))
    if (part.includes('至') && chars.length >= 2) {
      let i = order.indexOf(chars[0])
      const end = order.indexOf(chars[chars.length - 1])
      for (let guard = 0; guard < 7; guard++) {
        days.push(order[i])
        if (i === end) break
        i = (i + 1) % 7
      }
    } else {
      days.push(...chars)
    }
  }
  return [...new Set(days)]
}

export function isClosedOnWeekday(openHours: string | null | undefined, weekdayChar?: string | null): boolean {
  if (!weekdayChar) return false
  return parseClosedWeekdays(openHours).includes(weekdayChar === '天' ? '日' : weekdayChar)
}
