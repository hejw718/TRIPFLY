import { sendRedirect, setHeader } from 'h3'
import {
  buildShortLinkRedirectPath,
  getShortLink,
  recordShortLinkClick
} from '~/server/utils/shortLinkStore'

export default defineEventHandler(async (event) => {
  const code = String(getRouterParam(event, 'code') || '').trim().toLowerCase()
  setHeader(event, 'Cache-Control', 'no-store')

  const record = await getShortLink(code, event)
  if (!record) {
    return sendRedirect(event, '/', 302)
  }

  // 在 Cloudflare Workers 上用 waitUntil 非阻塞記點擊，避免拖慢跳轉速度
  const clickTask = recordShortLinkClick(record.code, event).catch(() => {})
  const cfCtx = (event.context as { cloudflare?: { context?: { waitUntil?: (p: Promise<unknown>) => void } } })
    ?.cloudflare?.context
  if (cfCtx?.waitUntil) {
    cfCtx.waitUntil(clickTask)
  } else {
    await clickTask
  }

  return sendRedirect(event, buildShortLinkRedirectPath(record), 302)
})
