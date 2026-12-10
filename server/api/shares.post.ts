import { createSharedPlan } from '~/server/utils/shareStore'
import type { PlannerState } from '~/types/travel'

// 建立 6 碼乾淨的唯讀分享短網址（/p/[code]）
export default defineEventHandler(async (event) => {
  const body = await readBody<{ plan: PlannerState }>(event)
  if (!body?.plan || !Array.isArray(body.plan.days)) {
    throw createError({ statusCode: 400, statusMessage: '無效的行程分享資料' })
  }

  const record = await createSharedPlan(body.plan)
  return {
    ok: true,
    code: record.code,
    shortPath: `/p/${record.code}`
  }
})
