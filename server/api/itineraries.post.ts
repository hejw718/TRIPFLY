import {
  readCommunityItineraries,
  saveCommunityItinerary,
  stripOwnerUserId
} from '~/server/utils/communityStore'
import { getSessionUser, setUserNickname } from '~/server/utils/authSession'
import {
  checkNicknameModeration,
  checkPublicTextModeration,
  checkSimpleRateLimit,
  collectPublishTextFields
} from '~/server/utils/contentModeration'
import { isNicknameBlocked } from '~/server/utils/adminModeration'
import {
  buildCommunityItinerary,
  findUpdatableCommunityItinerary,
  type PublishPayload
} from '~/utils/publishItinerary'
import { pingIndexNow } from '~/server/utils/indexNow'
import { verifyCloudTripEditKey } from '~/server/utils/tripStore'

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

  // 暱稱檢查：髒話、廣告導流、冒充站方都擋下；被站方封鎖的暱稱不能再發布
  const nicknameCheck = checkNicknameModeration(authorName)
  if (!nicknameCheck.ok) {
    throw createError({
      statusCode: 400,
      statusMessage: nicknameCheck.reason || '請換一個暱稱再公開分享。'
    })
  }
  if (await isNicknameBlocked(event, authorName)) {
    throw createError({
      statusCode: 403,
      statusMessage: '這個暱稱已被站方封鎖，無法公開分享。請換一個暱稱，或聯絡站方。'
    })
  }

  // 內容檢查：遞迴掃全部使用者文字（標題、心得、站名、備註、自訂地點…），
  // 擋不雅字詞、廣告／詐騙關鍵字、外部網址與聯絡方式導流
  const moderation = checkPublicTextModeration(collectPublishTextFields(body))
  if (!moderation.ok) {
    throw createError({
      statusCode: 400,
      statusMessage: moderation.reason || '內容包含不適當字詞，請修改後再試。'
    })
  }

  const existingList = await readCommunityItineraries(event)
  const existing = findUpdatableCommunityItinerary(existingList, body)

  // 已綁帳號的公開頁只有發布者本人能更新（訪客也不能覆蓋）；
  // 還沒綁帳號的舊投稿，登入者重新投稿時認領綁定，之後就受保護。
  // 例外：帶著這份規劃器正確的共編金鑰（且公開頁來源就是這份規劃器），
  // 代表是行程編輯者本人，未登入也能原地更新，帳號綁定維持不變。
  if (existing?.ownerUserId && existing.ownerUserId !== user?.sub) {
    const plannerId = String(body?.plannerId || '').trim()
    const editKey = String(body?.editKey || '').trim()
    // 只認目前的 plannerId；previousPlannerIds 只用來找回原本那篇，不能拿來過這關
    // （否則任何人建一份行程、塞進別人的舊 id，就能用自己的金鑰改掉別人綁帳號的公開頁）
    const verified =
      plannerId &&
      editKey &&
      existing.sourcePlannerId === plannerId
        ? await verifyCloudTripEditKey(plannerId, editKey, event)
        : null
    if (!verified) {
      throw createError({
        statusCode: 403,
        statusMessage: '這篇公開行程已綁定發布者帳號，請用發布時登入的帳號登入後再更新。'
      })
    }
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
