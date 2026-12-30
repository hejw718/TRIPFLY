import type { FaqItem, PublicItinerary } from '~/types/travel'

/**
 * 站方上稿：管理員用規劃器排好、照一般流程發布後，在後台把那篇標成站方上稿，
 * 再補 Pass 路線標記、說明與常見問題。這些欄位只能走管理員 API，
 * 投稿 payload 帶不進來（buildCommunityItinerary 逐欄組資料）。
 */

export const EDITORIAL_LIMITS = {
  authorBio: 600,
  coverUrl: 500,
  faqCount: 10,
  question: 80,
  answer: 600
} as const

export interface EditorialPatch {
  title?: string
  travelStyle?: string
  authorName?: string
  hidden?: boolean
  editorial?: boolean
  /** null＝取消 Pass 路線標記 */
  routeKind?: 'pass' | null
  /** null 或空字串＝清掉說明 */
  authorBio?: string | null
  /** 空陣列＝清掉，公開頁改回投稿預設的常見問題 */
  faqs?: FaqItem[]
  /** null 或空字串＝改回預設封面 */
  coverImageUrl?: string | null
}

/** 封面網址支援站內 /covers/itinerary/、/api/media/ 或 https://，不收帳密與過長網址 */
export function sanitizeCoverUrl(value: unknown): string | null | undefined {
  const text = String(value ?? '').trim()
  if (!text) return null
  if (text.length > EDITORIAL_LIMITS.coverUrl) return undefined
  if (text.startsWith('/covers/itinerary/') || text.startsWith('/api/media/')) {
    return text
  }
  try {
    const url = new URL(text)
    if (url.protocol !== 'https:' || url.username || url.password) return undefined
    return url.toString()
  } catch {
    return undefined
  }
}

function cleanBlock(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max)
}

/** 後台送來的修改只留認得的欄位、裁長度；不合法回 error 字串 */
export function sanitizeEditorialPatch(body: unknown): { patch: EditorialPatch; error?: string } {
  const raw = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const patch: EditorialPatch = {}

  if (typeof raw.title === 'string') {
    const title = raw.title.replace(/\s+/g, ' ').trim().slice(0, 60)
    if (!title) return { patch, error: '行程標題不可空白。' }
    patch.title = title
  }
  if (typeof raw.travelStyle === 'string') {
    patch.travelStyle = raw.travelStyle.replace(/\s+/g, ' ').trim().slice(0, 40)
  }
  if (typeof raw.authorName === 'string') {
    const authorName = raw.authorName.replace(/\s+/g, ' ').trim().slice(0, 20)
    if (!authorName) return { patch, error: '暱稱不可空白。' }
    patch.authorName = authorName
  }
  if (typeof raw.hidden === 'boolean') patch.hidden = raw.hidden
  if (typeof raw.editorial === 'boolean') patch.editorial = raw.editorial
  if (raw.routeKind === 'pass' || raw.routeKind === null) patch.routeKind = raw.routeKind
  else if (raw.routeKind !== undefined) return { patch, error: '路線類型只能是 Pass 路線或不標。' }

  if (raw.authorBio === null || typeof raw.authorBio === 'string') {
    patch.authorBio = cleanBlock(raw.authorBio, EDITORIAL_LIMITS.authorBio) || null
  }
  if (raw.faqs !== undefined) {
    if (!Array.isArray(raw.faqs)) return { patch, error: '常見問題格式不對。' }
    if (raw.faqs.length > EDITORIAL_LIMITS.faqCount) {
      return { patch, error: `常見問題最多 ${EDITORIAL_LIMITS.faqCount} 題。` }
    }
    const faqs: FaqItem[] = []
    for (const item of raw.faqs) {
      const q = cleanBlock((item as FaqItem)?.question, EDITORIAL_LIMITS.question)
      const a = cleanBlock((item as FaqItem)?.answer, EDITORIAL_LIMITS.answer)
      if (!q && !a) continue
      if (!q || !a) return { patch, error: '每一題常見問題都要有問題和回答。' }
      faqs.push({ question: q, answer: a })
    }
    patch.faqs = faqs
  }
  if (raw.coverImageUrl !== undefined) {
    const cover = sanitizeCoverUrl(raw.coverImageUrl)
    if (cover === undefined) return { patch, error: '封面要貼 https:// 開頭的圖片網址。' }
    patch.coverImageUrl = cover
  }
  if (!Object.keys(patch).length) return { patch, error: '沒有要修改的內容。' }
  return { patch }
}

/** 套用到既有投稿：null／空值代表清掉欄位 */
export function applyEditorialPatch(item: PublicItinerary, patch: EditorialPatch): PublicItinerary {
  const next: PublicItinerary = { ...item }
  if (patch.title !== undefined) {
    const oldTitle = item.title
    next.title = patch.title
    if (oldTitle && next.seoTitle.includes(oldTitle)) {
      next.seoTitle = next.seoTitle.replace(oldTitle, patch.title)
    }
  }
  if (patch.travelStyle !== undefined) {
    next.travelStyle = patch.travelStyle
  }
  if (patch.authorName !== undefined) {
    // 發布時用暱稱產生的 SEO 標題、摘要、亮點、票券說明一起換掉，不然改名後舊暱稱還留在頁面上
    const from = item.authorName || ''
    const to = patch.authorName
    if (from && from !== to) {
      const swap = (text: string) => text.split(from).join(to)
      next.seoTitle = swap(next.seoTitle)
      next.seoDescription = swap(next.seoDescription)
      next.highlights = next.highlights.map(swap)
      next.recommendedPasses = next.recommendedPasses.map((p) => ({ ...p, reason: swap(p.reason) }))
    }
    next.authorName = to
  }
  if (patch.hidden !== undefined) next.hidden = patch.hidden
  if (patch.editorial !== undefined) {
    if (patch.editorial) next.editorial = true
    else delete next.editorial
  }
  if (patch.routeKind !== undefined) {
    if (patch.routeKind) next.routeKind = patch.routeKind
    else delete next.routeKind
  }
  if (patch.authorBio !== undefined) {
    if (patch.authorBio) next.authorBio = patch.authorBio
    else delete next.authorBio
  }
  if (patch.coverImageUrl !== undefined) {
    if (patch.coverImageUrl) next.coverImageUrl = patch.coverImageUrl
    else delete next.coverImageUrl
  }
  if (patch.faqs !== undefined) {
    next.faqs = patch.faqs.length ? patch.faqs : DEFAULT_COMMUNITY_FAQS
  }
  return next
}

export const DEFAULT_COMMUNITY_FAQS: FaqItem[] = [
  {
    question: '這份行程可以直接修改成我的版本嗎？',
    answer:
      '可以！點擊頁面上方標題旁的「複製到我的行程」，免登入即可自由增減景點、調整順序並重新計算移動時間。'
  }
]

/**
 * 重新發布時要保留的站方欄位：作者名、標記、說明、常見問題都留著，
 * 不然管理員改完行程重新發布一次，後台補的東西就不見了。
 */
export function carryEditorialFields(
  existing: PublicItinerary | undefined
): Partial<Pick<PublicItinerary, 'editorial' | 'routeKind' | 'authorBio' | 'authorName' | 'faqs' | 'coverImageUrl'>> {
  if (!existing) return {}
  const out: ReturnType<typeof carryEditorialFields> = {}
  if (existing.routeKind) out.routeKind = existing.routeKind
  if (existing.editorial) {
    out.editorial = true
    if (existing.authorName) out.authorName = existing.authorName
  }
  if (existing.authorBio) out.authorBio = existing.authorBio
  if (existing.coverImageUrl) out.coverImageUrl = existing.coverImageUrl
  // 投稿本身帶不進常見問題，跟預設不同的就是後台填的
  if (hasEditorialFaqs(existing.faqs)) out.faqs = existing.faqs
  return out
}

export function hasEditorialFaqs(faqs: FaqItem[] | undefined): boolean {
  if (!faqs?.length) return false
  return !(faqs.length === DEFAULT_COMMUNITY_FAQS.length &&
    faqs.every((f, i) => f.question === DEFAULT_COMMUNITY_FAQS[i].question))
}

/** 後台文字框格式：每題「Q：」一行、「A：」可多行，題目之間空一行 */
export function faqsToText(faqs: FaqItem[] | undefined): string {
  return (faqs || []).map((f) => `Q：${f.question}\nA：${f.answer}`).join('\n\n')
}

export function parseFaqText(text: string): FaqItem[] {
  const out: FaqItem[] = []
  let current: { q: string; a: string[] } | null = null
  const push = () => {
    if (current && (current.q || current.a.join('').trim())) {
      out.push({ question: current.q.trim(), answer: current.a.join('\n').trim() })
    }
  }
  for (const line of String(text || '').replace(/\r\n?/g, '\n').split('\n')) {
    const q = line.match(/^\s*Q\s*[：:]\s*(.*)$/i)
    const a = line.match(/^\s*A\s*[：:]\s*(.*)$/i)
    if (q) {
      push()
      current = { q: q[1], a: [] }
    } else if (a && current) {
      current.a.push(a[1])
    } else if (current && current.a.length) {
      current.a.push(line)
    }
  }
  push()
  return out
}
