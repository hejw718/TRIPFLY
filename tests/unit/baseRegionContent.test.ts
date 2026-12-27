import { describe, expect, it } from 'vitest'
import { MULTI_BASE_CITIES } from '~/data/multiBaseCities'
import { getPlacesByCity } from '~/data/places'
import { calculateDistanceKm } from '~/utils/routeMath'
import type { CityId } from '~/types/travel'

// 2026-12-27 靖雯定案：附近景點少的地方（奈良、有馬溫泉、登別）也可以選來住，
// 表單預覽先提醒那天排得鬆，不再用「不給選」擋。這支測試改釘：
// 每個第二據點要有佔位住宿、附近至少有 1 個非餐廳景點（完全沒有就不是選項是陷阱）。
const MIN_SIGHTS = 1

describe('可住據點附近要有足夠的地點', () => {
  const entries = Object.entries(MULTI_BASE_CITIES) as Array<[CityId, (typeof MULTI_BASE_CITIES)[CityId]]>

  it.each(entries)('%s 的每個第二據點附近至少有景點', (cityId, city) => {
    const pool = getPlacesByCity(cityId).filter(
      (p) => p.category !== '住宿區域' && p.category !== '交通樞紐'
        && p.category !== '知名餐廳' && p.category !== '美食商圈',
    )
    city!.regions.slice(1).forEach((region) => {
      const hotel = region.hotel
      expect(hotel, `${region.label} 沒有佔位住宿`).toBeTruthy()
      const near = pool.filter((p) => calculateDistanceKm(hotel!.lat!, hotel!.lng!, p.lat, p.lng) < 12)
      expect(near.length, `${region.label} 12 公里內只有 ${near.length} 個非餐廳景點`).toBeGreaterThanOrEqual(MIN_SIGHTS)
    })
  })

  it.each(entries)('%s 的據點 key 與佔位住宿 id 都不重複', (_cityId, city) => {
    const keys = city!.regions.map((r) => r.key)
    expect(new Set(keys).size).toBe(keys.length)
    const ids = city!.regions.map((r) => r.hotel?.id).filter(Boolean)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('主據點不需要佔位住宿（用城市自己的）', () => {
    for (const city of Object.values(MULTI_BASE_CITIES)) expect(city!.regions[0].hotel).toBeUndefined()
  })
})
