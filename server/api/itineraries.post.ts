import {
  readCommunityItineraries,
  saveCommunityItinerary
} from '~/server/utils/communityStore'
import {
  checkPublicTextModeration,
  checkSimpleRateLimit
} from '~/server/utils/contentModeration'
import {
  buildCommunityItinerary,
  findUpdatableCommunityItinerary,
  parsePublishTags,
  type PublishPayload
} from '~/utils/publishItinerary'
import { pingIndexNow } from '~/server/utils/indexNow'

// 接收作者公開分享的行程：原樣快照所有站點／時間／交通段後刊登。
// 不補編預算、飯店、航班或票券——作者沒排的東西公開頁就不出現。
// 重新投稿同一份行程會原地更新同一 slug，不產生重複篇。
export default defineEventHandler(async (event) => {
  const body = await readBody<PublishPayload>(event)

  const title = String(body?.title || '').trim()
  const authorName = String(body?.authorName || '').trim()

  if (!authorName) {
    throw createError({
      statusCode: 400,
      statusMessage: '請填寫作者署名（暱稱），公開頁會顯示這個名字。'
    })
  }
  if (!title || !Array.isArray(body?.days)) {
    throw createError({ statusCode: 400, statusMessage: '請填寫行程標題並至少安排 1 個景點' })
  }

  // 防洗版頻率限制：同來源每 10 分鐘最多公開投稿 3 筆
  const allowedByRate = await checkSimpleRateLimit(event, 'publish-itinerary', 3, 10 * 60 * 1000)
  if (!allowedByRate) {
    throw createError({
      statusCode: 429,
      statusMessage: '短時間內投稿次數過多，請稍候 10 分鐘後再試。'
    })
  }

  // 不雅字詞、外部廣告網址與字數上限檢查（含站名與作者備註）
  const customNameById = new Map(
    (Array.isArray(body.customPlaces) ? body.customPlaces : [])
      .filter((p) => p?.id)
      .map((p) => [String(p.id), String(p.name || '')])
  )
  const fieldsToCheck: Array<{ label: string; value: string; maxLength: number }> = [
    { label: '行程標題', value: title, maxLength: 60 },
    { label: '作者署名', value: authorName, maxLength: 20 },
    { label: '旅遊風格標籤', value: parsePublishTags(body.travelStyle).join('、'), maxLength: 60 },
    { label: '推薦心得', value: String(body.summaryNote || ''), maxLength: 180 },
    ...body.days.slice(0, 14).flatMap((d, idx) => [
      { label: `第 ${idx + 1} 天標題`, value: String(d?.title || ''), maxLength: 50 },
      ...(Array.isArray(d?.placeIds) ? d.placeIds.slice(0, 40) : []).map((placeId, sIdx) => ({
        label: `第 ${idx + 1} 天第 ${sIdx + 1} 站`,
        value: String(d.stopNameOverrides?.[sIdx] || customNameById.get(String(placeId)) || ''),
        maxLength: 80
      })),
      ...Object.values(d?.stopNotes || {})
        .slice(0, 40)
        .map((note) => ({ label: '站點備註', value: String(note || ''), maxLength: 500 }))
    ])
  ]
  const moderation = checkPublicTextModeration(fieldsToCheck)
  if (!moderation.ok) {
    throw createError({
      statusCode: 400,
      statusMessage: moderation.reason || '內容包含不適當字詞，請修改後再試。'
    })
  }

  const existingList = await readCommunityItineraries(event)
  const existing = findUpdatableCommunityItinerary(existingList, body)

  let entry
  try {
    entry = buildCommunityItinerary(body, new Date(), existing)
  } catch (err) {
    throw createError({
      statusCode: 400,
      statusMessage: err instanceof Error ? err.message : '請至少安排 1 個景點再公開分享'
    })
  }

  const { storageMode } = await saveCommunityItinerary(entry, event)

  // 主動通知 IndexNow（Bing 等）來抓新／更新的公開頁，不擋投稿回應
  const siteUrl = String(useRuntimeConfig().public.siteUrl || 'https://tripfly.pages.dev')
  const ping = pingIndexNow(siteUrl, [
    `${siteUrl.replace(/\/+$/, '')}/itinerary/${entry.slug}`,
    `${siteUrl.replace(/\/+$/, '')}/itinerary`,
    `${siteUrl.replace(/\/+$/, '')}/`
  ])
  const waitUntil = (event.context as any)?.cloudflare?.ctx?.waitUntil
  if (typeof waitUntil === 'function') {
    waitUntil.call((event.context as any).cloudflare.ctx, ping)
  } else {
    void ping
  }

  return { ok: true, itinerary: entry, storageMode, updatedExisting: Boolean(existing) }
})
