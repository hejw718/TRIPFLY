import { describe, expect, it } from 'vitest'
import type { H3Event } from 'h3'
import {
  getRemovedTripMarks,
  getUserTripRecords,
  removeUserTripRecord,
  upsertUserTripRecord,
  type UserTripRecord,
} from '~/server/utils/authSession'

// 沒有 Cloudflare KV 時走記憶體；每個測試用不同帳號避免互相影響
const event = {} as H3Event
let n = 0
const newUser = () => `user-${Date.now()}-${++n}`
const rec = (id: string): UserTripRecord => ({
  id, title: id, cityId: 'okinawa', daysCount: 3, stopsCount: 5, updatedAt: '2026-12-01T00:00:00.000Z',
})
const ids = (list: UserTripRecord[]) => list.map((t) => t.id)

describe('帳號行程清單：使用者主動移除後，別台裝置的自動同步不加回', () => {
  it('移除（remember）後自動同步略過；共編連結重新打開（restore）才加回並清掉紀錄', async () => {
    const sub = newUser()
    await upsertUserTripRecord(event, sub, rec('t1'))
    await upsertUserTripRecord(event, sub, rec('t2'))
    expect(ids(await removeUserTripRecord(event, sub, 't1', { remember: true }))).toEqual(['t2'])

    // 別台裝置打開本機副本 → 自動同步
    const auto = await upsertUserTripRecord(event, sub, rec('t1'))
    expect(auto.skipped).toBe(true)
    expect(ids(auto.trips)).toEqual(['t2'])
    expect(ids(await getUserTripRecords(event, sub))).toEqual(['t2'])

    // 用共編連結重新打開
    const restored = await upsertUserTripRecord(event, sub, rec('t1'), { restore: true })
    expect(restored.skipped).toBe(false)
    expect(ids(restored.trips)).toEqual(['t1', 't2'])
    expect(await getRemovedTripMarks(event, sub)).toEqual([])

    // 加回後一般同步照常
    expect((await upsertUserTripRecord(event, sub, rec('t1'))).skipped).toBe(false)
  })

  it('空白草稿清理（沒帶 remember）不留紀錄，之後補內容照常同步', async () => {
    const sub = newUser()
    await upsertUserTripRecord(event, sub, rec('blank'))
    await removeUserTripRecord(event, sub, 'blank')
    expect(await getRemovedTripMarks(event, sub)).toEqual([])
    const again = await upsertUserTripRecord(event, sub, rec('blank'))
    expect(again.skipped).toBe(false)
    expect(ids(again.trips)).toEqual(['blank'])
  })

  it('移除紀錄 180 天後失效（與雲端行程保存期一致），只影響移除的那份', async () => {
    const sub = newUser()
    const old = Date.now() - 181 * 24 * 60 * 60 * 1000
    await removeUserTripRecord(event, sub, 'old', { remember: true, now: old })
    await removeUserTripRecord(event, sub, 'recent', { remember: true })
    expect((await getRemovedTripMarks(event, sub)).map((m) => m.id)).toEqual(['recent'])
    expect((await upsertUserTripRecord(event, sub, rec('old'))).skipped).toBe(false)
    expect((await upsertUserTripRecord(event, sub, rec('recent'))).skipped).toBe(true)
    expect((await upsertUserTripRecord(event, sub, rec('other'))).skipped).toBe(false)
  })

  it('同一份移除兩次只留一筆紀錄', async () => {
    const sub = newUser()
    await removeUserTripRecord(event, sub, 't1', { remember: true })
    await removeUserTripRecord(event, sub, 't1', { remember: true })
    expect((await getRemovedTripMarks(event, sub)).map((m) => m.id)).toEqual(['t1'])
  })
})

describe('帳號行程清單：開頁看一眼不算編輯', () => {
  it('摘要完全相同再同步：不重排、編輯時間不變', async () => {
    const sub = newUser()
    await upsertUserTripRecord(event, sub, rec('a'))
    await upsertUserTripRecord(event, sub, { ...rec('b'), updatedAt: '2026-12-02T00:00:00.000Z' })
    const again = await upsertUserTripRecord(event, sub, rec('a'))
    expect(ids(again.trips)).toEqual(['b', 'a'])
    expect(again.trips.find((t) => t.id === 'a')?.updatedAt).toBe('2026-12-01T00:00:00.000Z')
  })

  it('真的編輯（時間或站數變）才更新並排到最前', async () => {
    const sub = newUser()
    await upsertUserTripRecord(event, sub, rec('a'))
    await upsertUserTripRecord(event, sub, rec('b'))
    const edited = await upsertUserTripRecord(event, sub, { ...rec('a'), stopsCount: 6, updatedAt: '2026-12-03T00:00:00.000Z' })
    expect(ids(edited.trips)).toEqual(['a', 'b'])
    expect(edited.trips[0].updatedAt).toBe('2026-12-03T00:00:00.000Z')
  })
})
