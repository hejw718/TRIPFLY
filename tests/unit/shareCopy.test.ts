import { describe, expect, it } from 'vitest'
import {
  createShareCopySnapshot,
  getShareCopySnapshot,
  SHARE_COPY_TTL_SECONDS,
  validateShareCopyPlan
} from '~/server/utils/shareCopyStore'
import { cloneShareCopyToStorage } from '~/utils/shareCopyClone'
import { computeShareCopyDiff } from '~/utils/shareCopyDiff'
import { expandShortUtmInUrl, parseShortUtmCode } from '~/utils/shortUtm'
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

  it('折返路線調順後會算出省下的公里數、時間與前後站序，完全相同回 null', () => {
    // 釜山三點：南浦(西) -> 海雲台(東) -> 札嘎其(西)（折返），調順成 南浦 -> 札嘎其 -> 海雲台
    const nampo = makePlace('p-nampo', 35.0979, 129.0303, { name: '南浦洞' })
    const jagalchi = makePlace('p-jagalchi', 35.0966, 129.0306, { name: '札嘎其市場' })
    const haeundae = makePlace('p-haeundae', 35.1587, 129.1604, { name: '海雲台' })
    const before = makeState({
      cityId: 'busan',
      customPlaces: [nampo, jagalchi, haeundae],
      days: [{ dayNumber: 1, title: 'D1', placeIds: [nampo.id, haeundae.id, jagalchi.id] }]
    })
    const after = makeState({
      cityId: 'busan',
      customPlaces: [nampo, jagalchi, haeundae],
      days: [{ dayNumber: 1, title: 'D1', placeIds: [nampo.id, jagalchi.id, haeundae.id] }]
    })

    expect(computeShareCopyDiff(before, before)).toBeNull()

    const diff = computeShareCopyDiff(before, after)
    expect(diff).not.toBeNull()
    expect(diff!.changedDaysCount).toBe(1)
    expect(diff!.savedKm).toBeGreaterThan(5)
    expect(diff!.savedMinutes).toBeGreaterThan(0)
    expect(diff!.days[0].beforeNames).toEqual(['南浦洞', '海雲台', '札嘎其市場'])
    expect(diff!.days[0].afterNames).toEqual(['南浦洞', '札嘎其市場', '海雲台'])
  })

  it('建立快照時可一併保存整理備註與差異對照，過期後不回傳', async () => {
    const plan = makeSamplePlan()
    const startMs = 1_700_000_000_000
    const created = await createShareCopySnapshot(plan, undefined, {
      nowMs: startMs,
      note: '  幫你把海雲台順路排好了  ',
      diff: {
        totalBeforeKm: 24.5,
        totalAfterKm: 12.1,
        savedKm: 12.4,
        savedMinutes: 35,
        changedDaysCount: 1,
        days: [
          {
            dayNumber: 1,
            beforeKm: 24.5,
            afterKm: 12.1,
            savedKm: 12.4,
            beforeTravelMin: 70,
            afterTravelMin: 35,
            savedMinutes: 35,
            beforeNames: ['A', 'C', 'B'],
            afterNames: ['A', 'B', 'C'],
            summary: '調整站點順序後，省約 35 分、少走 12.4 km。'
          }
        ]
      }
    })

    const okRes = await getShareCopySnapshot(created.id, undefined, startMs + 1000)
    expect(okRes.status).toBe('ok')
    if (okRes.status === 'ok') {
      expect(okRes.record.note).toBe('幫你把海雲台順路排好了')
      expect(okRes.record.diff?.savedKm).toBe(12.4)
      expect(okRes.record.diff?.days[0].afterNames).toEqual(['A', 'B', 'C'])
    }

    const expiredRes = await getShareCopySnapshot(
      created.id,
      undefined,
      startMs + (SHARE_COPY_TTL_SECONDS + 1) * 1000
    )
    expect(expiredRes).toEqual({ status: 'expired' })
  })
})

describe('超短來源參數自動轉標準 UTM（?r=...）', () => {
  it('將常見社群短碼展開為標準 utm_source / utm_medium / utm_campaign', () => {
    expect(parseShortUtmCode('th')).toEqual({
      utm_source: 'threads',
      utm_medium: 'social'
    })
    expect(parseShortUtmCode('th_busan')).toEqual({
      utm_source: 'threads',
      utm_medium: 'social',
      utm_campaign: 'busan'
    })
    expect(parseShortUtmCode('ig-tokyo2026')).toEqual({
      utm_source: 'instagram',
      utm_medium: 'social',
      utm_campaign: 'tokyo2026'
    })
  })

  it('只展開 ?r= 並保留其他參數與 hash，已有 utm_source 時不覆蓋', () => {
    expect(expandShortUtmInUrl('https://tripfly.pages.dev/pool/busan?r=th_bbq#top')).toBe(
      '/pool/busan?utm_source=threads&utm_medium=social&utm_campaign=bbq#top'
    )
    expect(
      expandShortUtmInUrl('https://tripfly.pages.dev/pool/busan?r=th&utm_source=newsletter')
    ).toBeNull()
    expect(expandShortUtmInUrl('https://tripfly.pages.dev/pool/busan')).toBeNull()
  })
})
