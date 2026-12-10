import { getPlaceById } from '~/data/places'
import { findKnownTransitSegment } from '~/data/knownTransit'
import { estimateTravelMinutes } from '~/utils/routeMath'
import { getCachedTransit, saveCachedTransit, type CachedTransitResult } from '~/server/utils/transitCache'

// 三層交通時間查詢 API：
// Layer 1：內建實測表 ＋ 本地持久化快取（零費用、毫秒回應）
// Layer 2：若 .env 設有 GOOGLE_MAPS_API_KEY（非韓國）或 ODSAY_API_KEY（韓國大眾運輸），即時查詢並永久寫入快取
// Layer 3：未設定 API Key 時自動降級回修正後的距離估算公式
export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const fromId = String(query.fromId || '')
  const toId = String(query.toId || '')
  const mode = query.mode === 'car' ? 'car' : 'transit'

  const from = getPlaceById(fromId)
  const to = getPlaceById(toId)

  if (!from || !to) {
    throw createError({ statusCode: 400, statusMessage: '找不到對應的起訖地點 ID' })
  }

  // Layer 1A：先查內建實測表
  const known = findKnownTransitSegment(from.id, to.id)
  if (known) {
    const fallback = estimateTravelMinutes(from, to, mode)
    return {
      fromId: from.id,
      toId: to.id,
      mode,
      minutes: mode === 'car' ? known.carMinutes : known.transitMinutes,
      distanceKm: fallback.distanceKm,
      modeLabel: mode === 'car' ? '自駕 / 計程車' : known.transitLine,
      source: 'verified' as const
    }
  }

  // Layer 1B：查後端本地快取檔
  const cached = await getCachedTransit(from.id, to.id, mode)
  if (cached) {
    return cached
  }

  const fallback = estimateTravelMinutes(from, to, mode)
  const googleKey = process.env.GOOGLE_MAPS_API_KEY
  const odsayKey = process.env.ODSAY_API_KEY

  // Layer 2A：韓國大眾運輸 → 若已設定 ODsay API Key，向 ODsay 查詢真實時間並寫入快取
  if (from.country === '韓國' && mode === 'transit' && odsayKey) {
    try {
      const odsayUrl = `https://api.odsay.com/v1/api/searchPubTransPathT?SX=${from.lng}&SY=${from.lat}&EX=${to.lng}&EY=${to.lat}&apiKey=${encodeURIComponent(odsayKey)}`
      const res = await $fetch<{
        result?: { path?: Array<{ info?: { totalTime?: number } }> }
      }>(odsayUrl)
      const totalTime = res?.result?.path?.[0]?.info?.totalTime
      if (typeof totalTime === 'number' && totalTime > 0) {
        const entry: CachedTransitResult = {
          fromId: from.id,
          toId: to.id,
          mode,
          minutes: totalTime,
          distanceKm: fallback.distanceKm,
          modeLabel: '韓國大眾運輸（ODsay 實測）',
          source: 'odsay',
          updatedAt: new Date().toISOString()
        }
        await saveCachedTransit(entry)
        return entry
      }
    } catch {
      // 外部 API 失敗時優雅降級
    }
  }

  // Layer 2B：非韓國（或開車模式）→ 若已設定 Google Maps API Key，向 Google Routes API 查詢並寫入快取
  if (googleKey && (from.country !== '韓國' || mode === 'car')) {
    try {
      const res = await $fetch<{
        routes?: Array<{ duration?: string }>
      }>('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': googleKey,
          'X-Goog-FieldMask': 'routes.duration'
        },
        body: {
          origin: { location: { latLng: { latitude: from.lat, longitude: from.lng } } },
          destination: { location: { latLng: { latitude: to.lat, longitude: to.lng } } },
          travelMode: mode === 'car' ? 'DRIVE' : 'TRANSIT'
        }
      })
      const durationStr = res?.routes?.[0]?.duration // 例如 "2040s"
      const seconds = durationStr ? Number(durationStr.replace('s', '')) : 0
      if (seconds > 0) {
        const entry: CachedTransitResult = {
          fromId: from.id,
          toId: to.id,
          mode,
          minutes: Math.max(5, Math.round(seconds / 60)),
          distanceKm: fallback.distanceKm,
          modeLabel: mode === 'car' ? '自駕（Google 路線）' : '大眾運輸（Google 路線）',
          source: 'google_routes',
          updatedAt: new Date().toISOString()
        }
        await saveCachedTransit(entry)
        return entry
      }
    } catch {
      // 外部 API 失敗時優雅降級
    }
  }

  // Layer 3：未設定 API Key 時回傳修正後的估算結果
  return {
    fromId: from.id,
    toId: to.id,
    mode,
    minutes: fallback.minutes,
    distanceKm: fallback.distanceKm,
    modeLabel: fallback.modeLabel,
    source: 'estimated' as const
  }
})
