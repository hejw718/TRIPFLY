import { createError } from 'h3'
import { requireAdminAuth } from '~/server/utils/adminAuth'
import { deleteShortLink } from '~/server/utils/shortLinkStore'

export default defineEventHandler(async (event) => {
  await requireAdminAuth(event)
  const code = String(getRouterParam(event, 'code') || '').trim()
  if (!code) {
    throw createError({ statusCode: 400, statusMessage: '缺少短碼' })
  }
  await deleteShortLink(code, event)
  return { ok: true }
})
