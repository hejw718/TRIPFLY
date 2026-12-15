import { defineEventHandler } from 'h3'
import { enforceRateLimit } from '~/server/utils/rateLimit'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'

export interface LiveTransitStep {
  type: 'subway' | 'bus' | 'rail' | 'walk'
  lineName: string
  fromStop?: string
  toStop?: string
  stopCount?: number
  exitNo?: string
  headsign?: string
  minutes?: number
}

export interface LiveTransitResult {
  minutes: number
  distanceKm: number
  summaryLabel: string
  steps: LiveTransitStep[]
  provider: 'google_routes' | 'odsay' | 'kakao_navi'
  taxiFareKrw?: number
  tollFareKrw?: number
  cached?: boolean
}

interface SegmentRequest {
  key: string
  fromLat: number
  fromLng: number
  toLat: number
  toLng: number
}

interface TransitRouteRequestBody {
  mode?: 'transit' | 'car'
  segments?: SegmentRequest[]
}

const ROUTE_CACHE_TTL_SECONDS = 60 * 60 * 24 * 7 // 地鐵／大眾運輸 7 天快取
const CAR_ROUTE_CACHE_TTL_SECONDS = 60 * 30 // 計程車／自駕即時路況 30 分鐘快取

function isKoreaCoords(lat: number, lng: number): boolean {
  return lat >= 33.0 && lat <= 38.7 && lng >= 124.5 && lng <= 131.0
}

function isValidCoord(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  )
}

function buildCacheKey(mode: 'transit' | 'car', seg: SegmentRequest): string {
  const fLat = seg.fromLat.toFixed(4)
  const fLng = seg.fromLng.toFixed(4)
  const tLat = seg.toLat.toFixed(4)
  const tLng = seg.toLng.toFixed(4)
  // v6：舊快取可能存了物理上不可能的結果（例如 626 公里 60 分鐘），整批失效重算
  return `route:v6:${mode}:${fLat},${fLng}->${tLat},${tLng}`
}


function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// 快取／API 結果合理性：分鐘與距離必須物理上可能，否則視為壞資料重算，
// 不讓 stale 的錯誤結果一直被沿用（例如跨縣市 626 公里顯示自駕 1 小時）。
function isSaneRouteResult(
  mode: 'transit' | 'car',
  seg: SegmentRequest,
  result: LiveTransitResult | null | undefined,
): result is LiveTransitResult {
  if (!result) return false
  if (!Number.isFinite(result.minutes) || result.minutes <= 0) return false
  if (!Number.isFinite(result.distanceKm) || result.distanceKm <= 0) return false
  const straightKm = haversineKm(seg.fromLat, seg.fromLng, seg.toLat, seg.toLng)
  if (straightKm < 0.05) return true
  // 路程不該比直線短很多，也不該繞到 3 倍以上
  if (result.distanceKm < straightKm * 0.5 || result.distanceKm > straightKm * 3 + 5) {
    return false
  }
  const impliedSpeedKmh = straightKm / (result.minutes / 60)
  const maxSpeedKmh = mode === 'car' ? 130 : 320 // 大眾運輸含新幹線，給寬一點
  return impliedSpeedKmh <= maxSpeedKmh
}

async function readRouteCache(
  event: any,
  cacheKey: string,
): Promise<LiveTransitResult | null> {
  try {
    const kv = event?.context?.cloudflare?.env?.TRIPS_KV
    if (kv && typeof kv.get === 'function') {
      const raw = await kv.get(cacheKey, 'json')
      if (raw) return { ...(raw as LiveTransitResult), cached: true }
    }
  } catch {
    // 略過 KV 讀取錯誤
  }
  try {
    const storage = useStorage('data')
    const item = await storage.getItem<LiveTransitResult>(cacheKey)
    if (item) return { ...item, cached: true }
  } catch {
    // 略過本機快取錯誤
  }
  return null
}

async function writeRouteCache(
  event: any,
  cacheKey: string,
  value: LiveTransitResult,
  ttlSeconds = ROUTE_CACHE_TTL_SECONDS,
): Promise<void> {
  try {
    const kv = event?.context?.cloudflare?.env?.TRIPS_KV
    if (kv && typeof kv.put === 'function') {
      await kv.put(cacheKey, JSON.stringify(value), {
        expirationTtl: ttlSeconds,
      })
      return
    }
  } catch {
    // 略過 KV 寫入錯誤
  }
  try {
    const storage = useStorage('data')
    await storage.setItem(cacheKey, value)
  } catch {
    // 略過本機快取寫入錯誤
  }
}

// 格式化單段步驟為精簡好讀的「路線 上車站 → 下車站（出口）」文案
function formatSummaryFromSteps(steps: LiveTransitStep[], fallbackMode: 'transit' | 'car'): string {
  const transitSteps = steps.filter((s) => s.type !== 'walk')
  if (transitSteps.length === 0) {
    return fallbackMode === 'car' ? '自駕（即時路況）' : '步行可達'
  }
  // 外文長站名（韓文／日文未翻譯）精簡：只留路線編號，不暴露亂碼站名
  const hasForeign = (t?: string) => !!t && /[\uac00-\ud7a3\u3040-\u30ff]/.test(t)
  const cleanLine = (step: LiveTransitStep) => {
    if (!hasForeign(step.lineName)) return step.lineName
    const num = step.lineName.match(/\d+/)?.[0]
    if (step.type === 'bus') return num ? `${num} 號公車` : '公車'
    return num ? `${num} 號線` : '大眾運輸'
  }
  return transitSteps
    .map((step) => {
      const exitPart = step.exitNo ? `（${step.exitNo} 號出口）` : ''
      const from = hasForeign(step.fromStop) ? '' : step.fromStop
      const to = hasForeign(step.toStop) ? '' : step.toStop
      const stopPart =
        from && to
          ? ` ${from} → ${to}下車${exitPart}`
          : to
            ? ` 至 ${to}下車${exitPart}`
            : ''
      return `${cleanLine(step)}${stopPart}`
    })
    .join(' 轉 ')
}

// 韓國常見地鐵路線名中文化對照
const KR_LINE_NAME_MAP: Record<string, string> = {
  '부산-김해경전철': '釜山金海輕軌',
  '부산 1호선': '釜山地鐵 1 號線',
  '부산 2호선': '釜山地鐵 2 號線',
  '부산 3호선': '釜山地鐵 3 號線',
  '부산 4호선': '釜山地鐵 4 號線',
  '동해선': '釜山東海線',
  '수도권 1호선': '首爾地鐵 1 號線',
  '수도권 2호선': '首爾地鐵 2 號線',
  '수도권 3호선': '首爾地鐵 3 號線',
  '수도권 4호선': '首爾地鐵 4 號線',
  '수도권 5호선': '首爾地鐵 5 號線',
  '수도권 6호선': '首爾地鐵 6 號線',
  '수도권 7호선': '首爾地鐵 7 號線',
  '수도권 8호선': '首爾地鐵 8 號線',
  '수도권 9호선': '首爾地鐵 9 號線',
  '공항철도': 'AREX 機場快線',
  '신분당선': '新盆唐線',
  '경의중앙선': '京義中央線',
  '수인분당선': '水仁盆唐線',
}

// 釜山與首爾常見地鐵站名中文對照（保留括號韓文方便現場核對站牌）
const KR_STATION_NAME_MAP: Record<string, string> = {
  // 釜山
  공항: '金海機場',
  사상: '沙上',
  서면: '西面',
  남포: '南浦',
  자갈치: '札嘎其',
  토성: '土城',
  부산역: '釜山站',
  중앙: '中央',
  초량: '草梁',
  부산진: '釜山鎮',
  좌천: '佐川',
  범일: '凡一',
  범내골: '凡內谷',
  부전: '釜田',
  양정: '楊亭',
  시청: '市廳',
  연산: '蓮山',
  교대: '教大',
  동래: '東萊',
  명륜: '明倫',
  온천장: '溫泉場',
  부산대: '釜山大',
  전포: '田浦',
  국제금융센터: '國際金融中心',
  경성대부경대: '慶星大・釜慶大',
  남천: '南川',
  금련산: '金蓮山',
  광안: '廣安',
  수영: '水營',
  민락: '民樂',
  센텀시티: 'Centum City',
  벡스코: 'BEXCO',
  동백: '冬柏',
  해운대: '海雲台',
  중동: '中洞',
  장산: '萇山',
  송정: '松亭',
  오시리아: '奧西利亞',
  기장: '機張',
  하단: '下端',
  다대포해수욕장: '多大浦海水浴場',
  덕천: '德川',
  미남: '美南',
  대저: '大渚',
  // 首爾
  서울역: '首爾站',
  명동: '明洞',
  회현: '會賢',
  충무로: '忠武路',
  을지로입구: '乙支路入口',
  을지로3가: '乙支路3街',
  을지로4가: '乙支路4街',
  동대문: '東大門',
  동대문역사문화공원: '東大門歷史文化公園',
  홍대입구: '弘大入口',
  합정: '合井',
  신촌: '新村',
  이대: '梨大',
  성수: '聖水',
  뚝섬: '纛島',
  서울숲: '首爾林',
  건대입구: '建大入口',
  잠실: '蠶室',
  강남: '江南',
  신논현: '新論峴',
  신사: '新沙',
  압구정: '狎鷗亭',
  압구정로데오: '狎鷗亭羅德奧',
  청담: '清潭',
  삼성: '三成',
  고속터미널: '高速巴士客運站',
  경복궁: '景福宮',
  안국: '安國',
  광화문: '光化門',
  종각: '鐘閣',
  종로3가: '鐘路3街',
  종로5가: '鐘路5街',
  혜화: '惠化',
  여의도: '汝矣島',
  여의나루: '汝矣渡口',
  이태원: '梨泰院',
  한강진: '漢江鎮',
  용산: '龍山',
  김포공항: '金浦機場',
  인천공항1터미널: '仁川機場一航廈',
  인천공항2터미널: '仁川機場二航廈',
  // 機場航廈與常見公車站（ODsay 公車站名不在地鐵站對照裡，要另外補）
  국제선청사: '國際線航廈',
  국내선청사: '國內線航廈',
  김해국제공항: '金海國際機場',
  김해공항: '金海機場',
  인천국제공항: '仁川國際機場',
  인천공항: '仁川機場',
  감천문화마을: '甘川洞文化村',
  해운대해수욕장: '海雲台海水浴場',
  광안리해수욕장: '廣安里海水浴場',
  송도해수욕장: '松島海水浴場',
  자갈치시장: '札嘎其市場',
  국제시장: '國際市場',
  부평깡통시장: '富平罐頭市場',
  해동용궁사: '海東龍宮寺',
  태종대: '太宗台',
  용두산공원: '龍頭山公園',
  부산타워: '釜山塔',
  신세계백화점: '新世界百貨',
  롯데백화점: '樂天百貨',
  롯데마트: '樂天超市',
  경복궁역: '景福宮站',
  명동역: '明洞站',
  홍대입구역: '弘大入口站',
  강남역: '江南站',
  잠실역: '蠶室站',
  성수역: '聖水站',
  감천: '甘川',
  송도: '松島',
  비프광장: 'BIFF 廣場',
  후암약수터: '厚岩藥水泉',
  후암: '厚岩',
  부산교육역사관: '釜山教育歷史館',
  교육역사관: '教育歷史館',
  역사관: '歷史館',
  광장: '廣場',
  입구: '入口',
}

// 公車站名翻譯原則：整段整詞翻譯，絕不逐字替換。
// 舊做法把「역→站」套進任何韓文字裡，역사관（歷史館）被拆成「站사관」、
// 송도입구 被翻一半變「송도入口」。現在：
// - 以「.」「·」分隔的每一段各自整段查字典；
// - 段內只接受「已知地名＋已知後綴」且整段剛好被吃完的組合；
// - 查不到的段落保留韓文原樣（現場對站牌），不硬翻一半。
const KR_STOP_SUFFIX_MAP: Array<[string, string]> = [
  ['국제선청사', '國際線航廈'],
  ['국내선청사', '國內線航廈'],
  ['해수욕장', '海水浴場'],
  ['문화마을', '文化村'],
  ['약수터', '藥水泉'],
  ['백화점', '百貨'],
  ['터미널', '客運站'],
  ['대학교', '大學'],
  ['역사관', '歷史館'],
  ['시장', '市場'],
  ['공항', '機場'],
  ['청사', '航廈'],
  ['공원', '公園'],
  ['광장', '廣場'],
  ['입구', '入口'],
  ['역', '站']
]

function formatKrLineName(raw?: string): string {
  if (!raw) return '地鐵'
  const trimmed = raw.trim()
  if (KR_LINE_NAME_MAP[trimmed]) return KR_LINE_NAME_MAP[trimmed]
  const lineNumMatch = trimmed.match(/(\d+)\s*호선/)
  if (lineNumMatch) {
    if (trimmed.includes('부산')) return `釜山地鐵 ${lineNumMatch[1]} 號線`
    if (trimmed.includes('수도권') || trimmed.includes('서울')) return `首爾地鐵 ${lineNumMatch[1]} 號線`
    return `地鐵 ${lineNumMatch[1]} 號線`
  }
  return trimmed
}

// 單一段站名整段翻譯；翻不出來回 null（保留韓文原樣）
function translateKrStopSegment(segment: string): string | null {
  const exact = KR_STATION_NAME_MAP[segment]
  if (exact) return exact
  // 已知地名＋已知後綴，且整段剛好被吃完（例如 자갈치+역、송도+입구、감천+문화마을）
  for (const [suffixKo, suffixZh] of KR_STOP_SUFFIX_MAP) {
    if (segment.length > suffixKo.length && segment.endsWith(suffixKo)) {
      const base = KR_STATION_NAME_MAP[segment.slice(0, -suffixKo.length)]
      if (base) return `${base}${suffixZh}`
    }
  }
  return null
}

function formatKrStationName(raw?: string): string | undefined {
  if (!raw) return undefined
  const trimmed = raw.trim()
  const segments = trimmed.split(/[.·]/).map((seg) => seg.trim()).filter(Boolean)
  const translated = segments.map(translateKrStopSegment)
  // 一段都翻不出來：保留韓文原名，現場核對站牌用
  if (translated.every((t) => t === null)) return trimmed
  // 翻得出來的段用中文、翻不出來的段保留韓文原樣，段與段之間用「・」分開，
  // 韓文括號附在最後方便對站牌；絕不出現半個韓文字被換成中文的破損寫法。
  const display = segments.map((seg, i) => translated[i] ?? seg).join('・')
  return `${display}(${trimmed})`
}

// 韓國境內大眾運輸即時查詢：ODsay API（提供地鐵、公車、轉乘站與下車出口編號）
async function fetchOdsayTransitRoute(
  seg: SegmentRequest,
  apiKey: string,
): Promise<LiveTransitResult | null> {
  try {
    const url = new URL('https://api.odsay.com/v1/api/searchPubTransPathT')
    url.searchParams.set('SX', String(seg.fromLng))
    url.searchParams.set('SY', String(seg.fromLat))
    url.searchParams.set('EX', String(seg.toLng))
    url.searchParams.set('EY', String(seg.toLat))
    url.searchParams.set('lang', '0')
    url.searchParams.set('apiKey', apiKey)

    const res = await $fetch<{
      result?: {
        path?: Array<{
          info?: {
            totalTime?: number
            totalDistance?: number
          }
          subPath?: Array<{
            trafficType?: number // 1=地鐵, 2=公車, 3=步行
            sectionTime?: number
            stationCount?: number
            startName?: string
            endName?: string
            endExitNo?: string
            lane?: Array<{
              name?: string
              busNo?: string
            }>
          }>
        }>
      }
    }>(url.toString(), {
      timeout: 6000,
      headers: {
        // ODsay Web 類型金鑰會檢查 Referer 網域，補上正式站台 Referer 避免 401
        Referer: 'https://tripfly.pages.dev/',
      },
    })

    const bestPath = res?.result?.path?.[0]
    if (!bestPath?.info?.totalTime) return null

    const steps: LiveTransitStep[] = []
    for (const sp of bestPath.subPath || []) {
      if (sp.trafficType === 1 || sp.trafficType === 2) {
        const lane = sp.lane?.[0]
        const lineName =
          sp.trafficType === 1
            ? formatKrLineName(lane?.name)
            : lane?.busNo
              ? `${lane.busNo} 號公車`
              : '市區公車'
        steps.push({
          type: sp.trafficType === 1 ? 'subway' : 'bus',
          lineName,
          fromStop: formatKrStationName(sp.startName),
          toStop: formatKrStationName(sp.endName),
          stopCount: sp.stationCount || undefined,
          exitNo: sp.endExitNo ? String(sp.endExitNo) : undefined,
          minutes: sp.sectionTime || undefined,
        })
      }
    }

    const minutes = Math.max(1, Math.round(bestPath.info.totalTime))
    const distanceKm = Number(((bestPath.info.totalDistance || 0) / 1000).toFixed(2))
    return {
      minutes,
      distanceKm,
      summaryLabel: formatSummaryFromSteps(steps, 'transit'),
      steps,
      provider: 'odsay',
    }
  } catch {
    return null
  }
}

// 韓國境內計程車／自駕即時路況查詢：Kakao Mobility Directions API（含即時車程、實際路程與預估計程車車資）
async function fetchKakaoCarRoute(
  seg: SegmentRequest,
  restApiKey: string,
): Promise<LiveTransitResult | null> {
  try {
    const url = new URL('https://apis-navi.kakaomobility.com/v1/directions')
    url.searchParams.set('origin', `${seg.fromLng},${seg.fromLat}`)
    url.searchParams.set('destination', `${seg.toLng},${seg.toLat}`)
    url.searchParams.set('priority', 'RECOMMEND')

    const res = await $fetch<{
      routes?: Array<{
        result_code?: number
        summary?: {
          distance?: number
          duration?: number
          fare?: {
            taxi?: number
            toll?: number
          }
        }
      }>
    }>(url.toString(), {
      timeout: 6000,
      headers: {
        Authorization: `KakaoAK ${restApiKey}`,
      },
    })

    const route = res?.routes?.find((r) => r.result_code === 0) || res?.routes?.[0]
    const summary = route?.summary
    if (!summary?.duration || summary.duration <= 0) return null

    const minutes = Math.max(1, Math.round(summary.duration / 60))
    const distanceKm = Number(((summary.distance || 0) / 1000).toFixed(2))
    const taxiFare = typeof summary.fare?.taxi === 'number' && summary.fare.taxi > 0 ? summary.fare.taxi : undefined
    const tollFare = typeof summary.fare?.toll === 'number' && summary.fare.toll > 0 ? summary.fare.toll : undefined

    const fareParts: string[] = []
    if (taxiFare) fareParts.push(`計程車約 ₩${taxiFare.toLocaleString()}`)
    if (tollFare) fareParts.push(`過路費 ₩${tollFare.toLocaleString()}`)
    const summaryLabel =
      fareParts.length > 0
        ? `計程車 / 自駕（即時路況・${fareParts.join(' + ')}）`
        : '計程車 / 自駕（即時路況）'

    return {
      minutes,
      distanceKm,
      summaryLabel,
      steps: [],
      provider: 'kakao_navi',
      taxiFareKrw: taxiFare,
      tollFareKrw: tollFare,
    }
  } catch {
    return null
  }
}

// 日本與全球即時查詢：Google Routes API v2（支援大眾運輸轉乘站、搭幾站、方向與開車時間）
async function fetchGoogleRoutes(
  seg: SegmentRequest,
  mode: 'transit' | 'car',
  apiKey: string,
): Promise<LiveTransitResult | null> {
  try {
    const res = await $fetch<{
      routes?: Array<{
        duration?: string
        distanceMeters?: number
        legs?: Array<{
          steps?: Array<{
            travelMode?: string
            staticDuration?: string
            transitDetails?: {
              headsign?: string
              stopCount?: number
              stopDetails?: {
                departureStop?: { name?: string }
                arrivalStop?: { name?: string }
              }
              transitLine?: {
                name?: string
                nameShort?: string
                vehicle?: { type?: string }
              }
            }
          }>
        }>
      }>
    }>('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      timeout: 6000,
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'routes.duration,routes.distanceMeters,routes.legs.steps.travelMode,routes.legs.steps.staticDuration,routes.legs.steps.transitDetails',
      },
      body: {
        origin: {
          location: { latLng: { latitude: seg.fromLat, longitude: seg.fromLng } },
        },
        destination: {
          location: { latLng: { latitude: seg.toLat, longitude: seg.toLng } },
        },
        travelMode: mode === 'car' ? 'DRIVE' : 'TRANSIT',
        languageCode: 'zh-TW',
        computeAlternativeRoutes: false,
      },
    })

    const route = res?.routes?.[0]
    if (!route?.duration) return null

    const durationSec = Number(String(route.duration).replace(/s$/i, ''))
    if (!Number.isFinite(durationSec) || durationSec <= 0) return null

    const steps: LiveTransitStep[] = []
    for (const leg of route.legs || []) {
      for (const st of leg.steps || []) {
        if (st.travelMode === 'TRANSIT' && st.transitDetails) {
          const td = st.transitDetails
          const vType = (td.transitLine?.vehicle?.type || '').toUpperCase()
          const stepType: LiveTransitStep['type'] =
            vType === 'BUS' || vType === 'INTERCITY_BUS' || vType === 'TROLLEYBUS'
              ? 'bus'
              : vType === 'SUBWAY' || vType === 'METRO_RAIL' || vType === 'TRAM'
                ? 'subway'
                : 'rail'
          const lineName =
            td.transitLine?.nameShort ||
            td.transitLine?.name ||
            (stepType === 'bus' ? '公車' : '地鐵／電車')
          const stepSec = Number(String(st.staticDuration || '0').replace(/s$/i, ''))
          steps.push({
            type: stepType,
            lineName,
            fromStop: td.stopDetails?.departureStop?.name || undefined,
            toStop: td.stopDetails?.arrivalStop?.name || undefined,
            stopCount: td.stopCount || undefined,
            headsign: td.headsign || undefined,
            minutes: stepSec > 0 ? Math.max(1, Math.round(stepSec / 60)) : undefined,
          })
        }
      }
    }

    const minutes = Math.max(1, Math.round(durationSec / 60))
    const distanceKm = Number(((route.distanceMeters || 0) / 1000).toFixed(2))
    return {
      minutes,
      distanceKm,
      summaryLabel: formatSummaryFromSteps(steps, mode),
      steps,
      provider: 'google_routes',
    }
  } catch {
    return null
  }
}

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'transit-route', 60, 60 * 1000)
  const config = useRuntimeConfig(event)
  // Cloudflare Pages Functions 執行期環境變數掛載於 event.context.cloudflare.env
  const cfEnv = (event?.context as any)?.cloudflare?.env || {}
  const googleKey = String(
    cfEnv.GOOGLE_MAPS_API_KEY ||
      cfEnv.NUXT_GOOGLE_MAPS_API_KEY ||
      config.googleMapsApiKey ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '',
  ).trim()
  const odsayKey = String(
    cfEnv.ODSAY_API_KEY ||
      cfEnv.NUXT_ODSAY_API_KEY ||
      config.odsayApiKey ||
      process.env.ODSAY_API_KEY ||
      '',
  ).trim()
  const kakaoKey = String(
    cfEnv.KAKAO_REST_API_KEY ||
      cfEnv.NUXT_KAKAO_REST_API_KEY ||
      config.kakaoRestApiKey ||
      process.env.KAKAO_REST_API_KEY ||
      '',
  ).trim()

  const body = await readBodyOrEmpty<TransitRouteRequestBody>(event)
  const mode: 'transit' | 'car' = body.mode === 'car' ? 'car' : 'transit'
  const rawSegments = Array.isArray(body.segments) ? body.segments.slice(0, 12) : []

  if (!googleKey && !odsayKey && !kakaoKey) {
    return {
      configured: false,
      providers: { google: false, odsay: false, kakao: false },
      results: {} as Record<string, LiveTransitResult>,
    }
  }

  const results: Record<string, LiveTransitResult> = {}

  await Promise.all(
    rawSegments.map(async (seg) => {
      if (
        !seg?.key ||
        !isValidCoord(seg.fromLat, seg.fromLng) ||
        !isValidCoord(seg.toLat, seg.toLng)
      ) {
        return
      }
      // 座標重疊（未定位）不呼叫外部 API
      if (
        Math.abs(seg.fromLat - seg.toLat) < 0.0001 &&
        Math.abs(seg.fromLng - seg.toLng) < 0.0001
      ) {
        return
      }

      const cacheKey = buildCacheKey(mode, seg)
      const cached = await readRouteCache(event, cacheKey)
      if (isSaneRouteResult(mode, seg, cached)) {
        results[seg.key] = cached
        return
      }
      // 快取是壞資料（stale wrong）：不沿用，往下重新向 API 計算並覆寫

      const inKorea =
        isKoreaCoords(seg.fromLat, seg.fromLng) && isKoreaCoords(seg.toLat, seg.toLng)

      let resolved: LiveTransitResult | null = null
      if (inKorea) {
        // 韓國境內：大眾運輸走 ODsay API；計程車／自駕走 Kakao Mobility Directions API
        if (mode === 'transit' && odsayKey) {
          resolved = await fetchOdsayTransitRoute(seg, odsayKey)
        } else if (mode === 'car' && kakaoKey) {
          resolved = await fetchKakaoCarRoute(seg, kakaoKey)
        }
      } else if (googleKey) {
        resolved = await fetchGoogleRoutes(seg, mode, googleKey)
      }

      if (isSaneRouteResult(mode, seg, resolved)) {
        results[seg.key] = resolved
        const ttl = mode === 'car' ? CAR_ROUTE_CACHE_TTL_SECONDS : ROUTE_CACHE_TTL_SECONDS
        await writeRouteCache(event, cacheKey, resolved, ttl)
      }
      // 不合理的新結果不回傳也不寫快取，讓前端退回估算，下次再重算
    }),
  )

  return {
    configured: true,
    providers: { google: Boolean(googleKey), odsay: Boolean(odsayKey), kakao: Boolean(kakaoKey) },
    results,
  }
})
