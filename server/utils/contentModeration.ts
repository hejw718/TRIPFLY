import type { H3Event } from 'h3'
import { checkRateLimit } from '~/server/utils/rateLimit'

// 不雅字詞、色情、博弈與常見垃圾廣告關鍵字（統一比對正規化後的小寫字串）
const BLOCKED_KEYWORDS: string[] = [
  // 中文不雅與人身攻擊
  '幹你娘', '操你媽', '操你妈', '他媽的', '他妈的', '去死吧', '智障', '白癡', '白痴',
  '垃圾網站', '神經病', '靠北', '靠腰', '媽的', '妈的', '賤人', '贱人', '婊子', '王八蛋',
  // 色情與成人廣告
  '約炮', '约炮', '援交', '裸聊', '情色', '色情', 'AV女優', '無碼', '无码', '一夜情',
  '成人影片', '外送茶', '喝茶約妹', '性交易', '招嫖',
  // 博弈、詐騙與垃圾導流
  '娛樂城', '娱乐城', '現金網', '现金网', '百家樂', '百家乐', '六合彩', '運彩代操',
  '出金穩定', '穩賺不賠', '稳赚不赔', '飆股', '飙股', '免費領飆股', '代辦貸款', '代办贷款',
  '信用貸款', '小額借貸', '高薪兼職', '在家賺錢', '加賴領取', '加line領', '投資群組',
  // 英文不雅與垃圾關鍵字
  'fuck', 'shit', 'bitch', 'asshole', 'cunt', 'motherfucker', 'porn', 'xxx',
  'casino', 'gambling', 'viagra', 'cialis', 'escort', 'onlyfans', 'crypto scam',
  // 廣告／詐騙導流（發布內容與暱稱共用）
  '加賴', '加line', 'lineid', '賴id', 'telegram', 'whatsapp', '微信號', '加微信',
  '保證獲利', '保證賺錢', '穩賺', '被動收入', '月入十萬', '日入過萬', '兼職賺錢',
  '刷單', '代購加賴', '私訊我', '私我領', '免費領取', '限時優惠加', '點擊連結',
  '投資老師', '帶單', '跟單', '虛擬貨幣投資', 'usdt', '博彩', '賭場', '下注',
  '貸款免審', '快速放款', '借錢找我', '徵人加賴', '工作加賴', '色情網站',
]

// 偵測網址或刻意偽裝的聯絡導流（避免垃圾廣告灌進公開標題或心得）
const URL_LIKE_PATTERN = /(https?:\/\/|www\.|\.[a-z]{2,4}\/\S+|line\.me\/|t\.me\/|bit\.ly\/|wa\.me\/|discord\.gg\/|instagram\.com\/|facebook\.com\/|threads\.net\/@)/i
// 台灣手機號碼與明顯聯絡方式導流
const CONTACT_PATTERN = /(09\d{2}[-\s]?\d{3}[-\s]?\d{3}|\+886\s?9\d{2})/

function normalizeForModeration(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\-_.*·•,，。!！?？/\\|'"`~@#$%^&()+=[\]{}<>:;：；]/g, '')
}

export interface ModerationCheckResult {
  ok: boolean
  reason?: string
}

export function checkPublicTextModeration(
  fields: Array<{ label: string; value: string; maxLength: number }>,
): ModerationCheckResult {
  for (const field of fields) {
    const raw = (field.value || '').trim()
    if (!raw) continue

    if (raw.length > field.maxLength) {
      return {
        ok: false,
        reason: `「${field.label}」字數請控制在 ${field.maxLength} 字以內。`,
      }
    }

    if (URL_LIKE_PATTERN.test(raw) || CONTACT_PATTERN.test(raw)) {
      return {
        ok: false,
        reason: `「${field.label}」不可包含外部網址、社群導流連結或聯絡方式，請移除後再公開分享。`,
      }
    }

    const normalized = normalizeForModeration(raw)
    for (const kw of BLOCKED_KEYWORDS) {
      const normalizedKw = normalizeForModeration(kw)
      if (normalizedKw && normalized.includes(normalizedKw)) {
        return {
          ok: false,
          reason: `「${field.label}」包含不適當字詞或廣告內容，請修改後再公開分享。`,
        }
      }
    }
  }

  return { ok: true }
}

/**
 * 檢查並清理外部網址，只允許 http: 與 https: 協議，阻擋 javascript: / data: 等危險協議
 */
export function sanitizeHttpUrl(raw?: string): string | undefined {
  const trimmed = (raw || '').trim()
  if (!trimmed) return undefined
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const u = new URL(withProto)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return undefined
    if (u.hostname.length < 3 || !u.hostname.includes('.')) return undefined
    return u.toString()
  } catch {
    return undefined
  }
}

/**
 * 輕量防洗版頻率限制（同一 IP 在時間窗內限制請求次數）。
 * 計數在執行個體記憶體（見 server/utils/rateLimit.ts）；Cloudflare 上沒有掛 Nitro storage，
 * 以前寫 useStorage('data') 其實也只是記憶體。
 */
export async function checkSimpleRateLimit(
  event: H3Event,
  bucket: string,
  maxRequests: number,
  windowMs: number,
): Promise<boolean> {
  return checkRateLimit(event, bucket, maxRequests, windowMs)
}

// 冒充站方／管理員的暱稱
const RESERVED_NICKNAMES = ['直直走', '走順路', 'smoothway', '官方', '管理員', '站方', '客服', 'admin', 'official']

// 站方作者白名單（使用者 2026-12-23 定案「直直走小隊」；舊名保留給已公開的篇）。
// 只有站方上稿／管理員路徑（allowReserved）能用，且必須完全一致，
// 不因為放行就讓「官方客服」「admin」這類冒充名也過。
export const OFFICIAL_AUTHOR_NAMES = ['直直走小隊', '直直走編輯部']

/** 暱稱專用檢查：髒話、廣告、導流、冒充站方都擋下，不給發布 */
export function checkNicknameModeration(
  nickname: string,
  options: { allowReserved?: boolean } = {},
): ModerationCheckResult {
  const base = checkPublicTextModeration([
    { label: '作者署名', value: nickname, maxLength: 20 },
  ])
  if (!base.ok) return base
  const normalized = normalizeForModeration(nickname)
  // 管理員把篇標成站方上稿時才可用白名單站方名稱（完全一致才放行）
  if (
    options.allowReserved &&
    OFFICIAL_AUTHOR_NAMES.some((name) => normalizeForModeration(name) === normalized)
  ) {
    return { ok: true }
  }
  for (const reserved of RESERVED_NICKNAMES) {
    if (normalized.includes(normalizeForModeration(reserved))) {
      return { ok: false, reason: '這個暱稱容易讓人誤認是站方，請換一個暱稱再公開分享。' }
    }
  }
  return { ok: true }
}

const SKIP_TEXT_KEYS = new Set([
  'url', 'href', 'link', 'googleMapsUrl', 'image', 'imageUrl', 'heroImage',
  'affiliateUrl', 'bookingUrl', 'id', 'slug', 'cityId', 'placeIds', 'editKey',
  'sourcePlannerId', 'previousPlannerIds', 'formerIds', 'ownerUserId', 'heroGradient', 'color', 'icon',
])

/**
 * 遞迴收集發布 payload 裡所有使用者文字（標題、暱稱、心得、站名、備註、
 * 自訂地點、標籤…），跳過網址／id 類欄位，避免廣告藏在沒檢查到的欄位。
 */
export function collectPublishTextFields(
  value: unknown,
  label = '行程內容',
  depth = 0,
  out: Array<{ label: string; value: string; maxLength: number }> = [],
): Array<{ label: string; value: string; maxLength: number }> {
  if (out.length >= 400 || depth > 6) return out
  if (typeof value === 'string') {
    if (value.trim()) out.push({ label, value, maxLength: 500 })
    return out
  }
  if (Array.isArray(value)) {
    for (const item of value.slice(0, 60)) collectPublishTextFields(item, label, depth + 1, out)
    return out
  }
  if (value && typeof value === 'object') {
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      if (SKIP_TEXT_KEYS.has(key)) continue
      collectPublishTextFields(v, label, depth + 1, out)
    }
  }
  return out
}
