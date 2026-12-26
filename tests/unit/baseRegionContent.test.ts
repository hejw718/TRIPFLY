import { describe, expect, it } from 'vitest'
import { MULTI_BASE_CITIES } from '~/data/multiBaseCities'
import { getPlacesByCity } from '~/data/places'
import { calculateDistanceKm } from '~/utils/routeMath'
import type { CityId } from '~/types/travel'

// 可住據點的資料必須撐得起一天，不然會變成「睡在那裡卻去別處」。
// 實測：奈良 12 公里內只有 3 個非餐廳景點，選了住奈良那兩天一個奈良的站
// 都沒排到，全是京都。那比不給這個選項更糟，所以奈良沒被放進可住清單。
const MIN_SIGHTS = 5

describe('可住據點附近要有足夠的地點', () => {
  const entries = Object.entries(MULTI_BASE_CITIES) as Array<[CityId, (typeof MULTI_BASE_CITIES)[CityId]]>

  it.each(entries)('%s 的每個第二據點都撐得起一天', (cityId, city) => {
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
