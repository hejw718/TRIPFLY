import type { H3Event } from 'h3'
import { getCloudflareKv } from '~/server/utils/cloudflareKv'
import { normalizeLocalizedText, type LocalizedText } from '~/config/adminLocales'

export interface SiteSettingsRecord {
  contactEmail: string
  threadsHandle: string
  affiliateDisclosure: LocalizedText
  seoTitle: LocalizedText
  seoDescription: LocalizedText
  seoOgImage: string
  updatedAt: string
  updatedBy?: string
}

const SETTINGS_KV_KEY = 'admin:site-settings:v1'

export function defaultSiteSettings(): SiteSettingsRecord {
  return {
    contactEmail: 'smoothwaytw@gmail.com',
    threadsHandle: '@smoothwaytw',
    affiliateDisclosure: normalizeLocalizedText(
      '喜歡這份行程的話，透過連結訂購就是支持直直走繼續免費做下去，價格跟自己去買一樣。'
    ),
    seoTitle: normalizeLocalizedText('直直走 SmoothWay｜直直走，不回頭的自由行行程規劃'),
    seoDescription: normalizeLocalizedText(
      '免登入快速排行程、順路動線試算與實戰旅遊攻略，打造最省時的自由行規劃體驗。'
    ),
    seoOgImage: '/covers/itinerary/tokyo-asakusa.webp',
    updatedAt: ''
  }
}

let memorySettings: SiteSettingsRecord | null = null

export function __resetSiteSettingsForTests(): void {
  memorySettings = null
}

export async function readSiteSettings(event?: H3Event): Promise<SiteSettingsRecord> {
  const defaults = defaultSiteSettings()
  const kv = getCloudflareKv(event)
  if (kv) {
    const raw = (await kv.get(SETTINGS_KV_KEY, 'json')) as Partial<SiteSettingsRecord> | null
    if (raw && typeof raw === 'object') {
      return {
        ...defaults,
        ...raw,
        affiliateDisclosure: normalizeLocalizedText(
          raw.affiliateDisclosure,
          defaults.affiliateDisclosure['zh-TW']
        ),
        seoTitle: normalizeLocalizedText(raw.seoTitle, defaults.seoTitle['zh-TW']),
        seoDescription: normalizeLocalizedText(
          raw.seoDescription,
          defaults.seoDescription['zh-TW']
        )
      }
    }
    return defaults
  }
  return memorySettings ? { ...memorySettings } : defaults
}

export async function writeSiteSettings(
  event: H3Event | undefined,
  next: SiteSettingsRecord
): Promise<SiteSettingsRecord> {
  const kv = getCloudflareKv(event)
  if (kv) {
    await kv.put(SETTINGS_KV_KEY, JSON.stringify(next))
  } else {
    memorySettings = { ...next }
  }
  return next
}
