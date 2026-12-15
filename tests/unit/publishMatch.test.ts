import { describe, expect, it } from 'vitest'
import { findUpdatableCommunityItinerary, type PublishPayload } from '~/utils/publishItinerary'
import type { PublicItinerary } from '~/types/travel'

const item = (slug: string, extra: Partial<PublicItinerary> = {}) =>
  ({ slug, title: '沖繩', authorName: '旅人', cityId: 'okinawa', ...extra }) as PublicItinerary
const body = (extra: Partial<PublishPayload> = {}) =>
  ({ title: '沖繩', authorName: '旅人', cityId: 'okinawa', transportMode: 'car', days: [], ...extra }) as PublishPayload

describe('findUpdatableCommunityItinerary：重新公開時找回原本那篇', () => {
  const list = [
    item('old-local', { sourcePlannerId: 'trip-m4x9k2' }),
    item('other', { sourcePlannerId: 'abc234defg' }),
  ]

  it('目前的 plannerId 對得上就用它', () => {
    expect(findUpdatableCommunityItinerary(list, body({ plannerId: 'abc234defg' }))?.slug).toBe('other')
  })

  it('本機草稿升級成雲端換了 id：用舊 id 找回原本那篇，不產生重複公開頁', () => {
    const found = findUpdatableCommunityItinerary(list, body({ plannerId: 'newcloud23', previousPlannerIds: ['trip-m4x9k2'] }))
    expect(found?.slug).toBe('old-local')
  })

  it('目前 id 優先於舊 id；都對不上就當新的一篇', () => {
    expect(
      findUpdatableCommunityItinerary(list, body({ plannerId: 'abc234defg', previousPlannerIds: ['trip-m4x9k2'] }))?.slug,
    ).toBe('other')
    expect(findUpdatableCommunityItinerary(list, body({ plannerId: 'zzz', previousPlannerIds: ['nope'] }))).toBeUndefined()
  })

  it('舊 id 有多個時以最近的為準；格式不對的忽略', () => {
    const two = [item('first', { sourcePlannerId: 'trip-a' }), item('second', { sourcePlannerId: 'trip-b' })]
    expect(findUpdatableCommunityItinerary(two, body({ plannerId: 'x', previousPlannerIds: ['trip-a', 'trip-b'] }))?.slug).toBe('second')
    expect(findUpdatableCommunityItinerary(two, body({ plannerId: 'x', previousPlannerIds: 'trip-a' as unknown as string[] }))).toBeUndefined()
  })
})
