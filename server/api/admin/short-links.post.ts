import { createError } from 'h3'
import { requireAdminAuth } from '~/server/utils/adminAuth'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'
import { upsertShortLink, type CreateShortLinkInput } from '~/server/utils/shortLinkStore'

export default defineEventHandler(async (event) => {
  await requireAdminAuth(event)
  const body = await readBodyOrEmpty<Partial<CreateShortLinkInput>>(event)
  const res = await upsertShortLink(
    {
      code: body.code,
      targetPath: String(body.targetPath || ''),
      label: body.label,
      utmSource: body.utmSource,
      utmMedium: body.utmMedium,
      utmCampaign: body.utmCampaign
    },
    event
  )
  if (!res.ok) {
    throw createError({ statusCode: 400, statusMessage: res.message })
  }
  return { item: res.record }
})
