import { setHeader } from 'h3'
import { readAdminMedia } from '~/server/utils/adminMediaStore'

export default defineEventHandler(async (event) => {
  const id = String(getRouterParam(event, 'id') || '').trim()
  const asset = await readAdminMedia(event, id)
  if (!asset) {
    throw createError({ statusCode: 404, statusMessage: '找不到指定的圖片。' })
  }

  setHeader(event, 'Content-Type', asset.mimeType || 'application/octet-stream')
  setHeader(event, 'Cache-Control', 'public, max-age=31536000, immutable')
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  if (asset.mimeType === 'image/svg+xml') {
    setHeader(event, 'Content-Security-Policy', "sandbox; default-src 'none'")
  }
  return Buffer.from(asset.base64, 'base64')
})
