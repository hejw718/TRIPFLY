// 自訂目的地解析：把「+ 其他國家」自由文字對應到時區、機場與國家，
// 取代過去一律沿用釜山（UTC+9 / PUS / 韓國）預設值的問題。
// 解析不到時回傳 null，呼叫端必須顯示「待確認」，絕不能退回釜山。
import { shallowReactive } from 'vue'
import type { CityId, DestinationLookup } from '~/types/travel'
import { withCombos, type BaseCityId } from '~/data/cityCombos'
import { CITY_PASSES, CUSTOM_DESTINATION_PASSES } from '~/data/cityPasses'
import type { ItineraryPassItem } from '~/types/travel'

export interface DestinationProfile {
  /** 內建城市 id；自訂目的地為 'custom' */
  cityId: CityId | 'custom'
  /** 顯示名稱（中文） */
  label: string
  country: string
  /** IANA 時區，例如 Pacific/Auckland */
  iana: string
  /** 主要國際機場 IATA 代碼 */
  airportCode: string
  airportName: string
  /** 機場座標（查證過才填；抵達日算機場到住宿交通用，不確定留空） */
  airportLat?: number
  airportLng?: number
  /**
   * 機場到市中心常見交通的門到門分鐘數（含步行、等車）。機場站座標沒查證、
   * 不放機場站時，抵達日緩衝用這個數字，不要一律當 30 分。
   */
  airportToCityMinutes?: number
  /** 機場進城的常見交通（顯示在移動段），例如「名鐵 μ-SKY 特急」 */
  airportToCityLabel?: string
  /** 比對用別名（小寫、去空白後比對） */
  aliases: string[]
  /** 內建名單沒有、由 AI 查得（畫面提示使用者確認） */
  aiLookup?: boolean
  /** AI 查得的幣別（內建國家用 COUNTRY_CURRENCIES） */
  currency?: { code: string; label: string; rateToTwd: number }
}

// 六大內建城市的時區／機場（與 data/places.ts、data/sampleFlights.ts 一致）
const BASE_DESTINATION_PROFILES: Record<BaseCityId, DestinationProfile> = {
  busan: {
    cityId: 'busan',
    label: '釜山',
    country: '韓國',
    iana: 'Asia/Seoul',
    airportCode: 'PUS',
    airportName: '釜山金海',
    aliases: ['busan', '釜山', 'pus', '金海']
  },
  seoul: {
    cityId: 'seoul',
    label: '首爾',
    country: '韓國',
    iana: 'Asia/Seoul',
    airportCode: 'ICN',
    airportName: '首爾仁川',
    aliases: ['seoul', '首爾', 'icn', '仁川']
  },
  kansai: {
    cityId: 'kansai',
    label: '京阪神',
    country: '日本',
    iana: 'Asia/Tokyo',
    airportCode: 'KIX',
    airportName: '大阪關西',
    aliases: ['kansai', '京阪神', 'osaka', '大阪', 'kyoto', '京都', 'kix', '關西']
  },
  tokyo: {
    cityId: 'tokyo',
    label: '東京',
    country: '日本',
    iana: 'Asia/Tokyo',
    airportCode: 'NRT',
    airportName: '東京成田',
    aliases: ['tokyo', '東京', 'nrt', '成田']
  },
  okinawa: {
    cityId: 'okinawa',
    label: '沖繩',
    country: '日本',
    iana: 'Asia/Tokyo',
    airportCode: 'OKA',
    airportName: '沖繩那霸',
    aliases: ['okinawa', '沖繩', 'oka', '那霸']
  },
  shikoku: {
    cityId: 'shikoku',
    label: '四國',
    country: '日本',
    iana: 'Asia/Tokyo',
    airportCode: 'TAK',
    airportName: '四國高松',
    aliases: ['shikoku', '四國', 'takamatsu', '高松', 'tak', '松山', 'matsuyama']
  },
  jeju: {
    cityId: 'jeju',
    label: '濟州島',
    country: '韓國',
    iana: 'Asia/Seoul',
    airportCode: 'CJU',
    airportName: '濟州國際機場',
    aliases: ['jeju', '濟州', '濟州島', 'cju']
  },
  hokkaido: {
    cityId: 'hokkaido',
    label: '北海道',
    country: '日本',
    iana: 'Asia/Tokyo',
    airportCode: 'CTS',
    airportName: '新千歲機場',
    airportLat: 42.7867,
    airportLng: 141.6811,
    airportToCityMinutes: 50,
    airportToCityLabel: 'JR 快速 Airport',
    aliases: ['hokkaido', '北海道', '札幌', 'sapporo', '函館', 'hakodate', '小樽', 'otaru', '旭川', 'asahikawa', '富良野', 'furano', '美瑛', 'biei', '登別', '洞爺湖', 'cts']
  }
}
// 多城市組合：時區、機場跟第一個城市（從第一城進）；名稱「A＋B」
export const BUILTIN_DESTINATION_PROFILES: Record<CityId, DestinationProfile> = withCombos(
  BASE_DESTINATION_PROFILES,
  (a, b, aId, bId) => ({
    ...a,
    cityId: `${aId}-${bId}` as CityId,
    label: `${a.label}＋${b.label}`,
    aliases: [`${aId}-${bId}`, `${a.label}＋${b.label}`, `${a.label}${b.label}`]
  })
)

// 常見自訂目的地（時區與機場代碼為公開事實；未列出的地名回傳 null，
// 由呼叫端顯示「待確認」，不得退回釜山預設）
export const CUSTOM_DESTINATION_PROFILES: DestinationProfile[] = [
  {
    // 福岡單城：機場座標查證過，回程日才有機場交通站（北九州複合目的地不套用）
    cityId: 'custom',
    label: '日本福岡',
    country: '日本',
    iana: 'Asia/Tokyo',
    airportCode: 'FUK',
    airportName: '福岡機場',
    airportToCityMinutes: 15,
    airportToCityLabel: '福岡地鐵機場線',
    airportLat: 33.5859,
    airportLng: 130.4507,
    aliases: ['福岡', 'fukuoka', '博多', 'hakata', 'fuk']
  },
  {
    cityId: 'custom',
    label: '日本北九州',
    country: '日本',
    iana: 'Asia/Tokyo',
    airportCode: 'FUK',
    airportName: '福岡機場',
    aliases: ['北九州', '九州', 'kyushu', '熊本', 'kumamoto', '長崎', 'nagasaki', '佐世保', 'sasebo', '小倉', 'kokura', '門司港', 'kmj']
  },
  {
    cityId: 'custom',
    label: '日本',
    country: '日本',
    iana: 'Asia/Tokyo',
    airportCode: '',
    airportName: '',
    aliases: ['日本', 'japan']
  },
  {
    cityId: 'custom',
    label: '韓國',
    country: '韓國',
    iana: 'Asia/Seoul',
    airportCode: '',
    airportName: '',
    aliases: ['韓國', 'korea']
  },
  {
    cityId: 'custom', label: '濟州島', country: '韓國', iana: 'Asia/Seoul',
    airportCode: 'CJU', airportName: '濟州國際機場',
    aliases: ['濟州島', '濟州', 'jeju', 'cju']
  },
  {
    cityId: 'custom', label: '大邱', country: '韓國', iana: 'Asia/Seoul',
    airportCode: 'TAE', airportName: '大邱國際機場',
    airportToCityMinutes: 25,
    airportToCityLabel: '市區公車',
    airportLat: 35.8941,
    airportLng: 128.6589,
    aliases: ['大邱', 'daegu', 'tae']
  },
  {
    cityId: 'custom', label: '名古屋', country: '日本', iana: 'Asia/Tokyo',
    airportCode: 'NGO', airportName: '中部國際機場',
    airportToCityMinutes: 50,
    airportToCityLabel: '名鐵 μ-SKY 特急',
    airportLat: 34.8584,
    airportLng: 136.8125,
    aliases: ['名古屋', 'nagoya', 'ngo']
  },
  {
    // 岡山桃太郎機場（OKJ）2026-12-27 查證機場官網：岡山站西口利木津巴士
    // 約 30 分、成人 ¥1,000，國際線到著有臨時便。倉敷打進來也走 OKJ，
    // 廣島維持自己的 HIJ profile（下一筆），不要被岡山 alias 搶走。
    cityId: 'custom', label: '岡山', country: '日本', iana: 'Asia/Tokyo',
    airportCode: 'OKJ', airportName: '岡山桃太郎機場',
    airportToCityMinutes: 30,
    airportToCityLabel: '機場利木津巴士',
    airportLat: 34.757,
    airportLng: 133.855,
    aliases: ['岡山', 'okayama', 'okj', '倉敷', 'kurashiki', '尾道', 'onomichi', '福山', 'fukuyama']
  },
  {
    cityId: 'custom', label: '廣島', country: '日本', iana: 'Asia/Tokyo',
    airportCode: 'HIJ', airportName: '廣島機場',
    airportToCityMinutes: 60,
    airportToCityLabel: '機場利木津巴士',
    airportLat: 34.4361,
    airportLng: 132.9194,
    aliases: ['廣島', 'hiroshima', 'hij']
  },
  {
    cityId: 'custom', label: '仙台', country: '日本', iana: 'Asia/Tokyo',
    airportCode: 'SDJ', airportName: '仙台機場',
    airportToCityMinutes: 40,
    airportToCityLabel: '仙台機場線',
    airportLat: 38.1397,
    airportLng: 140.917,
    aliases: ['仙台', 'sendai', 'sdj']
  },
  {
    cityId: 'custom',
    label: '紐西蘭',
    country: '紐西蘭',
    iana: 'Pacific/Auckland',
    airportCode: 'AKL',
    airportName: '奧克蘭機場',
    aliases: [
      'newzealand', 'new zealand', '紐西蘭', '纽西兰', 'nz',
      'auckland', '奧克蘭', '奥克兰',
      'rotorua', '羅托魯瓦', '罗托鲁瓦',
      'wellington', '威靈頓',
      'christchurch', '基督城',
      'queenstown', '皇后鎮',
      'hobbiton', '哈比村', 'matamata', '瑪塔瑪塔',
      'waitomo', '懷托摩',
      'hamilton', '漢密爾頓'
    ]
  },
  // 只寫國家名：機場留空，不要硬帶首都／某城市的機場
  {
    cityId: 'custom', label: '泰國', country: '泰國', iana: 'Asia/Bangkok',
    airportCode: '', airportName: '', aliases: ['泰國', 'thailand']
  },
  {
    cityId: 'custom', label: '越南', country: '越南', iana: 'Asia/Ho_Chi_Minh',
    airportCode: '', airportName: '', aliases: ['越南', 'vietnam']
  },
  {
    cityId: 'custom', label: '法國', country: '法國', iana: 'Europe/Paris',
    airportCode: '', airportName: '', aliases: ['法國', 'france']
  },
  {
    cityId: 'custom',
    label: '泰國曼谷',
    country: '泰國',
    iana: 'Asia/Bangkok',
    airportCode: 'BKK',
    airportToCityMinutes: 50,
    airportToCityLabel: '機場快線 ARL',
    airportLat: 13.69,
    airportLng: 100.7501,
    airportName: '曼谷素萬那普',
    aliases: ['bangkok', '曼谷', 'bkk']
  },
  // 越南各城市機場代碼查證於 2026-12-14（IATA 公開資料）
  {
    cityId: 'custom',
    label: '越南峴港',
    country: '越南',
    iana: 'Asia/Ho_Chi_Minh',
    airportCode: 'DAD',
    airportName: '峴港國際機場',
    airportLat: 16.0439,
    airportLng: 108.199,
    aliases: ['danang', '峴港', 'dad']
  },
  {
    cityId: 'custom',
    label: '越南富國島',
    country: '越南',
    iana: 'Asia/Ho_Chi_Minh',
    airportCode: 'PQC',
    airportName: '富國國際機場',
    airportLat: 10.1717,
    airportLng: 103.9911,
    aliases: ['phuquoc', '富國島', 'pqc']
  },
  {
    cityId: 'custom',
    label: '越南胡志明市',
    country: '越南',
    iana: 'Asia/Ho_Chi_Minh',
    airportCode: 'SGN',
    airportName: '胡志明市新山一國際機場',
    airportLat: 10.8189,
    airportLng: 106.6519,
    aliases: ['hochiminh', '胡志明', '西貢', 'saigon', 'sgn']
  },
  {
    cityId: 'custom',
    label: '越南河內',
    country: '越南',
    iana: 'Asia/Ho_Chi_Minh',
    airportCode: 'HAN',
    airportName: '河內內排國際機場',
    airportLat: 21.2211,
    airportLng: 105.8072,
    aliases: ['hanoi', '河內', 'han']
  },
  {
    cityId: 'custom',
    label: '法國巴黎',
    country: '法國',
    iana: 'Europe/Paris',
    airportCode: 'CDG',
    airportToCityMinutes: 60,
    airportToCityLabel: 'RER B 線',
    airportLat: 49.0097,
    airportLng: 2.5479,
    airportName: '巴黎戴高樂',
    aliases: ['paris', '巴黎', 'cdg']
  },
  {
    cityId: 'custom',
    label: '冰島',
    country: '冰島',
    iana: 'Atlantic/Reykjavik',
    airportCode: 'KEF',
    airportToCityMinutes: 60,
    airportToCityLabel: 'Flybus 機場巴士',
    airportLat: 63.985,
    airportLng: -22.6056,
    airportName: '凱夫拉維克',
    aliases: ['iceland', '冰島', 'reykjavik', '雷克雅維克', 'kef']
  },
  {
    cityId: 'custom',
    label: '台灣',
    country: '台灣',
    iana: 'Asia/Taipei',
    airportCode: 'TPE',
    airportName: '台北桃園',
    aliases: ['taiwan', '台灣', '台北', 'taipei', 'tpe', '台南', 'tainan', '高雄', 'kaohsiung']
  }
]

function normalizeDestinationName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s・·\-_]+/g, '')
}

/** 依自由文字解析目的地；解析不到回傳 null（呼叫端顯示「待確認」）。 */
export function resolveDestinationProfile(
  raw?: string | null
): DestinationProfile | null {
  if (!raw || !raw.trim()) return null
  const name = normalizeDestinationName(raw)
  const all = [
    ...Object.values(BUILTIN_DESTINATION_PROFILES),
    ...CUSTOM_DESTINATION_PROFILES
  ]
  for (const profile of all) {
    if (normalizeDestinationName(profile.label) === name) return profile
    if (profile.aliases.some((a) => normalizeDestinationName(a) === name)) {
      return profile
    }
  }
  // 城市名出現在輸入中（例如「紐西蘭北島」「越南富國島」）：
  // 取最長的別名比對，避免「越南富國島」先被「越南」或峴港的別名搶走、機場串錯城市
  let best: DestinationProfile | null = null
  let bestLen = 0
  for (const profile of all) {
    for (const alias of profile.aliases) {
      const a = normalizeDestinationName(alias)
      if (a.length >= 2 && name.includes(a) && a.length > bestLen) {
        best = profile
        bestLen = a.length
      }
    }
  }
  return best || lookedUpProfiles.get(name) || null
}

/**
 * 公開 slug 用的目的地段：內建城市用 cityId，自訂目的地用它自己的英文名
 * （福岡 fukuoka、名古屋 nagoya），絕不拿預設 cityId（busan）充數——
 * 福岡攻略曾因此變成 community-busan-5d-…。
 * 自訂目的地解析不到時：英文名直接 slug 化，中文名用 'custom'，也不退回釜山。
 * 沒填自訂目的地但標題看得出是自訂城市（匯入／複製丟了 customDestination）時用標題推。
 */
export function resolveDestinationSlug(
  cityId: CityId,
  customDestination?: string | null,
  title?: string | null
): string {
  const profileSlug = (profile: DestinationProfile): string => {
    if (profile.cityId !== 'custom') return profile.cityId
    // 別名裡第一個夠長的英文名就是城市英文名（機場代碼只有 3 碼，排除）
    const english = profile.aliases
      .map((a) => normalizeDestinationName(a))
      .find((a) => /^[a-z]{4,}$/.test(a))
    return english || 'custom'
  }
  const custom = (customDestination || '').trim()
  if (custom) {
    const profile = resolveDestinationProfile(custom)
    if (profile) return profileSlug(profile)
    const ascii = normalizeDestinationName(custom)
    return /^[a-z][a-z0-9]*$/.test(ascii) ? ascii : 'custom'
  }
  const fromTitle = title ? resolveDestinationProfile(title) : null
  if (fromTitle && fromTitle.cityId === 'custom') return profileSlug(fromTitle)
  return cityId
}

// ── 名單查不到時 AI 查得的目的地（見 server/api/destination-profile.post.ts）──
// 以目的地文字為鍵登記在記憶體；用 shallowReactive，登記後畫面上的時差、機場、幣別會自動更新。
const lookedUpProfiles = shallowReactive(new Map<string, DestinationProfile>())

function isValidIana(iana: string): boolean {
  if (!/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+$/.test(iana) && iana !== 'UTC') return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: iana })
    return true
  } catch {
    return false
  }
}

const cleanText = (v: unknown, max: number) =>
  String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max)

/**
 * 驗證並整理 AI 回傳（或行程裡存的）目的地資料，伺服器與前端共用。
 * 時區必須是有效 IANA、國家與名稱不可空；機場代碼不是 3 個英文字母就當查不到；
 * 幣別代碼或匯率不合理就不帶幣別。整筆不合格回傳 null。
 */
export function sanitizeDestinationLookup(raw: unknown, query: string): DestinationLookup | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const q = cleanText(query, 40)
  const label = cleanText(r.label, 30)
  const country = cleanText(r.country, 20)
  const iana = cleanText(r.iana, 50)
  if (!q || !label || !country || !isValidIana(iana)) return null
  const airportCode = cleanText(r.airportCode, 10).toUpperCase()
  const hasAirport = /^[A-Z]{3}$/.test(airportCode)
  const result: DestinationLookup = {
    query: q,
    label,
    country,
    iana,
    airportCode: hasAirport ? airportCode : '',
    airportName: hasAirport ? cleanText(r.airportName, 40) : ''
  }
  const currencyCode = cleanText(r.currencyCode, 10).toUpperCase()
  const rate = Number(r.rateToTwd)
  if (/^[A-Z]{3}$/.test(currencyCode) && Number.isFinite(rate) && rate > 0 && rate < 1000) {
    result.currencyCode = currencyCode
    result.currencyLabel = cleanText(r.currencyLabel, 10) || currencyCode
    result.rateToTwd = rate
  }
  return result
}

/** 名單（不含 AI 查得的）能不能解析這個目的地；查不到才需要問 AI */
export function isKnownDestination(raw?: string | null): boolean {
  if (!raw || !raw.trim()) return true
  const profile = resolveDestinationProfile(raw)
  return Boolean(profile && !profile.aiLookup)
}

/** 把行程裡存的 AI 查詢結果登記起來；目的地文字和當時查的不同就不套用，回傳是否有登記 */
export function registerDestinationLookup(
  lookup: DestinationLookup | null | undefined,
  currentDestination?: string | null
): boolean {
  const clean = lookup ? sanitizeDestinationLookup(lookup, lookup.query) : null
  if (!clean) return false
  const key = normalizeDestinationName(clean.query)
  if (currentDestination != null && normalizeDestinationName(currentDestination) !== key) return false
  if (lookedUpProfiles.get(key)?.iana === clean.iana && lookedUpProfiles.get(key)?.label === clean.label) return true
  lookedUpProfiles.set(key, {
    cityId: 'custom',
    label: clean.label,
    country: clean.country,
    iana: clean.iana,
    airportCode: clean.airportCode,
    airportName: clean.airportName,
    aliases: [clean.query],
    aiLookup: true,
    currency: clean.currencyCode
      ? { code: clean.currencyCode, label: clean.currencyLabel || clean.currencyCode, rateToTwd: clean.rateToTwd! }
      : undefined
  })
  return true
}

/** 測試用：清空登記 */
export function clearDestinationLookups(): void {
  lookedUpProfiles.clear()
}

/** 以 Intl 計算某 IANA 時區在指定日期的 UTC 偏移小時數（含日光節約）。 */
export function getIanaOffsetHours(iana: string, date: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: iana,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(date)
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0)
    const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
    return Math.round((asUtc - date.getTime()) / 3600000)
  } catch {
    return 9
  }
}

export interface DestinationTimezoneInfo {
  iana: string | null
  offsetHours: number | null
  /** 例如「紐西蘭當地時間 (UTC+13)」；解析不到時為待確認文案 */
  label: string
  /** true = 自訂目的地已解析；false = 內建城市；null = 解析不到 */
  resolved: boolean | null
  profile: DestinationProfile | null
}

/**
 * 取得行程目的地的時區資訊。
 * - 有自訂目的地且解析得到 → 用該地 IANA 時區（依出发日期算日光節約）。
 * - 有自訂目的地但解析不到 → 回傳 null 時區，label 為「待確認」，絕不退回釜山 UTC+9。
 * - 無自訂目的地 → 內建城市時區。
 */
export function getDestinationTimezoneInfo(
  cityId: CityId,
  customDestination?: string | null,
  date: Date = new Date()
): DestinationTimezoneInfo {
  const custom = (customDestination || '').trim()
  if (custom) {
    const profile = resolveDestinationProfile(custom)
    if (profile) {
      const offset = getIanaOffsetHours(profile.iana, date)
      return {
        iana: profile.iana,
        offsetHours: offset,
        label: `${profile.label}當地時間 (UTC${offset >= 0 ? '+' : ''}${offset})`,
        resolved: true,
        profile
      }
    }
    return {
      iana: null,
      offsetHours: null,
      label: '目的地時區待確認（請確認目的地名稱）',
      resolved: null,
      profile: null
    }
  }
  const builtin = BUILTIN_DESTINATION_PROFILES[cityId]
  const offset = getIanaOffsetHours(builtin.iana, date)
  return {
    iana: builtin.iana,
    offsetHours: offset,
    label: `${builtin.country}當地時間 (UTC${offset >= 0 ? '+' : ''}${offset})`,
    resolved: false,
    profile: builtin
  }
}

/**
 * 行程實際目的地文字：優先 customDestination；匯入／複製的行程可能沒填
 * customDestination、cityId 還停在預設釜山，這時從標題、站點國家／城市、
 * 飯店名稱推斷（例如標題含「紐西蘭」、飯店在 Auckland），推斷到自訂
 * 目的地才採用，避免紐西蘭行程顯示「韓國當地時間 (UTC+9)」。
 * 推斷不到回傳 undefined，維持內建城市判斷。
 */
export function inferDestinationText(input: {
  customDestination?: string | null
  title?: string | null
  placeHints?: Array<string | null | undefined>
}): string | undefined {
  const custom = (input.customDestination || '').trim()
  if (custom) return custom
  const hints = [input.title, ...(input.placeHints || [])]
  for (const hint of hints) {
    const text = (hint || '').trim()
    if (!text) continue
    const profile = resolveDestinationProfile(text)
    if (profile && profile.cityId === 'custom') return profile.label
  }
  return undefined
}

/** 目的地機場（自訂已解析 → 該地機場；內建 → 該城市機場；解析不到 → null）。 */
export function resolveDestinationAirport(
  cityId: CityId,
  customDestination?: string | null
): { code: string; name: string } | null {
  const custom = (customDestination || '').trim()
  if (custom) {
    const profile = resolveDestinationProfile(custom)
    if (!profile) return null
    return { code: profile.airportCode, name: profile.airportName }
  }
  const builtin = BUILTIN_DESTINATION_PROFILES[cityId]
  return { code: builtin.airportCode, name: builtin.airportName }
}

/** 自訂目的地解析出的國家；解析不到或無自訂時回傳 null（由呼叫端決定 fallback）。 */
export function resolveDestinationCountry(
  cityId: CityId,
  customDestination?: string | null
): string | null {
  const custom = (customDestination || '').trim()
  if (custom) {
    return resolveDestinationProfile(custom)?.country || null
  }
  return BUILTIN_DESTINATION_PROFILES[cityId].country
}

/**
 * 交通套票：
 * - 內建城市回傳該城市套票。
 * - 自訂目的地依文字拆出城市／地區，合併對應票券庫（複合目的地如
 *   「日本北九州（熊本・長崎・佐世保・福岡）」各城市票券都帶出來）；
 *   只寫國家名時用該國通用券；完全未知才回傳空陣列，
 *   絕不退回顯示釜山套票。
 */
export function getRecommendedPassesFor(
  cityId: CityId,
  customDestination?: string | null
): ItineraryPassItem[] {
  const custom = (customDestination || '').trim()
  if (!custom) return CITY_PASSES[cityId] || []

  const text = normalizeDestinationName(custom)
  const matched: Array<{ index: number; generic: boolean; passes: ItineraryPassItem[] }> = []
  for (const group of CUSTOM_DESTINATION_PASSES) {
    const indexes = group.aliases
      .map((alias) => text.indexOf(normalizeDestinationName(alias)))
      .filter((index) => index >= 0)
    if (!indexes.length) continue
    matched.push({
      index: Math.min(...indexes),
      generic: Boolean(group.generic),
      passes: group.passes
    })
  }
  // 有精準城市群組時丟掉國家通用券，避免 JR 全國券與 JR 九州券矛盾。
  const specific = matched.filter((item) => !item.generic)
  const groups = specific.length ? specific : matched

  const seen = new Set<string>()
  return groups
    .sort((a, b) => a.index - b.index)
    .flatMap((item) => item.passes)
    .filter((pass) => {
      if (seen.has(pass.id)) return false
      seen.add(pass.id)
      return true
    })
}

const COUNTRY_CURRENCIES: Record<string, { code: string; label: string; rateToTwd: number }> = {
  日本: { code: 'JPY', label: '日幣', rateToTwd: 0.21 },
  韓國: { code: 'KRW', label: '韓幣', rateToTwd: 0.025 },
  台灣: { code: 'TWD', label: '台幣', rateToTwd: 1 },
  泰國: { code: 'THB', label: '泰銖', rateToTwd: 0.92 },
  越南: { code: 'VND', label: '越南盾', rateToTwd: 0.0013 },
  法國: { code: 'EUR', label: '歐元', rateToTwd: 34 },
  德國: { code: 'EUR', label: '歐元', rateToTwd: 34 },
  義大利: { code: 'EUR', label: '歐元', rateToTwd: 34 },
  西班牙: { code: 'EUR', label: '歐元', rateToTwd: 34 },
  荷蘭: { code: 'EUR', label: '歐元', rateToTwd: 34 },
  奧地利: { code: 'EUR', label: '歐元', rateToTwd: 34 },
  冰島: { code: 'ISK', label: '冰島克朗', rateToTwd: 0.24 },
  瑞士: { code: 'CHF', label: '瑞士法郎', rateToTwd: 36 },
  英國: { code: 'GBP', label: '英鎊', rateToTwd: 41 },
  澳洲: { code: 'AUD', label: '澳幣', rateToTwd: 21 },
  紐西蘭: { code: 'NZD', label: '紐西蘭幣', rateToTwd: 19 },
  新加坡: { code: 'SGD', label: '新幣', rateToTwd: 24 },
  香港: { code: 'HKD', label: '港幣', rateToTwd: 4.1 },
  澳門: { code: 'MOP', label: '澳門幣', rateToTwd: 4.0 },
  馬來西亞: { code: 'MYR', label: '馬幣', rateToTwd: 7.2 },
  印尼: { code: 'IDR', label: '印尼盾', rateToTwd: 0.002 },
  菲律賓: { code: 'PHP', label: '菲幣', rateToTwd: 0.56 },
  美國: { code: 'USD', label: '美金', rateToTwd: 32 },
  加拿大: { code: 'CAD', label: '加幣', rateToTwd: 23 }
}
/** 所有內建幣別（去重，台幣在最前面）：分帳本選幣別用 */
export function listKnownCurrencies(): Array<{ code: string; label: string; rateToTwd: number }> {
  const seen = new Map<string, { code: string; label: string; rateToTwd: number }>()
  for (const c of Object.values(COUNTRY_CURRENCIES)) if (!seen.has(c.code)) seen.set(c.code, c)
  return [...seen.values()].sort((a, b) => (a.code === 'TWD' ? -1 : b.code === 'TWD' ? 1 : 0))
}

/** 依行程實際國家取幣別；自訂目的地解析不到回傳 null，不套日幣／韓幣。 */
export function getDestinationCurrency(cityId: CityId, customDestination?: string | null, countryHint?: string | null) {
  const country = countryHint?.trim() || resolveDestinationCountry(cityId, customDestination)
  if ((customDestination || '').trim() && !resolveDestinationProfile(customDestination) && !countryHint) return null
  if (!country) return null
  return COUNTRY_CURRENCIES[country] || resolveDestinationProfile(customDestination)?.currency || null
}
