import {
  clearUnpublishedCarry,
  readCommunityItineraries,
  readUnpublishedCarry,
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
import { isAdminUser, isNicknameBlocked } from '~/server/utils/adminModeration'
import {
  buildCommunityItinerary,
  findUpdatableCommunityItinerary,
  decidePublishTarget,
  type PublishPayload
} from '~/utils/publishItinerary'
import { pingIndexNow } from '~/server/utils/indexNow'
import { carryEditorialFields } from '~/utils/editorialItinerary'
import type { PublicItinerary } from '~/types/travel'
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

  // 暱稱檢查：髒話、廣告導流、冒充站方都擋下；被站方封鎖的暱稱不能再發布。
  // 管理員本人發布可用站方白名單名（直直走小隊），一般使用者仍擋冒充站方。
  const nicknameCheck = checkNicknameModeration(authorName, {
    allowReserved: isAdminUser(event, user),
  })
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

  const existingList = await readCommunityItineraries(event)
  const found = findUpdatableCommunityItinerary(existingList, body)

  // 能不能改掉找到的那篇（見 decidePublishTarget）：
  // 共編金鑰只認「目前 plannerId＝這篇的來源 id」；previousPlannerIds 只用來找，不能拿來過這關
  // （否則任何人建一份行程、塞進別人的舊 id，就能用自己的金鑰改掉別人的公開頁）。
  // 沒綁帳號的訪客公開頁以前誰拿到來源 id 都能覆蓋（公開 API 會回傳），現在要共編金鑰；
  // 拿不出來的當成新的一篇，不覆蓋。登入者也不能再直接認領別人的訪客公開頁。
  const plannerId = String(body?.plannerId || '').trim()
  const editKey = String(body?.editKey || '').trim()
  // 送來的 plannerId 是不是真的屬於發布者（拿得出這份雲端行程的共編金鑰）
  const plannerKeyOk = Boolean(plannerId && editKey && (await verifyCloudTripEditKey(plannerId, editKey, event)))
  const keyVerified = Boolean(found && plannerKeyOk && found.sourcePlannerId === plannerId)
  const decision = decidePublishTarget({ existing: found, userSub: user?.sub, keyVerified })
  if (decision === 'forbidden') {
    throw createError({
      statusCode: 403,
      statusMessage: '這篇公開行程已綁定發布者帳號，請用發布時登入的帳號登入後再更新。'
    })
  }
  // 下架過、同一份行程重新公開：還原後台設定與原本的網址（見 rememberUnpublishedCarry）。
  // 只認拿得出共編金鑰的來源行程；綁了發布者帳號的，要同一個帳號或站方管理員
  const carry = decision === 'new' && plannerKeyOk ? await readUnpublishedCarry(plannerId, event) : null
  const carryAllowed = Boolean(
    carry &&
      (!carry.ownerUserId || carry.ownerUserId === user?.sub || isAdminUser(event, user)) &&
      !existingList.some((item) => item.slug === carry.slug)
  )
  const restored: PublicItinerary | undefined =
    carry && carryAllowed
      ? ({ ...carry, sourcePlannerId: plannerId } as unknown as PublicItinerary)
      : undefined
  const existing = decision === 'update' ? found : restored

  let entry
  try {
    entry = buildCommunityItinerary(body, new Date(), existing, { canRenameEditorialAuthor: isAdminUser(event, user) })
  } catch (err) {
    throw createError({
      statusCode: 400,
      statusMessage: err instanceof Error ? err.message : '請至少安排 1 個景點再公開分享'
    })
  }

  // 來源 id 只記驗證過的：不然有人能用別人的行程 id 發一堆假頁，
  // 讓本人之後重新公開時找到假頁（被拒絕或改到別人的頁）
  // 內容檢查掃「實際要公開的快照」：私人備註與被安全網擋下的站點說明
  // 不進公開頁，就不該擋發布；公開頁看得到的文字才檢查。
  // 後台帶過來的站方欄位（封面網址、說明、常見問題）是管理員填的，不算發布者這次送的內容
  const carried = carryEditorialFields(existing)
  const moderated = Object.fromEntries(
    Object.entries(entry).filter(([key]) => !(key in carried) || key === 'authorName')
  )
  const moderation = checkPublicTextModeration(collectPublishTextFields(moderated))
  if (!moderation.ok) {
    throw createError({
      statusCode: 400,
      statusMessage: moderation.reason || '內容包含不適當字詞，請修改後再試。'
    })
  }
  entry.sourcePlannerId = plannerKeyOk ? plannerId : existing?.sourcePlannerId
  if (user) entry.ownerUserId = user.sub
  else if (existing?.ownerUserId) entry.ownerUserId = existing.ownerUserId
  const { storageMode } = await saveCommunityItinerary(entry, event)
  if (restored) await clearUnpublishedCarry(plannerId, event)

  // 有登入才把暱稱存進帳號，下次發布自動帶入（不用 Google 帳號名字）
  if (user) await setUserNickname(event, user.sub, entry.authorName || authorName)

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
    nickname: entry.authorName || authorName,
    storageMode,
    updatedExisting: decision === 'update',
    restoredEditorial: Boolean(restored)
  }
})
