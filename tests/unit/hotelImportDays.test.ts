import { describe, expect, it } from 'vitest'
import { ref, computed } from 'vue'
import { usePlannerHotels } from '~/composables/usePlannerHotels'
import { usePlannerBookingImport } from '~/composables/usePlannerBookingImport'

// 端對端：訂位截圖匯入 → setTripHotel → 每一天實際拿到哪一間。
// 純函式的範圍計算另有測試；這裡顧的是接線，上一版就是接線把中途城市那幾晚蓋掉。
describe('匯入多間飯店時每一天拿到正確的那一間', () => {
  it('難波 D1-D4、京都 D4-D7：交接日早上難波、晚上京都，都不吃掉對方', async () => {
    const PH = 'hotel-placeholder-kansai'
    const state = ref<any>({
      id: 't1', cityId: 'kansai', cityShortName: '京阪神', startDate: '2027-03-01',
      days: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ dayNumber: n, title: `D${n}`, placeIds: [PH, `spot-${n}`, PH] })),
      customPlaces: [{ id: PH, name: '住宿（暫定）', category: '住宿區域', lat: 34.7, lng: 135.5 }],
    })
    const isReadonly = computed(() => false)
    const hotels = usePlannerHotels({ state, currentDay: computed(() => state.value.days[0]), isReadonly, askConfirm: async () => true, now: () => 1e6 } as any)
    const api = usePlannerBookingImport({
      state, isReadonly, currentCityLabel: ref('京阪神'),
      newHotelCheckInDay: hotels.newHotelCheckInDay, newHotelCheckOutDay: hotels.newHotelCheckOutDay,
      setTripHotel: hotels.setTripHotel, showHotelEditor: hotels.showHotelEditor,
      pushUndoSnapshot: () => {}, showActionToast: () => {},
      geocode: (async (q: any) => ({ found: true, candidates: [{ name: q.q, lat: 34.7, lng: 135.5, displayName: q.q }] })) as any,
      now: () => 1e6,
    } as any)

    await api.applyBookingImport({
      hotels: [
        { name: '大阪難波飯店', checkInDate: '2027-03-01', checkOutDate: '2027-03-04' },
        { name: '京都四条飯店', checkInDate: '2027-03-04', checkOutDate: '2027-03-07' },
      ],
    } as any)

    const byId: Record<string, string> = {}
    for (const h of state.value.hotels || []) byId[h.id] = h.place.name
    const perDay = state.value.days.map((d: any) =>
      [...new Set(d.placeIds.filter((id: string) => byId[id] || id === PH).map((id: string) => byId[id] || '佔位卡'))].join(','),
    )
    // D4 是交接日：早上從難波退房、晚上入住京都，兩間都要在
    expect(perDay[0]).toBe('大阪難波飯店')
    expect(perDay[3]).toBe('大阪難波飯店,京都四条飯店')
    expect(perDay[5]).toBe('京都四条飯店')
  })
})
