import type {
  ItineraryPassItem,
  PassCategory,
  TransportOperator,
} from '~/types/travel'
import { classifyPass, isStoredValueCard } from '~/utils/ticketBinding'

// 票券試算規則：每張券能搭哪些營運商、有效幾天、跟誰互斥、歸哪一區。
// validDays 對齊 priceText 起價對應的版本（例如 JR 九州券 NT$3,100 起
// 是北九州 3 日券），不用短天數的價格去算長天數的車資。
// 票券資料本身有填規則欄位時以資料為準，這裡是其餘目的地的補齊表。

export interface PassBox {
  latMin: number
  latMax: number
  lngMin: number
  lngMax: number
}

export interface PassRule {
  validDays: number
  /** 城市券只在自己的城市有效；座標缺漏的路段不套用 */
  box?: PassBox
  validOperators: TransportOperator[]
  excludedRouteKeys: string[]
  mutualExclusionGroup?: string
  category: PassCategory
  /** 版本標註，例如「以 3 日券試算」，顯示在卡片副標 */
  versionLabel?: string
  /** 單程票：票價以每段計，來回兩段要買兩張 */
  pricePerSegment?: boolean
}

const JR_ALL: TransportOperator[] = [
  'JR',
  'JR_KYUSHU',
  'JR_WEST',
  'JR_EAST',
  'JR_HOKKAIDO',
  'JR_SHIKOKU',
]

const RULES: Record<string, Partial<PassRule>> = {
  // ── 九州（互斥群組 KYUSHU_INTERCITY：JR 券 vs SUNQ 擇一）──
  'pass-kyushu-jr': {
    validDays: 3,
    validOperators: ['JR_KYUSHU'],
    excludedRouteKeys: ['HAKATA_KOKURA_SHINKANSEN'],
    mutualExclusionGroup: 'KYUSHU_INTERCITY',
    category: 'PRIMARY_PASS',
    versionLabel: '以北九州 3 日券試算',
  },
  'pass-kyushu-sunq': {
    validDays: 2,
    validOperators: ['HIGHWAY_BUS', 'CITY_BUS'],
    mutualExclusionGroup: 'KYUSHU_INTERCITY',
    category: 'PRIMARY_PASS',
    versionLabel: '以 2 日券試算',
  },
  'pass-sanyo-shinkansen-hakata-kokura': {
    pricePerSegment: true,
    validDays: 1,
    validOperators: ['JR_WEST_SHINKANSEN'],
    category: 'SUPPLEMENT_PASS',
    versionLabel: '單程車票',
  },
  'pass-fukuoka-subway': {
    validDays: 1,
    validOperators: ['FUKUOKA_SUBWAY'],
    category: 'SUPPLEMENT_PASS',
    versionLabel: '以 1 日券試算',
  },
  'pass-dazaifu-nishitetsu': {
    validDays: 1,
    validOperators: ['NISHITETSU'],
    category: 'SUPPLEMENT_PASS',
    versionLabel: '太宰府來回套票',
  },
  'pass-kumamoto-tram': {
    validDays: 1,
    validOperators: ['KUMAMOTO_TRAM'],
    category: 'SUPPLEMENT_PASS',
    versionLabel: '以 1 日券試算',
  },
  'pass-nagasaki-tram': {
    validDays: 1,
    validOperators: ['NAGASAKI_TRAM'],
    category: 'SUPPLEMENT_PASS',
    versionLabel: '以 1 日券試算',
  },
  // ── 日本其他地區 JR 券 ──
  'pass-japan-rail': {
    validDays: 7,
    validOperators: JR_ALL,
    excludedRouteKeys: ['HAKATA_KOKURA_SHINKANSEN'],
    mutualExclusionGroup: 'JAPAN_INTERCITY',
    category: 'PRIMARY_PASS',
    versionLabel: '以 7 日券試算',
  },
  'pass-hokkaido-jr': {
    validDays: 3,
    validOperators: ['JR_HOKKAIDO', 'JR'],
    mutualExclusionGroup: 'HOKKAIDO_INTERCITY',
    category: 'PRIMARY_PASS',
    versionLabel: '以 3 日券試算',
  },
  'pass-shikoku-jr': {
    validDays: 3,
    validOperators: ['JR_SHIKOKU', 'JR'],
    mutualExclusionGroup: 'SHIKOKU_INTERCITY',
    category: 'PRIMARY_PASS',
    versionLabel: '以 3 日券試算',
  },
  'pass-jrwest-hiroshima': {
    validDays: 5,
    validOperators: ['JR_WEST', 'JR'],
    mutualExclusionGroup: 'JR_WEST_INTERCITY',
    category: 'PRIMARY_PASS',
    versionLabel: '以 5 日券試算',
  },
  'pass-jrwest-okayama': {
    validDays: 5,
    validOperators: ['JR_WEST', 'JR'],
    mutualExclusionGroup: 'JR_WEST_INTERCITY',
    category: 'PRIMARY_PASS',
    versionLabel: '以 5 日券試算',
  },
  'pass-jreast-tohoku': {
    validDays: 5,
    validOperators: ['JR_EAST', 'JR'],
    mutualExclusionGroup: 'JR_EAST_INTERCITY',
    category: 'PRIMARY_PASS',
    versionLabel: '以 5 日券試算',
  },
  'pass-kansai-rail': {
    validDays: 1,
    validOperators: ['JR_WEST', 'JR'],
    category: 'SUPPLEMENT_PASS',
    versionLabel: '以 1 日券試算',
  },
  'pass-korea-korail': {
    validDays: 3,
    validOperators: ['JR'],
    mutualExclusionGroup: 'KOREA_INTERCITY',
    category: 'PRIMARY_PASS',
    versionLabel: '以 3 日券試算',
  },
  'pass-taiwan-thsr': {
    validDays: 3,
    validOperators: ['JR'],
    mutualExclusionGroup: 'TAIWAN_INTERCITY',
    category: 'PRIMARY_PASS',
    versionLabel: '以 3 日券試算',
  },
  'pass-nz-intercity': {
    validDays: 5,
    validOperators: ['HIGHWAY_BUS', 'CITY_BUS'],
    mutualExclusionGroup: 'NZ_INTERCITY',
    category: 'PRIMARY_PASS',
    versionLabel: '以 FlexiPass 試算',
  },
  // ── 市區一日券／私鐵券（補漏）──
  'pass-tokyo-subway': {
    // 東京 23 區（與 transitFare 同框）
    box: { latMin: 35.53, latMax: 35.83, lngMin: 139.56, lngMax: 139.93 },
    validDays: 1,
    validOperators: ['SUBWAY'],
    category: 'SUPPLEMENT_PASS',
    versionLabel: '以 24 小時券試算',
  },
  'pass-kansai-keihan': {
    // 京阪線京都⇄大阪
    box: { latMin: 34.6, latMax: 35.08, lngMin: 135.4, lngMax: 135.82 },
    validDays: 1,
    validOperators: ['PRIVATE_RAIL'],
    category: 'SUPPLEMENT_PASS',
    versionLabel: '以 1 日券試算',
  },
  'pass-kamakura-enoden': {
    // 鎌倉・江之島沿線
    box: { latMin: 35.26, latMax: 35.38, lngMin: 139.44, lngMax: 139.59 },
    validDays: 1,
    validOperators: ['PRIVATE_RAIL'],
    category: 'SUPPLEMENT_PASS',
    versionLabel: '以 1 日券試算',
  },
  'pass-okinawa-monorail': {
    validDays: 1,
    validOperators: ['MONORAIL'],
    category: 'SUPPLEMENT_PASS',
    versionLabel: '以 1 日券試算',
  },
  // 氣候同行卡是無限搭通票不是儲值卡：起價 1 日券＋空卡費，用 1 天視窗
  'pass-seoul-climate': {
    // 首爾市（依站點座標推得）
    box: { latMin: 37.47, latMax: 37.62, lngMin: 126.79, lngMax: 127.14 },
    validDays: 1,
    validOperators: ['SUBWAY', 'CITY_BUS'],
    category: 'SUPPLEMENT_PASS',
    versionLabel: '以 1 日券＋空卡費試算',
  },
  // Paris Museum Pass 官方沒有 1 日版，起價那一版本來就是 2 日
  'pass-paris-museum': {
    validDays: 2,
    validOperators: [],
    category: 'SUPPLEMENT_PASS',
    versionLabel: '以 2 日券試算',
  },
  'pass-sapporo-subway': { box: { latMin: 42.99, latMax: 43.13, lngMin: 141.23, lngMax: 141.41 }, validDays: 1, validOperators: ['SUBWAY'], category: 'SUPPLEMENT_PASS', versionLabel: '以 1 日券試算' },
  'pass-hakodate-tram': { box: { latMin: 41.72, latMax: 41.84, lngMin: 140.67, lngMax: 140.79 }, validDays: 1, validOperators: ['CITY_BUS'], category: 'SUPPLEMENT_PASS', versionLabel: '以 1 日券試算' },
  'pass-nagoya-subway': { box: { latMin: 34.84, latMax: 35.27, lngMin: 136.69, lngMax: 137.13 }, validDays: 1, validOperators: ['SUBWAY'], category: 'SUPPLEMENT_PASS', versionLabel: '以 1 日券試算' },
  'pass-hiroshima-tram': { box: { latMin: 34.3, latMax: 34.48, lngMin: 132.35, lngMax: 132.58 }, validDays: 1, validOperators: ['CITY_BUS'], category: 'SUPPLEMENT_PASS', versionLabel: '以 1 日券試算' },
  'pass-okayama-tram': { box: { latMin: 34.58, latMax: 34.76, lngMin: 133.82, lngMax: 134.02 }, validDays: 1, validOperators: ['CITY_BUS'], category: 'SUPPLEMENT_PASS', versionLabel: '以 1 日券試算' },
  'pass-sendai-subway': { box: { latMin: 38.17, latMax: 38.36, lngMin: 140.78, lngMax: 140.99 }, validDays: 1, validOperators: ['SUBWAY'], category: 'SUPPLEMENT_PASS', versionLabel: '以 1 日券試算' },
  'pass-yokohama-subway': { box: { latMin: 35.38, latMax: 35.51, lngMin: 139.58, lngMax: 139.7 }, validDays: 1, validOperators: ['SUBWAY'], category: 'SUPPLEMENT_PASS', versionLabel: '以 1 日券試算' },
  'pass-bangkok-bts': { box: { latMin: 13.6, latMax: 13.95, lngMin: 100.33, lngMax: 100.7 }, validDays: 1, validOperators: ['SUBWAY'], category: 'SUPPLEMENT_PASS', versionLabel: '以 1 日券試算' },
  'pass-hcmc-metro': { box: { latMin: 10.68, latMax: 10.9, lngMin: 106.58, lngMax: 106.82 }, validDays: 1, validOperators: ['SUBWAY'], category: 'SUPPLEMENT_PASS', versionLabel: '以 1 日券試算' },
  'pass-taipei-mrt': { box: { latMin: 24.93, latMax: 25.21, lngMin: 121.38, lngMax: 121.68 }, validDays: 1, validOperators: ['SUBWAY'], category: 'SUPPLEMENT_PASS', versionLabel: '以 1 日券試算' },
  'pass-kaohsiung-mrt': { box: { latMin: 22.52, latMax: 22.78, lngMin: 120.2, lngMax: 120.42 }, validDays: 1, validOperators: ['SUBWAY'], category: 'SUPPLEMENT_PASS', versionLabel: '以 1 日券試算' },
  'pass-tainan-bus': { box: { latMin: 22.9, latMax: 23.12, lngMin: 120.1, lngMax: 120.35 }, validDays: 1, validOperators: ['CITY_BUS'], category: 'SUPPLEMENT_PASS', versionLabel: '以 1 日券試算' },
  // ── 機場列車（補漏，單段）──
  'pass-seoul-arex': { validDays: 1, validOperators: ['AIRPORT_RAIL'], category: 'SUPPLEMENT_PASS', versionLabel: '單程車票', pricePerSegment: true },
  'pass-kansai-rapit': { validDays: 1, validOperators: ['AIRPORT_RAIL', 'PRIVATE_RAIL'], category: 'SUPPLEMENT_PASS', versionLabel: '單程車票', pricePerSegment: true },
  'pass-tokyo-skyliner': { validDays: 1, validOperators: ['AIRPORT_RAIL', 'PRIVATE_RAIL'], category: 'SUPPLEMENT_PASS', versionLabel: '單程車票', pricePerSegment: true },
  'pass-nagoya-meitetsu-airport': { validDays: 1, validOperators: ['AIRPORT_RAIL', 'PRIVATE_RAIL'], category: 'SUPPLEMENT_PASS', versionLabel: '單程車票', pricePerSegment: true },
  'pass-bangkok-arl': { validDays: 1, validOperators: ['AIRPORT_RAIL'], category: 'SUPPLEMENT_PASS', versionLabel: '單程車票', pricePerSegment: true },
  'pass-paris-rer-airport': { validDays: 1, validOperators: ['AIRPORT_RAIL', 'JR'], category: 'SUPPLEMENT_PASS', versionLabel: '單程車票', pricePerSegment: true },
  'pass-iceland-flybus': { box: { latMin: 63.95, latMax: 64.2, lngMin: -22.7, lngMax: -21.7 }, validDays: 1, validOperators: ['CITY_BUS', 'HIGHWAY_BUS'], category: 'SUPPLEMENT_PASS', versionLabel: '單程車票', pricePerSegment: true },
}

function parseValidDaysFromName(pass: ItineraryPassItem): number {
  const text = `${pass.name} ${pass.useDays || ''}`
  // priceText 是「起」價＝最短天數那一版，天數也要取最短的
  const days: number[] = []
  for (const m of text.matchAll(
    /((?:\d+\s*[/／、~～–—-]\s*)*\d+)\s*(?:日券|日票|天券|日|days?)/gi,
  )) {
    for (const piece of m[1].split(/[/／、~～–—-]/)) {
      const n = Number(piece.trim())
      if (Number.isFinite(n)) days.push(n)
    }
  }
  for (const m of text.matchAll(/(\d+)\s*H\b/gi)) {
    days.push(Math.ceil(Number(m[1]) / 24))
  }
  const valid = days.filter((d) => Number.isFinite(d) && d > 0)
  return valid.length ? Math.max(1, Math.min(...valid)) : 1
}

export function resolvePassRule(pass: ItineraryPassItem): PassRule {
  const kind = classifyPass(pass)
  const registered = RULES[pass.id] || {}

  let fallback: PassRule
  if (kind === 'rental-car') {
    fallback = { validDays: 1, validOperators: ['RENTAL_CAR'], excludedRouteKeys: [], category: 'ESSENTIAL' }
  } else if (kind === 'airport-transfer') {
    fallback = { validDays: 1, validOperators: ['TAXI', 'RENTAL_CAR'], excludedRouteKeys: [], category: 'ESSENTIAL' }
  } else if (kind === 'attraction-pass' || kind === 'single-ticket') {
    fallback = {
      validDays: parseValidDaysFromName(pass),
      validOperators: [],
      excludedRouteKeys: [],
      category: 'SUPPLEMENT_PASS',
    }
  } else if (isStoredValueCard(pass)) {
    fallback = { validDays: 1, validOperators: [], excludedRouteKeys: [], category: 'ESSENTIAL' }
  } else if (/jr|鐵路周遊|rail|korail/i.test(`${pass.id} ${pass.name}`)) {
    fallback = {
      validDays: parseValidDaysFromName(pass),
      validOperators: JR_ALL,
      excludedRouteKeys: [],
      category: 'PRIMARY_PASS',
    }
  } else {
    fallback = {
      validDays: parseValidDaysFromName(pass),
      validOperators: ['SUBWAY', 'CITY_BUS'],
      excludedRouteKeys: [],
      category: 'SUPPLEMENT_PASS',
    }
  }

  return {
    validDays: pass.validDays ?? registered.validDays ?? fallback.validDays,
    box: registered.box,
    validOperators: pass.validOperators ?? registered.validOperators ?? fallback.validOperators,
    excludedRouteKeys:
      pass.excludedRouteKeys ?? registered.excludedRouteKeys ?? fallback.excludedRouteKeys,
    mutualExclusionGroup: pass.mutualExclusionGroup ?? registered.mutualExclusionGroup,
    category: pass.category ?? registered.category ?? fallback.category,
    versionLabel: registered.versionLabel,
    pricePerSegment: registered.pricePerSegment,
  }
}
