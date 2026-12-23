import { describe, expect, it } from 'vitest'
import { decidePublishTarget, findPublishedForPlanner, findUpdatableCommunityItinerary, type PublishPayload } from '~/utils/publishItinerary'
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

describe('decidePublishTarget：重新公開能不能改掉找到的那篇', () => {
  const guestPage = item('guest', { sourcePlannerId: 'abc234defg' })
  const ownedPage = item('owned', { sourcePlannerId: 'abc234defg', ownerUserId: 'u-owner' })

  it('找不到就是新的一篇', () => {
    expect(decidePublishTarget({ existing: undefined, keyVerified: false })).toBe('new')
  })

  it('訪客公開頁：拿得出共編金鑰才更新；拿不出（包括登入者）當新的一篇，不覆蓋', () => {
    expect(decidePublishTarget({ existing: guestPage, keyVerified: true })).toBe('update')
    expect(decidePublishTarget({ existing: guestPage, keyVerified: false })).toBe('new')
    expect(decidePublishTarget({ existing: guestPage, userSub: 'someone', keyVerified: false })).toBe('new')
  })

  it('綁帳號的公開頁：本人或拿得出共編金鑰的旅伴才更新，其他人拒絕', () => {
    expect(decidePublishTarget({ existing: ownedPage, userSub: 'u-owner', keyVerified: false })).toBe('update')
    expect(decidePublishTarget({ existing: ownedPage, keyVerified: true })).toBe('update')
    expect(decidePublishTarget({ existing: ownedPage, userSub: 'someone', keyVerified: false })).toBe('forbidden')
    expect(decidePublishTarget({ existing: ownedPage, keyVerified: false })).toBe('forbidden')
  })
})

describe('findPublishedForPlanner：重新整理後查回已公開的那篇', () => {
  const list = [
    item('mine', { sourcePlannerId: 'abc234defg', authorName: '阿明', travelStyle: '帶小孩慢慢走' }),
    item('hidden-one', { sourcePlannerId: 'hid234defg', hidden: true }),
    item('old-local', { sourcePlannerId: 'trip-m4x9k2' }),
  ]

  it('目前 id 有公開過：回 slug、暱稱跟旅遊風格標籤（重載後帶回，不跳回預設詞）', () => {
    expect(findPublishedForPlanner(list, 'abc234defg')).toEqual({
      slug: 'mine',
      authorName: '阿明',
      travelStyle: '帶小孩慢慢走',
    })
  })

  it('沒公開過、空 id：回 null', () => {
    expect(findPublishedForPlanner(list, 'zzz234defg')).toBeNull()
    expect(findPublishedForPlanner(list, '')).toBeNull()
  })

  it('站方隱藏的不算（公開頁已看不到）', () => {
    expect(findPublishedForPlanner(list, 'hid234defg')).toBeNull()
  })
})
