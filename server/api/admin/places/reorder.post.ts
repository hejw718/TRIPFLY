import { requireAdminAuth } from '~/server/utils/adminAuth'
import { readPoolSubmissions, writePoolSubmissions } from '~/server/utils/poolSubmissionsStore'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'

export default defineEventHandler(async (event) => {
  await requireAdminAuth(event)
  const body = await readBodyOrEmpty<{ ids?: string[] }>(event)
  const ids = Array.isArray(body.ids)
    ? body.ids.map((s) => String(s || '').trim()).filter(Boolean)
    : []
  if (ids.length === 0) {
    throw createError({ statusCode: 400, statusMessage: '排序資料不可為空。' })
  }

  const list = await readPoolSubmissions(event)
  const byId = new Map(list.map((item) => [item.id, item]))
  const reordered = ids
    .map((id) => byId.get(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
  const seen = new Set(reordered.map((item) => item.id))
  const rest = list.filter((item) => !seen.has(item.id))

  await writePoolSubmissions(event, [...reordered, ...rest])
  return { ok: true, count: reordered.length + rest.length }
})
