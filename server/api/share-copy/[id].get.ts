import { createError, defineEventHandler, getRouterParam, setResponseHeader } from 'h3'
import { getShareCopySnapshot } from '~/server/utils/shareCopyStore'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  setResponseHeader(event, 'Cache-Control', 'no-store')

  const id = String(getRouterParam(event, 'id') || '').trim()
  const res = await getShareCopySnapshot(id, event)
  if (res.status !== 'ok') {
    throw createError({ statusCode: 410, statusMessage: '這份分享連結已過期' })
  }

  return {
    id: res.record.id,
    createdAt: res.record.createdAt,
    expiresAt: res.record.expiresAt,
    plan: res.record.plan,
    ...(res.record.note ? { note: res.record.note } : {}),
    ...(res.record.diff ? { diff: res.record.diff } : {})
  }
})
