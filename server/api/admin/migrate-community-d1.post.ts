import { requireAdmin } from '~/server/utils/adminModeration'
import { getCloudflareD1 } from '~/server/utils/cloudflareD1'
import { createCommunityD1Backend } from '~/server/utils/communityStoreD1'
import { createCommunityKvBackend } from '~/server/utils/communityStoreKv'

// 一次性搬家：把 KV 的 community-itineraries 整份灌進 D1。
// 靠 slug upsert，重跑只會覆蓋同一列，不會多出重複篇，所以可以放心跑第二次確認。
// 限管理員：這支讀得到全部投稿（含已隱藏），也會寫資料庫。
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setResponseHeader(event, 'cache-control', 'no-store')

  const db = getCloudflareD1(event)
  if (!db) {
    throw createError({
      statusCode: 503,
      statusMessage: '還沒綁定 TRIPS_DB，請先在 Cloudflare Pages 加上 D1 binding 再重新部署。'
    })
  }

  const fromKv = await createCommunityKvBackend(event).list()
  const backend = createCommunityD1Backend(db)
  try {
    await backend.upsertMany(fromKv)
  } catch (err) {
    throw createError({
      statusCode: 500,
      statusMessage: `寫入 D1 失敗，請確認已經跑過 server/db/schema.sql：${err instanceof Error ? err.message : String(err)}`
    })
  }

  const inD1 = await backend.list()
  const migrated = new Set(inD1.map((item) => item.slug))
  return {
    ok: true,
    kvCount: fromKv.length,
    d1Count: inD1.length,
    // 搬完應該是空的；有東西代表那幾篇寫失敗，要再跑一次
    missing: fromKv.map((item) => item.slug).filter((slug) => !migrated.has(slug))
  }
})
