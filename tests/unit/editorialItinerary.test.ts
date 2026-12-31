import { describe, expect, it } from 'vitest'
import type { PublicItinerary } from '~/types/travel'
import { buildCommunityItinerary, type PublishPayload } from '~/utils/publishItinerary'
import { buildPlannerStateFromItinerary } from '~/utils/copyItinerary'
import {
  applyEditorialPatch,
  carryEditorialFields,
  DEFAULT_COMMUNITY_FAQS,
  faqsToText,
  hasEditorialFaqs,
  parseFaqText,
  sanitizeEditorialPatch
} from '~/utils/editorialItinerary'
import { makePlace } from './fixtures'

const NOW = new Date('2026-12-22T00:00:00Z')

function payload(extra: Record<string, unknown> = {}): PublishPayload {
  return {
    title: '釜山 Pass 24H 路線', authorName: '小走', cityId: 'busan', transportMode: 'transit',
    days: [{ dayNumber: 1, title: 'D1', placeIds: ['a'] }],
    customPlaces: [makePlace('a', 35.07, 129.01)],
    ...extra
  } as unknown as PublishPayload
}

describe('sanitizeEditorialPatch', () => {
  it('只留認得的欄位、裁長度', () => {
    const { patch, error } = sanitizeEditorialPatch({
      editorial: true, routeKind: 'pass', authorBio: '  依官網整理\r\n\r\n\r\n出發前再確認 ',
      faqs: [{ question: 'Q1', answer: 'A1' }, { question: '', answer: '' }],
      ownerUserId: 'hack', isCommunity: false, slug: 'x'
    })
    expect(error).toBeUndefined()
    expect(patch).toEqual({
      editorial: true, routeKind: 'pass', authorBio: '依官網整理\n\n出發前再確認',
      faqs: [{ question: 'Q1', answer: 'A1' }]
    })
  })

  it('不合法的值回錯誤', () => {
    expect(sanitizeEditorialPatch({ routeKind: 'daytrip' }).error).toBeTruthy()
    expect(sanitizeEditorialPatch({ faqs: [{ question: 'Q', answer: '' }] }).error).toBeTruthy()
    expect(sanitizeEditorialPatch({ faqs: Array.from({ length: 11 }, () => ({ question: 'q', answer: 'a' })) }).error).toBeTruthy()
    expect(sanitizeEditorialPatch({}).error).toBe('沒有要修改的內容。')
    expect(sanitizeEditorialPatch({ authorName: '   ' }).error).toBeTruthy()
  })

  it('null 代表清掉', () => {
    expect(sanitizeEditorialPatch({ routeKind: null, authorBio: null }).patch).toEqual({ routeKind: null, authorBio: null })
  })
})

describe('applyEditorialPatch', () => {
  const base = buildCommunityItinerary(payload(), NOW)

  it('設定再清掉', () => {
    const on = applyEditorialPatch(base, {
      editorial: true, routeKind: 'pass', authorName: '直直走小隊', authorBio: '說明',
      faqs: [{ question: 'Q', answer: 'A' }]
    })
    expect(on).toMatchObject({ editorial: true, routeKind: 'pass', authorName: '直直走小隊', authorBio: '說明' })
    expect(on.faqs).toEqual([{ question: 'Q', answer: 'A' }])
    const off = applyEditorialPatch(on, { editorial: false, routeKind: null, authorBio: null, faqs: [] })
    expect(off.editorial).toBeUndefined()
    expect(off.routeKind).toBeUndefined()
    expect(off.authorBio).toBeUndefined()
    expect(off.faqs).toEqual(DEFAULT_COMMUNITY_FAQS)
  })
})

describe('改署名時舊暱稱不留在頁面上', () => {
  it('SEO 標題、摘要、亮點一起換掉', () => {
    const first = buildCommunityItinerary(payload(), NOW)
    expect(JSON.stringify(first)).toContain('小走')
    const renamed = applyEditorialPatch(first, { editorial: true, authorName: '直直走小隊' })
    const { authorName: _a, ...rest } = renamed
    expect(JSON.stringify(rest)).not.toContain('小走')
    expect(renamed.seoTitle).toContain('直直走小隊')
  })
})

describe('重新發布保留站方欄位', () => {
  it('站方上稿的署名、Pass 標記、說明、常見問題都留著，發布者暱稱不會蓋掉署名', () => {
    const first = buildCommunityItinerary(payload(), NOW)
    const edited = applyEditorialPatch(first, {
      editorial: true, routeKind: 'pass', authorName: '直直走小隊', authorBio: '依官網整理',
      faqs: [{ question: 'Q', answer: 'A' }]
    })
    const again = buildCommunityItinerary(payload({ title: '改過的標題' }), NOW, edited)
    expect(again.slug).toBe(first.slug)
    expect(again.title).toBe('改過的標題')
    expect(again).toMatchObject({ editorial: true, routeKind: 'pass', authorName: '直直走小隊', authorBio: '依官網整理' })
    expect(again.faqs).toEqual([{ question: 'Q', answer: 'A' }])
    expect(again.seoTitle).toContain('直直走小隊')
    expect(again.seoTitle).not.toContain('小走')
  })

  it('管理員重新發布可改站方署名，一般發布者不行', () => {
    const first = buildCommunityItinerary(payload(), NOW)
    const edited = applyEditorialPatch(first, { editorial: true, authorName: '直直走編輯部' })
    const byAdmin = buildCommunityItinerary(payload({ authorName: '直直走小隊' }), NOW, edited, { canRenameEditorialAuthor: true })
    expect(byAdmin.authorName).toBe('直直走小隊')
    expect(byAdmin.seoTitle).toContain('直直走小隊')
    expect(JSON.stringify(byAdmin)).not.toContain('直直走編輯部')
    const byUser = buildCommunityItinerary(payload({ authorName: '冒充者' }), NOW, edited)
    expect(byUser.authorName).toBe('直直走編輯部')
  })

  it('一般投稿重新發布不會多出站方欄位', () => {
    const first = buildCommunityItinerary(payload(), NOW)
    const again = buildCommunityItinerary(payload({ authorName: '新暱稱' }), NOW, first)
    expect(again.editorial).toBeUndefined()
    expect(again.routeKind).toBeUndefined()
    expect(again.authorName).toBe('新暱稱')
    expect(again.faqs).toEqual(DEFAULT_COMMUNITY_FAQS)
    expect(carryEditorialFields(first)).toEqual({})
  })

  it('投稿 payload 夾帶站方欄位也帶不進去', () => {
    const out = buildCommunityItinerary(
      payload({ editorial: true, routeKind: 'pass', authorBio: '我是官方', faqs: [{ question: 'x', answer: 'y' }] }),
      NOW
    )
    expect(out.editorial).toBeUndefined()
    expect(out.routeKind).toBeUndefined()
    expect(out.authorBio).toBeUndefined()
    expect(out.faqs).toEqual(DEFAULT_COMMUNITY_FAQS)
  })
})

describe('複製站方上稿', () => {
  it('票券不預設成已購（旅人投稿才是作者買過的）', () => {
    const passes: PublicItinerary['recommendedPasses'] = [{ id: 'pass-busan-vbp', name: 'Visit Busan Pass', provider: 'KKday', tag: '', useDays: 'Day 1', priceText: 'NT$ 1,280 起', reason: '', url: '' }]
    const community: PublicItinerary = { ...buildCommunityItinerary(payload(), NOW), recommendedPasses: passes }
    expect(buildPlannerStateFromItinerary(community).ownedPassIds).toEqual(['pass-busan-vbp'])
    expect(buildPlannerStateFromItinerary({ ...community, editorial: true }).ownedPassIds).toBeUndefined()
  })
})

describe('常見問題文字格式', () => {
  it('來回轉換', () => {
    const faqs = [
      { question: '24H 和 48H 要買哪一種？', answer: '看你排幾天。\n第二行。' },
      { question: '什麼時候開始計時？', answer: '第一張免費票。' }
    ]
    expect(parseFaqText(faqsToText(faqs))).toEqual(faqs)
  })

  it('半形冒號、前後空白也認', () => {
    expect(parseFaqText(' q: 問題\n a: 回答 ')).toEqual([{ question: '問題', answer: '回答' }])
  })

  it('預設常見問題不算站方填的', () => {
    expect(hasEditorialFaqs(DEFAULT_COMMUNITY_FAQS)).toBe(false)
    expect(hasEditorialFaqs([{ question: 'Q', answer: 'A' }])).toBe(true)
    expect(hasEditorialFaqs([])).toBe(false)
  })
})

describe('後台自訂封面', () => {
  it('只收 https 網址，空字串＝改回預設', async () => {
    expect(sanitizeEditorialPatch({ coverImageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/A.jpg?width=1200' }).patch.coverImageUrl)
      .toBe('https://commons.wikimedia.org/wiki/Special:FilePath/A.jpg?width=1200')
    expect(sanitizeEditorialPatch({ coverImageUrl: '  ' }).patch.coverImageUrl).toBeNull()
    for (const bad of ['http://x.com/a.jpg', 'javascript:alert(1)', 'data:image/png;base64,AAA', 'https://u:p@x.com/a.jpg', `https://x.com/${'a'.repeat(600)}`, 'not a url']) {
      expect(sanitizeEditorialPatch({ coverImageUrl: bad }).error, bad).toBeTruthy()
    }
  })

  it('列表與攻略頁封面用站內白名單封面，清掉後回到預設；重新發布會保留', async () => {
    const { getItineraryCover } = await import('~/utils/itineraryCover')
    const first = buildCommunityItinerary(payload(), NOW)
    const fallback = getItineraryCover(first)
    const customCover = '/covers/itinerary/busan-sunset.webp'
    const withCover = applyEditorialPatch(first, { coverImageUrl: customCover })
    expect(getItineraryCover(withCover)).toBe(customCover)
    const again = buildCommunityItinerary(payload(), NOW, withCover)
    expect(again.coverImageUrl).toBe(customCover)
    const cleared = applyEditorialPatch(withCover, { coverImageUrl: null })
    expect(cleared.coverImageUrl).toBeUndefined()
    expect(getItineraryCover(cleared)).toBe(fallback)
  })

  it('投稿 payload 夾帶封面帶不進去', () => {
    const out = buildCommunityItinerary(payload({ coverImageUrl: 'https://evil.example/a.jpg' }), NOW)
    expect(out.coverImageUrl).toBeUndefined()
  })
})
