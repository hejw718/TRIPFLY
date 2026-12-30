import { beforeEach, describe, expect, it } from 'vitest'
import { ADMIN_USER_FIELDS, PLACE_FIELDS, SITE_SETTINGS_FIELDS } from '~/config/adminSchema'
import {
  __resetLoginRateLimitsForTests,
  checkLoginRateLimit,
  createAdminSessionToken,
  recordLoginFailure,
  verifyAdminSessionToken
} from '~/server/utils/adminAuth'
import {
  __resetAdminMediaForTests,
  readAdminMedia,
  saveAdminMedia
} from '~/server/utils/adminMediaStore'
import {
  __resetSiteSettingsForTests,
  readSiteSettings,
  writeSiteSettings
} from '~/server/utils/adminSettingsStore'
import {
  __resetAdminUsersForTests,
  createAdminUser,
  deleteAdminUser,
  updateAdminUser,
  verifyAdminPassword
} from '~/server/utils/adminUsersStore'
import { validateAdminSchema, validateUploadImageMeta } from '~/utils/adminValidation'

describe('Admin CMS security, validation, upload & live sync', () => {
  beforeEach(() => {
    __resetAdminUsersForTests()
    __resetLoginRateLimitsForTests()
    __resetSiteSettingsForTests()
    __resetAdminMediaForTests()
  })

  it('hashes passwords with scrypt + salt and invalidates old tokens on password change', async () => {
    const admin = await createAdminUser(undefined, {
      email: 'boss@example.com',
      name: '站長',
      role: 'admin',
      password: 'StrongPassword123!'
    })

    expect(admin.passwordHash).not.toContain('StrongPassword123!')
    expect(verifyAdminPassword('StrongPassword123!', admin.passwordSalt, admin.passwordHash)).toBe(true)
    expect(verifyAdminPassword('WrongPassword123!', admin.passwordSalt, admin.passwordHash)).toBe(false)

    const { token: oldToken } = createAdminSessionToken(admin, false)
    const verifiedBefore = await verifyAdminSessionToken(oldToken)
    expect(verifiedBefore?.email).toBe('boss@example.com')

    await updateAdminUser(undefined, admin.id, { password: 'NewStrongPassword456!' })
    const verifiedAfter = await verifyAdminSessionToken(oldToken)
    expect(verifiedAfter).toBeNull()
  })

  it('prevents deleting self or changing own role', async () => {
    const admin = await createAdminUser(undefined, {
      email: 'boss@example.com',
      name: '站長',
      role: 'admin',
      password: 'StrongPassword123!'
    })

    await expect(deleteAdminUser(undefined, admin.id, admin.id)).rejects.toThrow()
    await expect(
      updateAdminUser(undefined, admin.id, { role: 'editor' }, admin.id)
    ).rejects.toThrow()
  })

  it('enforces login rate limits: 10 failures per IP and 30 per account within 15 minutes', () => {
    const now = Date.now()
    for (let i = 0; i < 10; i++) {
      expect(checkLoginRateLimit('1.2.3.4', `user${i}@example.com`, now)).toBeNull()
      recordLoginFailure('1.2.3.4', `user${i}@example.com`, now)
    }
    expect(checkLoginRateLimit('1.2.3.4', 'fresh@example.com', now)).toContain('15 分鐘')

    __resetLoginRateLimitsForTests()
    for (let i = 0; i < 30; i++) {
      const ip = `10.0.0.${i}`
      expect(checkLoginRateLimit(ip, 'target@example.com', now)).toBeNull()
      recordLoginFailure(ip, 'target@example.com', now)
    }
    expect(checkLoginRateLimit('10.0.1.1', 'target@example.com', now)).toContain('15 分鐘')
  })

  it('validates centralized schema fields with clear Traditional Chinese errors', () => {
    const userRes = validateAdminSchema(
      ADMIN_USER_FIELDS,
      { email: 'bad-email', name: '', role: 'admin', password: 'short' },
      { password: true }
    )
    expect(userRes.valid).toBe(false)
    expect(userRes.errors.email).toContain('電子信箱')
    expect(userRes.errors.name).toContain('請填寫')
    expect(userRes.errors.password).toContain('10')

    const placeRes = validateAdminSchema(PLACE_FIELDS, {
      citySlug: 'tokyo',
      name: { 'zh-TW': '超長店名'.repeat(20) },
      kind: 'meal',
      mapUrl: 'ftp://invalid',
      reason: { 'zh-TW': '' },
      status: 'approved'
    })
    expect(placeRes.valid).toBe(false)
    expect(placeRes.errors.name).toContain('不可超過')
    expect(placeRes.errors.mapUrl).toContain('https://')
    expect(placeRes.errors.reason).toContain('請填寫')
  })

  it('enforces upload format (JPG/PNG/WebP/SVG) and 5MB size limit', async () => {
    expect(
      validateUploadImageMeta({ mimeType: 'application/pdf', sizeBytes: 1024, fileName: 'a.pdf' })
    ).toContain('JPG、PNG、WebP 或 SVG')

    expect(
      validateUploadImageMeta({
        mimeType: 'image/png',
        sizeBytes: 5 * 1024 * 1024 + 1,
        fileName: 'big.png'
      })
    ).toContain('5MB')

    const saved = await saveAdminMedia(undefined, {
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      mimeType: 'image/svg+xml',
      fileName: 'icon.svg'
    })
    expect(saved.url).toMatch(/^\/api\/media\/img_/)
    const loaded = await readAdminMedia(undefined, saved.id)
    expect(loaded?.mimeType).toBe('image/svg+xml')
  })

  it('persists site settings and immediately serves updated content', async () => {
    const valid = validateAdminSchema(SITE_SETTINGS_FIELDS, {
      contactEmail: 'hello@smoothway.tw',
      threadsHandle: '@smoothwaytw',
      affiliateDisclosure: { 'zh-TW': '測試揭露文案' },
      seoTitle: { 'zh-TW': '新網站標題' },
      seoDescription: { 'zh-TW': '新網站描述' },
      seoOgImage: '/covers/itinerary/tokyo-asakusa.webp'
    })
    expect(valid.valid).toBe(true)

    await writeSiteSettings(undefined, {
      contactEmail: 'hello@smoothway.tw',
      threadsHandle: '@smoothwaytw',
      affiliateDisclosure: { 'zh-TW': '測試揭露文案' },
      seoTitle: { 'zh-TW': '新網站標題' },
      seoDescription: { 'zh-TW': '新網站描述' },
      seoOgImage: '/covers/itinerary/tokyo-asakusa.webp',
      updatedAt: new Date().toISOString()
    })

    const latest = await readSiteSettings(undefined)
    expect(latest.contactEmail).toBe('hello@smoothway.tw')
    expect(latest.seoTitle['zh-TW']).toBe('新網站標題')
  })
})
