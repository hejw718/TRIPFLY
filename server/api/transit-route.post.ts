import { defineEventHandler, readBody } from 'h3'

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
  provider: 'google_routes' | 'odsay'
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

const ROUTE_CACHE_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 天快取，大幅節省 API 配額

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
  return `route:v1:${mode}:${fLat},${fLng}->${tLat},${tLng}`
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
): Promise<void> {
  try {
    const kv = event?.context?.cloudflare?.env?.TRIPS_KV
    if (kv && typeof kv.put === 'function') {
      await kv.put(cacheKey, JSON.stringify(value), {
        expirationTtl: ROUTE_CACHE_TTL_SECONDS,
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
    return fallbackMode === 'car' ? '自駕 / 計程車（即時路況）' : '步行可達'
  }
  return transitSteps
    .map((step) => {
      const exitPart = step.exitNo ? `（${step.exitNo} 號出口）` : ''
      const stopPart =
        step.fromStop && step.toStop
          ? ` ${step.fromStop} → ${step.toStop}下車${exitPart}`
          : step.toStop
            ? ` 至 ${step.toStop}下車${exitPart}`
            : ''
      return `${step.lineName}${stopPart}`
    })
    .join(' 轉 ')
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
    url.searchParams.set('lang', '0') // 韓文原名精準對照站牌（也可切 lang=2 英文）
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
            ? lane?.name || '地鐵'
            : lane?.busNo
              ? `${lane.busNo} 號公車`
              : '市區公車'
        steps.push({
          type: sp.trafficType === 1 ? 'subway' : 'bus',
          lineName,
          fromStop: sp.startName || undefined,
          toStop: sp.endName || undefined,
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

  const body = (await readBody<TransitRouteRequestBody>(event).catch(() => ({}))) || {}
  const mode: 'transit' | 'car' = body.mode === 'car' ? 'car' : 'transit'
  const rawSegments = Array.isArray(body.segments) ? body.segments.slice(0, 12) : []

  if (!googleKey && !odsayKey) {
    return {
      configured: false,
      providers: { google: false, odsay: false },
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
      if (cached) {
        results[seg.key] = cached
        return
      }

      const inKorea =
        isKoreaCoords(seg.fromLat, seg.fromLng) && isKoreaCoords(seg.toLat, seg.toLng)

      let resolved: LiveTransitResult | null = null
      if (inKorea) {
        // 韓國境內 Google Routes 不支援大眾運輸，優先走 ODsay API
        if (mode === 'transit' && odsayKey) {
          resolved = await fetchOdsayTransitRoute(seg, odsayKey)
        }
      } else if (googleKey) {
        resolved = await fetchGoogleRoutes(seg, mode, googleKey)
      }

      if (resolved) {
        results[seg.key] = resolved
        await writeRouteCache(event, cacheKey, resolved)
      }
    }),
  )

  return {
    configured: true,
    providers: { google: Boolean(googleKey), odsay: Boolean(odsayKey) },
    results,
  }
})
