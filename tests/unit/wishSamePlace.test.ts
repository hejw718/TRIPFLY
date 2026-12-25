import { describe, expect, it } from 'vitest'
import { applyWishAction, findSameWish, sanitizeWishPlace, suggestWishDay } from '~/utils/tripWishes'
import { makePlace } from './fixtures'

const VOTER_A = 'aaaaaaaaaa'
const VOTER_B = 'bbbbbbbbbb'
const wishPlace = (name: string, extra: Record<string, unknown> = {}) =>
  sanitizeWishPlace({ id: `id-${name}`, name, lat: 25.03, lng: 121.56, ...extra })!

describe('許願池：同一個地點的判定', () => {
  it('兩間分店 Google 地點 id 不同就不是同一個，不會被併成一則', () => {
    const first = applyWishAction([], {
      action: 'add', voterId: VOTER_A,
      place: { id: 'g1', name: '星巴克（信義店）', googlePlaceId: 'ChIJ_SHINYI', lat: 25.033, lng: 121.565 },
    })
    const second = applyWishAction(first.ok ? first.wishes : [], {
      action: 'add', voterId: VOTER_B,
      place: { id: 'g2', name: '星巴克（西門店）', googlePlaceId: 'ChIJ_XIMEN', lat: 25.042, lng: 121.507 },
    })
    expect(second.ok && second.merged).toBeFalsy()
    expect(second.ok && second.wishes.length).toBe(2)
  })
  it('兩邊都有 Google 地點 id 時以 id 為準，名稱一樣也不算同一個', () => {
    const existing = { id: 'w1', place: wishPlace('大戶屋', { googlePlaceId: 'ChIJ_A' }), by: 'x', createdAt: '', voterIds: [] }
    const other = wishPlace('大戶屋', { id: 'other', googlePlaceId: 'ChIJ_B' })
    expect(findSameWish([existing], other)).toBeUndefined()
  })
  it('只有一邊加了括號註記還是同一個地點（名古屋城＝名古屋城（天守閣））', () => {
    const existing = { id: 'w1', place: wishPlace('名古屋城'), by: 'x', createdAt: '', voterIds: [] }
    expect(findSameWish([existing], wishPlace('名古屋城（天守閣）'))).toBeDefined()
  })
  it('兩邊括號裡寫的不一樣就是不同分店', () => {
    const existing = { id: 'w1', place: wishPlace('星巴克（信義店）'), by: 'x', createdAt: '', voterIds: [] }
    expect(findSameWish([existing], wishPlace('星巴克（西門店）'))).toBeUndefined()
  })
})

describe('許願池：建議排哪一天', () => {
  const hotel = makePlace('hotel', 35.17, 136.88, { name: '住宿', category: '住宿區域' })
  const castle = makePlace('castle', 35.185, 136.899, { name: '名古屋城' })

  it('排得下但還沒排站的空白天不會被藏起來，也不該標成排不下', () => {
    const wish = wishPlace('白鳥庭園', { lat: 35.13, lng: 136.9 })
    // D1 已排滿（fitsDay 說不行），D2 整天空白但排得下
    const suggestion = suggestWishDay([[hotel, castle], []], wish, (dayIndex) => dayIndex === 1)
    expect(suggestion?.dayIndex).toBe(1)
    expect(suggestion?.full).toBeUndefined()
  })
  it('真的每一天都排不下時，照舊回最近的那天並標滿', () => {
    const wish = wishPlace('白鳥庭園', { lat: 35.13, lng: 136.9 })
    const suggestion = suggestWishDay([[hotel, castle], []], wish, () => false)
    expect(suggestion?.full).toBe(true)
  })
})
