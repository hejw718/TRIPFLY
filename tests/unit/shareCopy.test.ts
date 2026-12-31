import { describe, expect, it } from 'vitest'
import {
  createShareCopySnapshot,
  getShareCopySnapshot,
  SHARE_COPY_TTL_SECONDS,
  validateShareCopyPlan
} from '~/server/utils/shareCopyStore'
import { cloneShareCopyToStorage } from '~/utils/shareCopyClone'
import type { PlannerState } from '~/types/travel'
import { makePlace, makeState } from './fixtures'

function makeSamplePlan(): PlannerState {
  const stop = makePlace('busan-haeundae', 35.1587, 129.1604, { name: '海雲台海水浴場' })
  return makeState({
    id: 'orig-trip-1',
    title: '釜山 3 天順路海巡版',
    cityId: 'busan',
    customPlaces: [stop],
    days: [
      {
        dayNumber: 1,
        title: '海雲台看海',
        placeIds: [stop.id],
        tickets: {
          0: {
            status: 'bought',
            ticketUrl: 'https://secret.example/voucher/123',
            note: '私人訂單編號 99999'
          }
        }
      }
    ],
    ownedPassLinks: { 'visit-busan-pass': 'https://secret.example/pass' },
    ownedPassSources: { 'visit-busan-pass': 'Klook' },
    privateNotes: {
      hotelBookings: {
        'stay-1': { booker: '小明', amount: 'NT$ 8,800', phone: '0912-345-678' }
      },
      todos: [{ id: 't1', text: '帶護照影本', done: false }],
      updatedAt: '2026-12-31T00:00:00.000Z'
    }
  } as Partial<PlannerState>)
}

describe('限時複製分享快照（/s/:id）', () => {
  it('建立快照時會清除私人備註、訂房金額與個人票券連結，且原稿修改不影響快照', async () => {
    const plan = makeSamplePlan()
    const created = await createShareCopySnapshot(plan, undefined, { nowMs: 1_700_000_000_000 })
    expect(created.id).toMatch(/^[a-z0-9]{8}$/i)

    // 修改原稿標題與站點
    plan.title = '原稿已被作者改掉'
    plan.days[0].placeIds = []

    const res = await getShareCopySnapshot(created.id, undefined, 1_700_000_001_000)
    expect(res.status).toBe('ok')
    if (res.status !== 'ok') return

    expect(res.record.plan.title).toBe('釜山 3 天順路海巡版')
    expect(res.record.plan.days[0].placeIds).toEqual(['busan-haeundae'])
    expect(res.record.plan.privateNotes).toBeUndefined()
    expect(res.record.plan.ownedPassLinks).toBeUndefined()
    expect(res.record.plan.ownedPassSources).toBeUndefined()
    expect(res.record.plan.days[0].tickets?.[0]?.ticketUrl).toBeUndefined()
    expect(res.record.plan.days[0].tickets?.[0]?.note).toBeUndefined()
    // 非私人狀態（是否已購）仍可保留
    expect(res.record.plan.days[0].tickets?.[0]?.status).toBe('bought')
  })

  it('超過保留期限後回傳 expired，不回傳任何內容', async () => {
    const plan = makeSamplePlan()
    const startMs = 1_700_000_000_000
    const created = await createShareCopySnapshot(plan, undefined, {
      nowMs: startMs,
      ttlSeconds: SHARE_COPY_TTL_SECONDS
    })

    const afterExpiryMs = startMs + (SHARE_COPY_TTL_SECONDS + 1) * 1000
    const res = await getShareCopySnapshot(created.id, undefined, afterExpiryMs)
    expect(res).toEqual({ status: 'expired' })
  })

  it('重複複製同一個分享連結不產生兩份本機副本', () => {
    const plan = makeSamplePlan()
    const bag = new Map<string, string>()
    const fakeStorage = {
      getItem: (k: string) => bag.get(k) ?? null,
      setItem: (k: string, v: string) => { bag.set(k, v) }
    }

    const first = cloneShareCopyToStorage('abc12345', plan, fakeStorage)
    const second = cloneShareCopyToStorage('abc12345', plan, fakeStorage)

    expect(first.reused).toBe(false)
    expect(second.reused).toBe(true)
    expect(second.tripId).toBe(first.tripId)
    expect(first.tripId).not.toBe(plan.id)
    const storedTripKeys = [...bag.keys()].filter((k) => k.startsWith('tripfly_planner_v2_'))
    expect(storedTripKeys).toHaveLength(1)
  })

  it('空行程不能建立分享快照', () => {
    const empty = makeState({ days: [{ dayNumber: 1, title: 'D1', placeIds: [] }] })
    expect(validateShareCopyPlan(empty).ok).toBe(false)
  })
})
