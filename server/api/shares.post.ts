import { createSharedPlan } from '~/server/utils/shareStore'
import { validateAndSanitizePlan } from '~/server/utils/tripStore'
import type { PlannerState } from '~/types/travel'
import { enforceRateLimit } from '~/server/utils/rateLimit'

// 建立 6 碼乾淨的唯讀分享短網址（/p/[code]）
export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'create-share', 20, 10 * 60 * 1000)
  const body = await readBody<{ plan: PlannerState }>(event)
  if (!body?.plan || !Array.isArray(body.plan.days)) {
    throw createError({ statusCode: 400, statusMessage: '無效的行程分享資料' })
  }

  // 和雲端行程同一套清理：大小上限、拿掉個人票券資訊（憑證連結、訂單編號、購買來源）
  const checked = validateAndSanitizePlan(body.plan)
  if (!checked.ok || !checked.sanitized) {
    throw createError({ statusCode: 400, statusMessage: checked.reason || '無效的行程分享資料' })
  }

  const record = await createSharedPlan(checked.sanitized)
  return {
    ok: true,
    code: record.code,
    shortPath: `/p/${record.code}`
  }
})
