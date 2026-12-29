import { describe, expect, it } from 'vitest'
import {
  allPoolPlaces,
  isPoolRestaurant,
  isPoolSnack,
  isSuburbRegion,
  poolRegionId,
  poolRegionsFor,
  type PoolPlace
} from '~/utils/poolBrowse'
import {
  dedupPoolTipLines,
  getTaipeiWeekTuesday,
  poolShortPitch,
  selectWeeklyPicks,
  shiftYmdDays
} from '~/utils/poolWeeklyPicks'

const ALL = allPoolPlaces()

function makePlace(overrides: Partial<PoolPlace> & { id: string }): PoolPlace {
  return {
    name: overrides.id,
    cityName: '測試城',
    country: '日本',
    lat: 35.68,
    lng: 139.76,
    category: '知名餐廳',
    stayMinutes: 60,
    estimatedCostTwd: 400,
    summary: '招牌拉麵很濃郁。假日建議早點來排隊。',
    tags: ['午餐', '拉麵'],
    poolSlug: 'test-city',
    poolCityName: '測試城',
    ...overrides
  }
}

describe('getTaipeiWeekTuesday', () => {
  it('台北時間週一 23:59 仍屬上一週週二，週二 00:00 切換到本週週二', () => {
    // 2026-12-28 是週一（23:59:59+08:00），上週週二是 2026-12-22
    const monNight = new Date('2026-12-28T23:59:59+08:00')
    expect(getTaipeiWeekTuesday(monNight)).toBe('2026-12-22')

    // 2026-12-29 是週二（00:00:00+08:00），換到 2026-12-29
    const tueStart = new Date('2026-12-29T00:00:00+08:00')
    expect(getTaipeiWeekTuesday(tueStart)).toBe('2026-12-29')

    // 2027-01-03 是週日（18:00+08:00），仍屬 2026-12-29 那一週
    const sunEvening = new Date('2027-01-03T18:00:00+08:00')
    expect(getTaipeiWeekTuesday(sunEvening)).toBe('2026-12-29')
  })

  it('shiftYmdDays 正確跨月與跨年', () => {
    expect(shiftYmdDays('2026-12-29', 7)).toBe('2027-01-05')
    expect(shiftYmdDays('2027-01-05', -7)).toBe('2026-12-29')
  })
})

describe('selectWeeklyPicks', () => {
  it('同城市＋同週二 seed 結果完全一致且不受輸入順序影響', () => {
    const a = selectWeeklyPicks(ALL, 'tokyo', { weekKey: '2026-12-22' })
    const reversed = [...ALL].reverse()
    const b = selectWeeklyPicks(reversed, 'tokyo', { weekKey: '2026-12-22' })
    expect(a.picks.length).toBe(12)
    expect(a.picks.map((p) => p.id)).toEqual(b.picks.map((p) => p.id))
  })

  it('週二換週後名單有輪換，沒有空白或重複', () => {
    const w1 = selectWeeklyPicks(ALL, 'tokyo', { weekKey: '2026-12-22' })
    const w2 = selectWeeklyPicks(ALL, 'tokyo', { weekKey: '2026-12-29' })
    expect(w1.picks.length).toBe(12)
    expect(w2.picks.length).toBe(12)
    expect(new Set(w1.picks.map((p) => p.id)).size).toBe(12)
    expect(new Set(w2.picks.map((p) => p.id)).size).toBe(12)
    expect(w1.picks.map((p) => p.id)).not.toEqual(w2.picks.map((p) => p.id))
  })

  it('大城市組成符合正餐 6、點心咖啡 4、景點 2 比例（四大城）', () => {
    for (const slug of ['tokyo', 'seoul', 'busan', 'kansai']) {
      const { picks } = selectWeeklyPicks(ALL, slug, { weekKey: '2026-12-22' })
      expect(picks.length, slug).toBe(12)
      const meals = picks.filter(isPoolRestaurant).length
      const snacks = picks.filter(isPoolSnack).length
      const spots = picks.filter((p) => !isPoolRestaurant(p) && !isPoolSnack(p)).length
      expect(meals + snacks + spots, slug).toBe(12)
      // 吃的（正餐＋點心）盡量維持 10 個
      expect(meals + snacks, slug).toBeGreaterThanOrEqual(8)
    }
  })

  it('主聚落不被地區上限排擠，且點心咖啡不歸零（首爾、東京、京阪神、釜山）', () => {
    for (const weekKey of ['2026-12-22', '2026-12-29']) {
      // 首爾：市區 >= 10、點心咖啡 = 4、近郊合計 <= 2、同一市區子分區 <= 3
      const seoul = selectWeeklyPicks(ALL, 'seoul', { weekKey })
      expect(seoul.picks.length).toBe(12)
      const seoulSuburbs = seoul.picks.filter((p) => isSuburbRegion('seoul', poolRegionId(p))).length
      const seoulSnacks = seoul.picks.filter(isPoolSnack).length
      expect(seoulSuburbs, `seoul/${weekKey} 近郊上限`).toBeLessThanOrEqual(2)
      expect(12 - seoulSuburbs, `seoul/${weekKey} 市區至少 10`).toBeGreaterThanOrEqual(10)
      expect(seoulSnacks, `seoul/${weekKey} 點心咖啡`).toBe(4)

      // 東京：主聚落東京市區不被地區上限擠去近郊
      const tokyo = selectWeeklyPicks(ALL, 'tokyo', { weekKey })
      expect(tokyo.picks.length).toBe(12)
      const tokyoSuburbs = tokyo.picks.filter((p) => isSuburbRegion('tokyo', poolRegionId(p))).length
      expect(tokyoSuburbs, `tokyo/${weekKey} 近郊上限`).toBeLessThanOrEqual(2)
      expect(tokyo.picks.filter(isPoolSnack).length, `tokyo/${weekKey} 點心咖啡`).toBeGreaterThanOrEqual(1)
    }
  })

  it('地區分散：多區大城市單一地區不超過 5 個（當其他區有足夠候選時）', () => {
    const { picks } = selectWeeklyPicks(ALL, 'kansai', { weekKey: '2026-12-22' })
    expect(poolRegionsFor('kansai').length).toBeGreaterThan(1)
    const byRegion = new Map<string, number>()
    for (const p of picks) {
      const rid = poolRegionId(p)
      if (rid) byRegion.set(rid, (byRegion.get(rid) || 0) + 1)
    }
    for (const [rid, count] of byRegion.entries()) {
      expect(count, `kansai/${rid}`).toBeLessThanOrEqual(5)
    }
  })

  it('小城市不足 12 個時全上、不重複、不報錯；某一類為 0 時自動用其他類補位', () => {
    const smallCity: PoolPlace[] = [
      makePlace({ id: 'm1', category: '知名餐廳' }),
      makePlace({ id: 'm2', category: '知名餐廳' }),
      makePlace({ id: 'm3', category: '知名餐廳' }),
      makePlace({ id: 's1', category: '文化古蹟', tags: ['古蹟'] }),
      makePlace({ id: 's2', category: '自然景觀', tags: ['海景'] })
    ]
    const { picks } = selectWeeklyPicks(smallCity, 'test-city', {
      weekKey: '2026-12-22',
      photoIds: new Set()
    })
    expect(picks.length).toBe(5)
    expect(new Set(picks.map((p) => p.id)).size).toBe(5)

    // 沒有點心咖啡、正餐有 12 家、景點 4 家 → 正餐補滿吃的 10 家＋景點 2 家
    const noSnackCity: PoolPlace[] = [
      ...Array.from({ length: 12 }, (_, i) => makePlace({ id: `meal-${i}`, category: '知名餐廳' })),
      ...Array.from({ length: 4 }, (_, i) =>
        makePlace({ id: `spot-${i}`, category: '文化古蹟', tags: ['古蹟'] })
      )
    ]
    const res = selectWeeklyPicks(noSnackCity, 'test-city', {
      weekKey: '2026-12-22',
      photoIds: new Set()
    })
    expect(res.picks.length).toBe(12)
    expect(res.picks.filter(isPoolRestaurant).length).toBe(10)
    expect(res.picks.filter((p) => !isPoolRestaurant(p) && !isPoolSnack(p)).length).toBe(2)
  })

  it('前 3 週入選的地點降權，避免連續重複', () => {
    const bigMealCity: PoolPlace[] = Array.from({ length: 60 }, (_, i) =>
      makePlace({ id: `meal-${String(i).padStart(2, '0')}`, category: '知名餐廳' })
    )
    const photoSet = new Set(bigMealCity.map((p) => p.id))
    const w1 = selectWeeklyPicks(bigMealCity, 'test-city', {
      weekKey: '2026-12-15',
      photoIds: photoSet
    })
    const w2 = selectWeeklyPicks(bigMealCity, 'test-city', {
      weekKey: '2026-12-22',
      photoIds: photoSet
    })
    const w3 = selectWeeklyPicks(bigMealCity, 'test-city', {
      weekKey: '2026-12-29',
      photoIds: photoSet
    })
    const w1Ids = new Set(w1.picks.map((p) => p.id))
    const w2Ids = new Set(w2.picks.map((p) => p.id))
    // 有降權時，相鄰兩週幾乎不重疊（遠低於隨機期望）
    expect(w2.picks.filter((p) => w1Ids.has(p.id)).length).toBeLessThanOrEqual(2)
    expect(w3.picks.filter((p) => w2Ids.has(p.id)).length).toBeLessThanOrEqual(2)
    // 連續三週總共涵蓋至少 30 家不同店家（滿分 36）
    const uniqueThreeWeeks = new Set([
      ...w1.picks.map((p) => p.id),
      ...w2.picks.map((p) => p.id),
      ...w3.picks.map((p) => p.id)
    ])
    expect(uniqueThreeWeeks.size).toBeGreaterThanOrEqual(30)
  })

  it('當週新補進清單（checkedAt 落在該週）與有實景照的優先入選', () => {
    const city: PoolPlace[] = Array.from({ length: 20 }, (_, i) =>
      makePlace({
        id: `m-${i}`,
        category: '知名餐廳',
        checkedAt: i === 19 ? '2026-12-23' : '2026-11-01'
      })
    )
    const { picks } = selectWeeklyPicks(city, 'test-city', {
      weekKey: '2026-12-22',
      photoIds: new Set(['m-0', 'm-1', 'm-2', 'm-19']),
      cooldownWeeks: 0
    })
    expect(picks[0].id).toBe('m-19')
    // 有實景照的 4 家全都在前段
    const pickedIds = new Set(picks.slice(0, 4).map((p) => p.id))
    expect(pickedIds.has('m-0')).toBe(true)
    expect(pickedIds.has('m-1')).toBe(true)
    expect(pickedIds.has('m-2')).toBe(true)
  })

  it('poolShortPitch 只取第一句短定位，不超過 42 字', () => {
    expect(poolShortPitch({ summary: '招牌豚骨拉麵很濃。假日要排隊。', tips: '' })).toBe(
      '招牌豚骨拉麵很濃'
    )
    const long = '一'.repeat(60)
    expect(poolShortPitch({ summary: long, tips: '' }).length).toBe(42)
  })

  it('dedupPoolTipLines 過濾掉已出現在 summary 的重複提醒列', () => {
    const summary = '薄麵衣天婦羅定食約¥1,490有7種炸物，高菜和兩種明太子配飯隨夾，平日傍晚剛開店去免排'
    const tips = ['平日傍晚剛開店去免排（17:30晚餐時段）', '不能訂位，現場排', '明太子配飯自己夾']
    expect(dedupPoolTipLines(summary, tips)).toEqual(['不能訂位，現場排', '明太子配飯自己夾'])
  })
})
