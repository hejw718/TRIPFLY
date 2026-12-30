import { normalizeLocalizedText } from '~/config/adminLocales'
import { SITE_SETTINGS_FIELDS } from '~/config/adminSchema'
import { requireAdminAuth } from '~/server/utils/adminAuth'
import { readSiteSettings, writeSiteSettings } from '~/server/utils/adminSettingsStore'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'
import { validateAdminSchema } from '~/utils/adminValidation'

export default defineEventHandler(async (event) => {
  const actor = await requireAdminAuth(event)
  const body = await readBodyOrEmpty<Record<string, unknown>>(event)

  const { valid, errors } = validateAdminSchema(SITE_SETTINGS_FIELDS, body)
  if (!valid) {
    const firstMsg = Object.values(errors)[0] || '網站設定欄位有誤，請檢查後再儲存。'
    throw createError({
      statusCode: 400,
      statusMessage: firstMsg,
      data: { errors }
    })
  }

  const current = await readSiteSettings(event)
  const updated = await writeSiteSettings(event, {
    contactEmail: String(body.contactEmail || current.contactEmail).trim(),
    threadsHandle: String(body.threadsHandle ?? current.threadsHandle).trim(),
    affiliateDisclosure: normalizeLocalizedText(body.affiliateDisclosure),
    seoTitle: normalizeLocalizedText(body.seoTitle),
    seoDescription: normalizeLocalizedText(body.seoDescription),
    seoOgImage: String(body.seoOgImage ?? current.seoOgImage).trim(),
    updatedAt: new Date().toISOString(),
    updatedBy: actor.email
  })

  return { ok: true, settings: updated }
})
