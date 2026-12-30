import { ADMIN_USER_FIELDS } from '~/config/adminSchema'
import { requireAdminAuth } from '~/server/utils/adminAuth'
import {
  toPublicAdminUser,
  updateAdminUser,
  type AdminRole
} from '~/server/utils/adminUsersStore'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'
import { validateAdminSchema } from '~/utils/adminValidation'

export default defineEventHandler(async (event) => {
  const actor = await requireAdminAuth(event, { requireAdminRole: true })
  const id = String(getRouterParam(event, 'id') || '').trim()
  if (!id) {
    throw createError({ statusCode: 400, statusMessage: '缺少帳號編號。' })
  }

  const body = await readBodyOrEmpty<Record<string, unknown>>(event)
  const hasPassword = typeof body.password === 'string' && body.password.length > 0

  const { valid, errors } = validateAdminSchema(ADMIN_USER_FIELDS, body, {
    password: hasPassword
  })
  if (!valid) {
    const firstMsg = Object.values(errors)[0] || '欄位格式有誤，請檢查後再送出。'
    throw createError({
      statusCode: 400,
      statusMessage: firstMsg,
      data: { errors }
    })
  }

  const updated = await updateAdminUser(
    event,
    id,
    {
      email: typeof body.email === 'string' ? body.email : undefined,
      name: typeof body.name === 'string' ? body.name : undefined,
      role: typeof body.role === 'string' ? (body.role as AdminRole) : undefined,
      password: hasPassword ? String(body.password) : undefined
    },
    actor.id
  )

  return { ok: true, user: toPublicAdminUser(updated) }
})
