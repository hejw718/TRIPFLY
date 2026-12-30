import { ADMIN_USER_FIELDS } from '~/config/adminSchema'
import { requireAdminAuth } from '~/server/utils/adminAuth'
import {
  createAdminUser,
  toPublicAdminUser,
  type AdminRole
} from '~/server/utils/adminUsersStore'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'
import { validateAdminSchema } from '~/utils/adminValidation'

export default defineEventHandler(async (event) => {
  await requireAdminAuth(event, { requireAdminRole: true })
  const body = await readBodyOrEmpty<Record<string, unknown>>(event)

  const { valid, errors } = validateAdminSchema(ADMIN_USER_FIELDS, body, {
    password: true
  })
  if (!valid) {
    const firstMsg = Object.values(errors)[0] || '欄位格式有誤，請檢查後再送出。'
    throw createError({
      statusCode: 400,
      statusMessage: firstMsg,
      data: { errors }
    })
  }

  const created = await createAdminUser(event, {
    email: String(body.email || ''),
    name: String(body.name || ''),
    role: String(body.role) as AdminRole,
    password: String(body.password || '')
  })

  return { ok: true, user: toPublicAdminUser(created) }
})
