import { describe, expect, it } from 'vitest'
import {
  buildShortLinkRedirectPath,
  deleteShortLink,
  getShortLink,
  listShortLinks,
  normalizeInternalTargetPath,
  recordShortLinkClick,
  upsertShortLink
} from '~/server/utils/shortLinkStore'

describe('自家短網址工具（/r/:code）', () => {
  it('拒絕外部網域與開放重定向，只接受站內路徑或自家網域', () => {
    expect(normalizeInternalTargetPath('/pool/busan?kind=meal')).toBe('/pool/busan?kind=meal')
    expect(normalizeInternalTargetPath('https://tripfly.pages.dev/pool/tokyo?kind=spot')).toBe(
      '/pool/tokyo?kind=spot'
    )
    expect(normalizeInternalTargetPath('https://evil.example/phish')).toBeNull()
    expect(normalizeInternalTargetPath('//evil.example/phish')).toBeNull()
    expect(normalizeInternalTargetPath('/r/loop')).toBeNull()
  })

  it('可建立、組出帶完整標準 UTM 的跳轉路徑、累計點擊並刪除', async () => {
    const created = await upsertShortLink({
      code: 'busan-bbq',
      targetPath: '/pool/busan?kind=meal&sub=bbq',
      label: '釜山烤肉置頂',
      utmSource: 'threads',
      utmMedium: 'social',
      utmCampaign: 'busan-bbq-1231'
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return

    expect(buildShortLinkRedirectPath(created.record)).toBe(
      '/pool/busan?kind=meal&sub=bbq&utm_source=threads&utm_medium=social&utm_campaign=busan-bbq-1231'
    )

    await recordShortLinkClick('busan-bbq')
    await recordShortLinkClick('busan-bbq')
    const afterClick = await getShortLink('busan-bbq')
    expect(afterClick?.clicks).toBe(2)

    const list = await listShortLinks()
    expect(list.some((item) => item.code === 'busan-bbq')).toBe(true)

    await deleteShortLink('busan-bbq')
    expect(await getShortLink('busan-bbq')).toBeNull()
  })
})
