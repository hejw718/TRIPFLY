import { enforceRateLimit } from '~/server/utils/rateLimit'
import { isNicknameBlocked } from '~/server/utils/adminModeration'
import {
  createSubmissionId,
  readPoolSubmissions,
  writePoolSubmissions,
  type PoolSubmission,
  type PoolSubmissionKind
} from '~/server/utils/poolSubmissionsStore'

function parseKind(raw: unknown): PoolSubmissionKind {
  if (raw === 'meal' || raw === 'snack' || raw === 'spot') return raw
  return 'meal'
}

function safeHttpUrl(raw: string): string {
  try {
    const u = new URL(raw)
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.toString()
  } catch { /* 非合法網址 */ }
  return ''
}

// 免登入投稿口袋名單：先進 pending 待審，審核通過後才會顯示在城市清單頁
export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'pool-submission', 8, 10 * 60 * 1000)

  const body = await readBody<{
    citySlug?: string
    cityName?: string
    name?: string
    kind?: string
    station?: string
    mapUrl?: string
    reason?: string
    authorName?: string
    photoDataUrl?: string
  }>(event).catch(() => null)

  const citySlug = String(body?.citySlug || '').trim().toLowerCase().slice(0, 40)
  const cityName = String(body?.cityName || '').trim().slice(0, 40)
  const name = String(body?.name || '').trim().slice(0, 80)
  const reason = String(body?.reason || '').trim().slice(0, 280)
  const authorName = String(body?.authorName || '').trim().slice(0, 40)
  const stationRaw = String(body?.station || '').trim().slice(0, 240)
  const explicitMapUrl = String(body?.mapUrl || '').trim().slice(0, 400)
  const photoRaw = String(body?.photoDataUrl || '').trim()
  const photoDataUrl =
    photoRaw &&
    /^data:image\/(jpeg|jpg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(photoRaw) &&
    photoRaw.length <= 280_000
      ? photoRaw
      : ''

  if (!citySlug || !name || !reason) {
    throw createError({
      statusCode: 400,
      statusMessage: '請填寫店名／景點名與推薦原因。'
    })
  }

  if (authorName && (await isNicknameBlocked(event, authorName))) {
    throw createError({
      statusCode: 403,
      statusMessage: '此暱稱目前無法使用。'
    })
  }

  // 若使用者在「最近車站或地圖連結」欄位直接貼了網址，自動歸類到 mapUrl
  let station = stationRaw
  let mapUrl = explicitMapUrl ? safeHttpUrl(explicitMapUrl) : ''
  if (!mapUrl && /^https?:\/\//i.test(stationRaw)) {
    mapUrl = safeHttpUrl(stationRaw)
    station = ''
  }

  const entry: PoolSubmission = {
    id: createSubmissionId(),
    citySlug,
    cityName: cityName || citySlug,
    name,
    kind: parseKind(body?.kind),
    ...(station ? { station: station.slice(0, 80) } : {}),
    ...(mapUrl ? { mapUrl } : {}),
    reason,
    ...(authorName ? { authorName } : {}),
    ...(photoDataUrl ? { photoDataUrl } : {}),
    status: 'pending',
    createdAt: new Date().toISOString()
  }

  const list = await readPoolSubmissions(event)
  await writePoolSubmissions(event, [entry, ...list])

  return { ok: true, id: entry.id, status: entry.status }
})
