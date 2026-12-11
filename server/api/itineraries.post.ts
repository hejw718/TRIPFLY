import {
  readCommunityItineraries,
  saveCommunityItinerary,
  stripOwnerUserId
} from '~/server/utils/communityStore'
import { getSessionUser, setUserNickname } from '~/server/utils/authSession'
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
  // 公開分享不用登入（怕擋住使用）；有登入才綁帳號：
  // 暱稱記住、之後能自己更新／下架。訪客照樣打暱稱發布。
  const user = await getSessionUser(event)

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

  // 已綁帳號的公開頁只有發布者本人能更新（訪客也不能覆蓋）；
  // 還沒綁帳號的舊投稿，登入者重新投稿時認領綁定，之後就受保護
  if (existing?.ownerUserId && existing.ownerUserId !== user?.sub) {
    throw createError({
      statusCode: 403,
      statusMessage: '這篇公開行程已綁定發布者帳號，請用發布時登入的帳號登入後再更新。'
    })
  }

  let entry
  try {
    entry = buildCommunityItinerary(body, new Date(), existing)
  } catch (err) {
    throw createError({
      statusCode: 400,
      statusMessage: err instanceof Error ? err.message : '請至少安排 1 個景點再公開分享'
    })
  }

  if (user) entry.ownerUserId = user.sub
  else if (existing?.ownerUserId) entry.ownerUserId = existing.ownerUserId
  const { storageMode } = await saveCommunityItinerary(entry, event)

  // 有登入才把暱稱存進帳號，下次發布自動帶入（不用 Google 帳號名字）
  if (user) await setUserNickname(event, user.sub, authorName)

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

  return {
    ok: true,
    itinerary: stripOwnerUserId(entry),
    nickname: authorName,
    storageMode,
    updatedExisting: Boolean(existing)
  }
})
