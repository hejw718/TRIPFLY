import { describe, expect, it } from 'vitest'
import { regenerateInputFrom, type AutoGenerateTripInput } from '~/utils/autoGenerateTrip'
import type { Place, PlannerState } from '~/types/travel'

function place(id: string, name: string): Place {
  return {
    id,
    name,
    cityId: 'tokyo',
    cityName: '東京',
    country: '日本',
    category: '飯店',
    lat: 35.68,
    lng: 139.76,
    stayMinutes: 0,
    openHours: '',
    summary: '',
    estimatedCostTwd: 0,
    tags: []
  }
}

const savedHotel = place('hotel-old', '建立時選的飯店')
const newHotel = place('hotel-new', '後來換的飯店')

const SAVED: AutoGenerateTripInput = {
  cityId: 'tokyo',
  cityShortName: '東京',
  startDate: '2027-03-01',
  days: 3,
  members: { adults: 2, seniors: 0, teens: 0, kids: 0, toddlers: 0 },
  interestIds: ['food'],
  travelStyleIds: ['classic'],
  hotel: savedHotel,
  flight: { arrivalTime: '11:00', departureTime: '18:00' },
  tripKind: undefined
}

/** 只帶 regenerateInputFrom 會讀到的欄位 */
function stateOf(over: Partial<PlannerState> = {}): PlannerState {
  return {
    startDate: '2027-03-01',
    days: [1, 2, 3].map((n) => ({ dayNumber: n, title: `第 ${n} 天`, placeIds: [] })),
    members: { adults: 2, seniors: 0, teens: 0, kids: 0, toddlers: 0 },
    travelStyles: ['classic'],
    interestIds: ['food'],
    flight: { arrivalTime: '11:00', departureTime: '18:00' },
    hotel: savedHotel,
    ...over
  } as PlannerState
}

describe('regenerateInputFrom：換一組要用現在的條件，不是建立當下的快照', () => {
  it('天數改過，用現在的天數重排', () => {
    const days = [1, 2, 3, 4, 5].map((n) => ({ dayNumber: n, title: `第 ${n} 天`, placeIds: [] }))
    expect(regenerateInputFrom(SAVED, stateOf({ days })).days).toBe(5)
  })

  it('出發日改過，用現在的日期', () => {
    expect(regenerateInputFrom(SAVED, stateOf({ startDate: '2027-07-20' })).startDate).toBe('2027-07-20')
  })

  it('同行成員改過，用現在的成員', () => {
    const members = { adults: 2, seniors: 2, teens: 0, kids: 1, toddlers: 0 }
    expect(regenerateInputFrom(SAVED, stateOf({ members })).members).toEqual(members)
  })

  it('旅遊風格改過，用現在的風格', () => {
    const next = regenerateInputFrom(SAVED, stateOf({ travelStyles: ['food', 'slow'] }))
    expect(next.travelStyleIds).toEqual(['food', 'slow'])
  })

  // ---- 換一組只換行程，不重骰飯店跟航班 ----

  it('換過飯店：用現在那間，不是建立時選的', () => {
    const hotels = [{ id: newHotel.id, place: newHotel, checkInDay: 1, checkOutDay: 3 }]
    expect(regenerateInputFrom(SAVED, stateOf({ hotels } as Partial<PlannerState>)).hotel?.id).toBe('hotel-new')
  })

  it('多間飯店：帶第一間進生成器', () => {
    const hotels = [
      { id: newHotel.id, place: newHotel, checkInDay: 1, checkOutDay: 2 },
      { id: savedHotel.id, place: savedHotel, checkInDay: 2, checkOutDay: 3 }
    ]
    expect(regenerateInputFrom(SAVED, stateOf({ hotels } as Partial<PlannerState>)).hotel?.id).toBe('hotel-new')
  })

  it('沒動過飯店：維持原本那間', () => {
    expect(regenerateInputFrom(SAVED, stateOf()).hotel?.id).toBe('hotel-old')
  })

  it('航班沒動：原封不動帶著', () => {
    expect(regenerateInputFrom(SAVED, stateOf()).flight).toEqual({ arrivalTime: '11:00', departureTime: '18:00' })
  })

  it('改過航班時間：用現在的，不是建立時填的', () => {
    const flight = { arrivalTime: '14:30', departureTime: '21:00' }
    expect(regenerateInputFrom(SAVED, stateOf({ flight })).flight).toEqual(flight)
  })

  // ---- undefined 是「使用者關掉了」，不能落回舊值讓它復活 ----

  it('使用者清掉航班：不會被建立時的航班復活', () => {
    expect(regenerateInputFrom(SAVED, stateOf({ flight: undefined })).flight).toBeUndefined()
  })

  it('從「只排當地」改回一般行程：tripKind 不會被復活', () => {
    const saved: AutoGenerateTripInput = { ...SAVED, tripKind: 'local' }
    expect(regenerateInputFrom(saved, stateOf({ tripKind: undefined })).tripKind).toBeUndefined()
  })

  it('改成「只排當地」：tripKind 跟著變', () => {
    expect(regenerateInputFrom(SAVED, stateOf({ tripKind: 'local' })).tripKind).toBe('local')
  })

  // ---- state 沒有值時落回快照，不要送出空的條件 ----

  it('state 沒有成員時落回建立時的成員', () => {
    const next = regenerateInputFrom(SAVED, stateOf({ members: undefined }))
    expect(next.members).toEqual(SAVED.members)
  })

  it('天數為 0 時落回建立時的天數，不會送出 0 天', () => {
    expect(regenerateInputFrom(SAVED, stateOf({ days: [] })).days).toBe(3)
  })

  it('沒改到的條件原樣保留（城市）', () => {
    const next = regenerateInputFrom(SAVED, stateOf())
    expect(next.cityId).toBe('tokyo')
    expect(next.cityShortName).toBe('東京')
  })

  // 喜好現在在 STEP 1 改得到，改了要跟著進生成器，
  // 不然會變成「改了但換一組沒反應」——跟天數、風格同一類的 bug。
  it('喜好改過：用現在的', () => {
    const next = regenerateInputFrom(SAVED, stateOf({ interestIds: ['sakura', 'onsen'] }))
    expect(next.interestIds).toEqual(['sakura', 'onsen'])
  })

  it('喜好沒動過：用建立時的', () => {
    expect(regenerateInputFrom(SAVED, stateOf()).interestIds).toEqual(['food'])
  })

  it('喜好全取消：是空陣列，不會被建立時的復活', () => {
    expect(regenerateInputFrom(SAVED, stateOf({ interestIds: [] })).interestIds).toEqual([])
  })
})
