import { createError, defineEventHandler, setResponseHeader } from 'h3'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'
import { createShareCopySnapshot, validateShareCopyPlan } from '~/server/utils/shareCopyStore'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const body = await readBodyOrEmpty<{ plan?: unknown; note?: unknown; diff?: unknown }>(event)
  const checked = validateShareCopyPlan(body.plan)
  if (!checked.ok) {
    throw createError({ statusCode: 400, statusMessage: checked.message })
  }

  const created = await createShareCopySnapshot(checked.plan, event, {
    note: typeof body.note === 'string' ? body.note : undefined,
    diff: body.diff as Parameters<typeof createShareCopySnapshot>[2] extends { diff?: infer D } ? D : undefined
  })
  return {
    id: created.id,
    path: `/s/${created.id}`,
    createdAt: created.createdAt,
    expiresAt: created.expiresAt
  }
})
