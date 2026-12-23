import { describe, expect, it } from 'vitest'
import { resolveDestinationSlug } from '~/utils/destination'
import { buildCommunityItinerary, type PublishPayload } from '~/utils/publishItinerary'
import { makePlace } from './fixtures'

const NOW = new Date('2026-12-23T00:00:00Z')

function payload(extra: Record<string, unknown> = {}): PublishPayload {
  return {
    title: '福岡 5 天 4 夜', authorName: '直直走小隊', cityId: 'busan',
    customDestination: '福岡', transportMode: 'transit',
    days: Array.from({ length: 5 }, (_, i) => ({ dayNumber: i + 1, title: `D${i + 1}`, placeIds: ['a'] })),
    customPlaces: [makePlace('a', 33.59, 130.42, { cityName: '福岡', country: '日本' })],
    ...extra
  } as unknown as PublishPayload
}

describe('resolveDestinationSlug', () => {
  it('自訂城市用自己的英文名，不拿預設 busan 充數', () => {
    expect(resolveDestinationSlug('busan', '福岡')).toBe('fukuoka')
    expect(resolveDestinationSlug('busan', '名古屋')).toBe('nagoya')
    expect(resolveDestinationSlug('busan', '北九州')).toBe('kyushu')
    expect(resolveDestinationSlug('busan', '大邱')).toBe('daegu')
    expect(resolveDestinationSlug('busan', '曼谷')).toBe('bangkok')
  })

  it('內建城市照舊；沒填自訂目的地不被標題裡的內建城市帶走', () => {
    expect(resolveDestinationSlug('busan')).toBe('busan')
    expect(resolveDestinationSlug('kansai', undefined, '大阪京都 5 天')).toBe('kansai')
  })

  it('自訂目的地丟了、標題看得出福岡時用標題推', () => {
    expect(resolveDestinationSlug('busan', undefined, '福岡 5 天 4 夜')).toBe('fukuoka')
  })

  it('解析不到的自訂目的地也不退回釜山', () => {
    expect(resolveDestinationSlug('busan', 'Porto')).toBe('porto')
    expect(resolveDestinationSlug('busan', '某個小鎮')).toBe('custom')
  })
})

describe('公開 slug 城市段', () => {
  it('福岡攻略新公開是 community-fukuoka-5d-…，不是 busan', () => {
    const entry = buildCommunityItinerary(payload(), NOW)
    expect(entry.slug).toMatch(/^community-fukuoka-5d-[a-z0-9]+$/)
    expect(entry.slugAliases).toBeUndefined()
  })

  it('已公開的福岡篇重新公開：換 fukuoka 段、後綴保留、舊 slug 留別名', () => {
    const first = buildCommunityItinerary(payload(), NOW)
    const wrong = { ...first, slug: 'community-busan-5d-mxzze1ec' }
    const again = buildCommunityItinerary(payload(), NOW, wrong)
    expect(again.slug).toBe('community-fukuoka-5d-mxzze1ec')
    expect(again.slugAliases).toEqual(['community-busan-5d-mxzze1ec'])
    // 再重新公開一次：slug 不再變，別名不重複、不遺失
    const third = buildCommunityItinerary(payload(), NOW, again)
    expect(third.slug).toBe('community-fukuoka-5d-mxzze1ec')
    expect(third.slugAliases).toEqual(['community-busan-5d-mxzze1ec'])
  })

  it('釜山行程 slug 不受影響、不多別名', () => {
    const entry = buildCommunityItinerary(
      payload({ title: '釜山 3 天', customDestination: undefined }),
      NOW
    )
    expect(entry.slug).toMatch(/^community-busan-5d-[a-z0-9]+$/)
    expect(entry.slugAliases).toBeUndefined()
  })
})
