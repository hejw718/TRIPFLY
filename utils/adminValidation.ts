import {
  ADMIN_LOCALES,
  DEFAULT_ADMIN_LOCALE,
  normalizeLocalizedText,
  pickDefaultLocaleText
} from '~/config/adminLocales'
import {
  ADMIN_UPLOAD_LIMITS,
  type AdminFieldDef
} from '~/config/adminSchema'

export type FieldErrorMap = Record<string, string>

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * 依集中式欄位定義驗證單一欄位（前後端共用）。
 * 回傳錯誤訊息（繁體中文、明確告知如何修正），通過回傳 null。
 */
export function validateAdminField(
  field: AdminFieldDef,
  value: unknown,
  opts?: { requiredOverride?: boolean }
): string | null {
  const isRequired = opts?.requiredOverride ?? Boolean(field.required)

  if (field.type === 'switch') return null

  if (field.multilingual) {
    const map = normalizeLocalizedText(value)
    for (const loc of ADMIN_LOCALES) {
      const text = (map[loc.code] || '').trim()
      if (isRequired && loc.code === DEFAULT_ADMIN_LOCALE && !text) {
        return `請填寫「${field.label}（${loc.label}）」。`
      }
      if (field.maxLength && text.length > field.maxLength) {
        return `「${field.label}（${loc.label}）」不可超過 ${field.maxLength} 字，請精簡內容。`
      }
    }
    return null
  }

  const text = typeof value === 'string' ? value.trim() : ''

  if (isRequired && !text) {
    return `請填寫「${field.label}」。`
  }
  if (!text) return null

  if (field.minLength && text.length < field.minLength) {
    return `「${field.label}」至少需要 ${field.minLength} 個字元，請補充後再送出。`
  }
  if (field.maxLength && text.length > field.maxLength) {
    return `「${field.label}」不可超過 ${field.maxLength} 字，請精簡後再送出。`
  }

  if (field.type === 'email' && !EMAIL_RE.test(text)) {
    return '電子信箱格式不正確，請檢查是否包含 @ 與網域名稱。'
  }

  if (field.type === 'url') {
    if (!/^https?:\/\//i.test(text)) {
      return '網址請以 https:// 開頭，請重新確認。'
    }
    try {
      const parsed = new URL(text)
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return '網址格式不正確，請貼上完整的 https:// 連結。'
      }
    } catch {
      return '網址格式不正確，請貼上完整的 https:// 連結。'
    }
  }

  if (field.type === 'select' && field.options && field.options.length > 0) {
    const allowed = new Set(field.options.map((o) => o.value))
    if (!allowed.has(text)) {
      return `「${field.label}」選項無效，請重新選擇。`
    }
  }

  if (field.type === 'image') {
    const ok =
      text.startsWith('/') ||
      /^https:\/\//i.test(text) ||
      /^data:image\/(jpeg|png|webp|svg\+xml);base64,/i.test(text)
    if (!ok) {
      return '圖片來源格式不正確，請重新上傳或選擇站內圖片。'
    }
  }

  return null
}

/** 驗證一整組欄位表單，回傳 { valid, errors } */
export function validateAdminSchema(
  schema: Record<string, AdminFieldDef>,
  payload: Record<string, unknown>,
  requiredOverrides?: Record<string, boolean>
): { valid: boolean; errors: FieldErrorMap } {
  const errors: FieldErrorMap = {}
  for (const [key, def] of Object.entries(schema)) {
    const err = validateAdminField(def, payload[key], {
      requiredOverride: requiredOverrides?.[key]
    })
    if (err) errors[key] = err
  }
  return { valid: Object.keys(errors).length === 0, errors }
}

/** 驗證上傳圖片檔案的格式與大小（前後端共用，上限 5MB，JPG/PNG/WebP/SVG） */
export function validateUploadImageMeta(meta: {
  mimeType?: string
  sizeBytes: number
  fileName?: string
}): string | null {
  if (!Number.isFinite(meta.sizeBytes) || meta.sizeBytes <= 0) {
    return '圖片檔案內容為空，請重新選擇圖片。'
  }
  if (meta.sizeBytes > ADMIN_UPLOAD_LIMITS.maxBytes) {
    return `圖片超過 ${ADMIN_UPLOAD_LIMITS.maxLabel}，請縮小後再上傳。`
  }

  const mime = (meta.mimeType || '').toLowerCase().trim()
  const ext = (meta.fileName || '').toLowerCase().match(/\.[a-z0-9]+$/)?.[0] || ''

  const mimeOk = mime ? ADMIN_UPLOAD_LIMITS.allowedMimeTypes.includes(mime) : false
  const extOk = ext ? ADMIN_UPLOAD_LIMITS.allowedExtensions.includes(ext) : false

  if (!mimeOk && !extOk) {
    return '僅支援 JPG、PNG、WebP 或 SVG 格式的圖片，請轉換格式後再上傳。'
  }
  return null
}

/** 計算目前輸入文字字數（支援多語或純文字） */
export function countFieldChars(value: unknown, localeCode = DEFAULT_ADMIN_LOCALE): number {
  if (typeof value === 'string') return value.length
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const v = (value as Record<string, unknown>)[localeCode]
    return typeof v === 'string' ? v.length : 0
  }
  return 0
}

export { pickDefaultLocaleText }
