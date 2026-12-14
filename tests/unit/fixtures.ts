import type { Place, PlannerState } from '~/types/travel'

/** 測試用景點：只填計算會用到的欄位，其餘給合理預設 */
export function makePlace(id: string, lat: number, lng: number, overrides: Partial<Place> = {}): Place {
  return {
    id,
    name: id,
    cityId: 'busan',
    cityName: '釜山',
    country: '韓國',
    category: '景點',
    lat,
    lng,
    stayMinutes: 60,
    openHours: '',
    summary: '',
    estimatedCostTwd: 0,
    tags: [],
    ...overrides
  } as Place
}

/** 測試用行程：預設 1 天、大眾運輸 */
export function makeState(overrides: Partial<PlannerState> = {}): PlannerState {
  return {
    id: 'test-trip',
    title: '測試行程',
    cityId: 'busan',
    transportMode: 'transit',
    days: [{ dayNumber: 1, title: '第 1 天', placeIds: [] }],
    ...overrides
  } as PlannerState
}
