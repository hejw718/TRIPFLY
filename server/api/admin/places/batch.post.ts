import { requireAdminAuth } from '~/server/utils/adminAuth'
import { readPoolSubmissions, writePoolSubmissions } from '~/server/utils/poolSubmissionsStore'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'

export default defineEventHandler(async (event) => {
  const actor = await requireAdminAuth(event)
  const body = await readBodyOrEmpty<{
    action?: 'approve' | 'reject' | 'delete'
    ids?: string[]
  }>(event)

  const action = body.action
  const ids = new Set(
    Array.isArray(body.ids)
      ? body.ids.map((s) => String(s || '').trim()).filter(Boolean)
      : []
  )
  if (!action || !['approve', 'reject', 'delete'].includes(action) || ids.size === 0) {
    throw createError({ statusCode: 400, statusMessage: '請先勾選至少一筆地點再執行批次操作。' })
  }

  const list = await readPoolSubmissions(event)
  const now = new Date().toISOString()
  let affected = 0

  const next =
    action === 'delete'
      ? list.filter((item) => {
          if (ids.has(item.id)) {
            affected += 1
            return false
          }
          return true
        })
      : list.map((item) => {
          if (!ids.has(item.id)) return item
          affected += 1
          return {
            ...item,
            status: action === 'approve' ? ('approved' as const) : ('rejected' as const),
            updatedAt: now,
            reviewedAt: now,
            reviewedBy: actor.email
          }
        })

  await writePoolSubmissions(event, next)
  return { ok: true, action, affected }
})
