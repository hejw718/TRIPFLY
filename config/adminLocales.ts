/**
 * 後台語系清單（全站唯一來源）。
 * 後台表單與列表展開檢視皆依此陣列自動產生各語系欄位；
 * 未來新增語系（如 en、ja）只需在此新增一筆即可。
 */
export interface AdminLocaleDef {
  code: string
  label: string
  shortLabel: string
  isDefault?: boolean
}

export const ADMIN_LOCALES: readonly AdminLocaleDef[] = [
  {
    code: 'zh-TW',
    label: '繁體中文',
    shortLabel: '繁中',
    isDefault: true
  }
] as const

export const DEFAULT_ADMIN_LOCALE =
  ADMIN_LOCALES.find((l) => l.isDefault)?.code || ADMIN_LOCALES[0]!.code

export type LocalizedText = Record<string, string>

export function normalizeLocalizedText(
  input: unknown,
  fallbackString = ''
): LocalizedText {
  const out: LocalizedText = {}
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    const rec = input as Record<string, unknown>
    for (const loc of ADMIN_LOCALES) {
      out[loc.code] = typeof rec[loc.code] === 'string' ? rec[loc.code] as string : ''
    }
    return out
  }
  const str = typeof input === 'string' ? input : fallbackString
  for (const loc of ADMIN_LOCALES) {
    out[loc.code] = loc.code === DEFAULT_ADMIN_LOCALE ? str : ''
  }
  return out
}

export function pickDefaultLocaleText(input: unknown): string {
  if (typeof input === 'string') return input
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    const rec = input as Record<string, unknown>
    const def = rec[DEFAULT_ADMIN_LOCALE]
    if (typeof def === 'string') return def
    for (const loc of ADMIN_LOCALES) {
      if (typeof rec[loc.code] === 'string' && rec[loc.code]) {
        return rec[loc.code] as string
      }
    }
  }
  return ''
}
