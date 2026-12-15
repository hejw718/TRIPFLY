import { defineEventHandler } from 'h3'
import type { CityId } from '~/types/travel'
import { enforceRateLimit } from '~/server/utils/rateLimit'
import { readBodyOrEmpty } from '~/server/utils/readBodyOrEmpty'

export interface ParsedInspirationItem {
  name: string
  note?: string
  sourceUrl?: string
  lat?: number
  lng?: number
  located: boolean
  displayAddress?: string
}

const ALLOWED_IG_HOST_RE = /^(www\.|m\.)?instagram\.com$/i
const IG_URL_RE = /https?:\/\/(?:www\.|m\.)?instagram\.com\/(?:p|reel|reels|tv)\/[A-Za-z0-9_-]+[^\s]*/gi

// 嘗試抓取公開 IG 貼文的 og:title / description（嚴格限定 instagram.com 白名單）
async function fetchPublicIgCaption(rawUrl: string): Promise<string> {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'https:' || !ALLOWED_IG_HOST_RE.test(parsed.hostname)) {
      return ''
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4500)
    const res = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
        'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8',
      },
    })
    clearTimeout(timer)
    if (!res.ok) return ''
    const html = (await res.text()).slice(0, 60000)
    const ogDesc =
      html.match(/property=["']og:description["'][^>]*content=["']([^"']+)["']/i)?.[1] ||
      html.match(/content=["']([^"']+)["'][^>]*property=["']og:description["']/i)?.[1] ||
      html.match(/name=["']description["'][^>]*content=["']([^"']+)["']/i)?.[1] ||
      ''
    const ogTitle =
      html.match(/property=["']og:title["'][^>]*content=["']([^"']+)["']/i)?.[1] ||
      ''

    const decodeEntities = (s: string) =>
      s
        .replace(/&quot;/g, '"')
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&amp;/g, '&')
        .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))

    const combined = [decodeEntities(ogDesc), decodeEntities(ogTitle)]
      .map((s) => s.trim())
      .filter(Boolean)
      .join('\n')

    // 過濾掉未登入時的通用標題
    if (!combined || /^Instagram$/i.test(combined) || /Login\s*•\s*Instagram/i.test(combined)) {
      return ''
    }
    // 去掉常見的 "1,234 likes, 56 comments - author on Date: \"...\"" 前綴
    const quotedMatch = combined.match(/:\s*[""「]([\s\S]+)[""」]/)
    return (quotedMatch?.[1] || combined).trim()
  } catch {
    return ''
  }
}

// 從複製來的 IG 文案／多行清單拆解出地點名稱與備註
function extractCandidatesFromText(
  rawText: string,
  defaultSourceUrl?: string,
): Array<{ name: string; note?: string; sourceUrl?: string }> {
  const results: Array<{ name: string; note?: string; sourceUrl?: string }> = []
  const seen = new Set<string>()

  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)

  for (const rawLine of lines) {
    // 忽略純網址行、純 hashtag 行、太短的分隔線或明顯純敘述廢話
    if (/^https?:\/\//i.test(rawLine)) continue
    const withoutHashtags = rawLine
      .replace(/#[^\s#]+/g, '')
      .replace(/@[A-Za-z0-9._]+/g, '')
      .replace(/https?:\/\/[^\s]+/gi, '')
      .trim()
    if (!withoutHashtags || withoutHashtags.length < 2) continue
    if (/^(day\s*\d+|第\s*\d+\s*天|追蹤|收藏|按讚|留言|分享|IG|ig|更多|攻略|懶人包|總結)[:：!\s]*$/i.test(withoutHashtags)) {
      continue
    }

    // 去掉開頭編號、項目符號與常見地點 emoji
    const cleaned = withoutHashtags
      .replace(/^[\d①②③④⑤⑥⑦⑧⑨⑩]+[.)、．\s-]+/, '')
      .replace(/^[📍📌🏠🍽️🍜☕️🛍️✨🔥⭐️⭐✅☑️▶️▸•·\-–—▪▫◆◇★☆]+\s*/u, '')
      .replace(/^\d{1,2}:\d{2}\s*[-–~]\s*\d{1,2}:\d{2}\s*/, '')
      .replace(/^\d{1,2}:\d{2}\s+/, '')
      .trim()

    if (!cleaned || cleaned.length < 2) continue

    // 拆出「店名」與「備註」（支援 括號、冒號、破折號、｜）
    let name = cleaned
    let note = ''

    const sepMatch = cleaned.match(/^([^｜|：:—–\-（(]{2,36})\s*(?:[｜|：:—–\-]\s*(.+)|[（(]([^）)]+)[）)]\s*(.*))$/)
    if (sepMatch) {
      name = sepMatch[1].trim()
      note = [sepMatch[2], sepMatch[3], sepMatch[4]].filter(Boolean).join(' · ').trim()
    }

    // 若拆完還是超長一整段心得（> 45 字且沒有明確地標前綴），跳過避免誤收成景點
    if (name.length > 45) {
      // 嘗試只抓句中「📍xxx」格式
      const pinMatches = rawLine.match(/📍\s*([^\s📍,，。!！?？]+)/gu)
      if (pinMatches && pinMatches.length > 0) {
        for (const pm of pinMatches) {
          const pinName = pm.replace(/^📍\s*/u, '').trim()
          if (pinName.length >= 2 && !seen.has(pinName.toLowerCase())) {
            seen.add(pinName.toLowerCase())
            results.push({ name: pinName, sourceUrl: defaultSourceUrl })
          }
        }
      }
      continue
    }

    name = name.replace(/[。！!？?,，]+$/, '').trim()
    if (name.length < 2 || seen.has(name.toLowerCase())) continue
    seen.add(name.toLowerCase())
    results.push({
      name,
      note: note || undefined,
      sourceUrl: defaultSourceUrl,
    })

    if (results.length >= 12) break
  }

  return results
}

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'parse-ig', 10, 60 * 1000)
  const body = await readBodyOrEmpty<{
    text?: string
    cityId?: CityId
    customCity?: string
  }>(event)

  const rawText = String(body.text || '').trim().slice(0, 6000)
  const cityId = (body.cityId || 'busan') as CityId
  const customCity = String(body.customCity || '').trim()

  if (!rawText) {
    return { items: [] as ParsedInspirationItem[], igFetchBlocked: false }
  }

  // 1. 檢查是否貼了 IG 連結，嘗試抓取公開貼文摘要
  const igUrls = Array.from(new Set(rawText.match(IG_URL_RE) || [])).slice(0, 4)
  let combinedText = rawText
  let igFetchBlocked = false

  if (igUrls.length > 0) {
    const captions = await Promise.all(igUrls.map((u) => fetchPublicIgCaption(u)))
    const fetchedAny = captions.some((c) => c.length > 0)
    if (!fetchedAny) {
      igFetchBlocked = true
    } else {
      combinedText = `${rawText}\n${captions.filter(Boolean).join('\n')}`
    }
  }

  // 2. 拆解出地點候選清單
  const rawCandidates = extractCandidatesFromText(combinedText, igUrls[0])

  // 3. 逐筆呼叫站內 /api/geocode 補座標（最多 10 筆，避免逾時）
  const limited = rawCandidates.slice(0, 10)
  const items: ParsedInspirationItem[] = await Promise.all(
    limited.map(async (cand) => {
      try {
        const geo = await $fetch<{
          found?: boolean
          lat?: number
          lng?: number
          displayName?: string
        }>('/api/geocode', {
          query: {
            q: cand.name,
            city: cityId,
            customCity,
            limit: 1,
          },
        })
        if (geo?.found && typeof geo.lat === 'number' && typeof geo.lng === 'number') {
          return {
            name: cand.name,
            note: cand.note,
            sourceUrl: cand.sourceUrl,
            lat: geo.lat,
            lng: geo.lng,
            located: true,
            displayAddress: geo.displayName,
          }
        }
      } catch {
        // 找不到座標仍保留為待補定位項目
      }
      return {
        name: cand.name,
        note: cand.note,
        sourceUrl: cand.sourceUrl,
        located: false,
      }
    }),
  )

  return {
    items,
    igUrlsCount: igUrls.length,
    igFetchBlocked: igFetchBlocked && items.length === 0,
  }
})
