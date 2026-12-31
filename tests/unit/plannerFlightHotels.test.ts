import { describe, expect, it, vi } from 'vitest'
import { computed, effectScope, ref } from 'vue'
import { usePlannerFlight } from '~/composables/usePlannerFlight'
import { isTripHotelPlace, usePlannerHotels } from '~/composables/usePlannerHotels'
import type { HotelStayItem, Place, PlannerState } from '~/types/travel'
import { isAirportPlace } from '~/utils/routeMath'
import { makePlace, makeState } from './fixtures'

const PH = 'hotel-placeholder-busan'

function threeDays(): PlannerState['days'] {
  return [
    { dayNumber: 1, title: 'D1', placeIds: ['a', PH] },
    { dayNumber: 2, title: 'D2', placeIds: [PH, 'b', PH] },
    { dayNumber: 3, title: 'D3', placeIds: [PH, 'c'] },
  ]
}

function stay(id: string, checkInDay: number, checkOutDay: number): HotelStayItem {
  return { id, place: makePlace(id, 35, 129, { name: id, category: '住宿區域' }), checkInDay, checkOutDay }
}

// 確認對話框：記下內容，confirm() 才真的執行
function fakeConfirm() {
  const calls: Array<{ title: string; action: () => void }> = []
  const askConfirm = vi.fn((title: string, _m: string, _l: string, action: () => void) => {
    calls.push({ title, action })
  })
  return { askConfirm, calls, confirm: () => calls[calls.length - 1].action() }
}

function setupHotels(overrides: Partial<PlannerState> = {}) {
  const state = ref<PlannerState>(makeState({ days: threeDays(), ...overrides }))
  const activeDayIndex = ref(0)
  const readonly = ref(false)
  const confirm = fakeConfirm()
  const api = usePlannerHotels({
    state,
    currentDay: computed(() => state.value.days[activeDayIndex.value]),
    isReadonly: computed(() => readonly.value),
    askConfirm: confirm.askConfirm,
    now: () => 1_000_000,
  })
  return { api, state, activeDayIndex, readonly, confirm }
}

describe('usePlannerHotels', () => {
  it('舊版單一 hotel 欄位轉成一筆住宿；佔位飯店不算已填', () => {
    const old = makePlace('h-old', 35, 129, { name: '舊飯店' })
    const { api, state } = setupHotels({ hotel: old, hotelNote: '備註' })
    expect(api.allHotels.value).toEqual([
      { id: 'h-old', place: old, checkInDay: 1, checkOutDay: 3, note: '備註' },
    ])
    state.value.hotels = [stay(PH, 1, 3)]
    expect(api.allHotels.value).toEqual([])
  })

  it('今晚下榻只認涵蓋當晚的住宿，退房那天不算', () => {
    const { api, activeDayIndex } = setupHotels({ hotels: [stay('h1', 1, 2), stay('h2', 2, 4)] })
    expect(api.tonightHotel.value?.id).toBe('h1')
    activeDayIndex.value = 1
    expect(api.tonightHotel.value?.id).toBe('h2')
  })

  it('填真飯店：套用全部天數時替換所有佔位卡，並推進下一間的入住天', () => {
    const { api, state } = setupHotels({ customPlaces: [makePlace(PH, 35, 129)] })
    api.showPlaceholderHotelSheet.value = true
    api.showHotelEditor.value = true
    api.newHotelNote.value = '  近車站 '
    api.setTripHotel(makePlace('g1', 35, 129, { name: '海景飯店' }))
    const id = `hotel-busan-${(1_000_000).toString(36)}`
    expect(state.value.hotels).toHaveLength(1)
    expect(state.value.hotels![0]).toMatchObject({ id, checkInDay: 1, checkOutDay: 3, note: '近車站' })
    expect(state.value.hotels![0].place).toMatchObject({ category: '住宿區域', stayMinutes: 45 })
    expect(state.value.days.map((d) => d.placeIds)).toEqual([['a', id], [id, 'b', id], [id, 'c']])
    expect(state.value.customPlaces!.map((p) => p.id)).toEqual([id])
    expect(api.showPlaceholderHotelSheet.value).toBe(false)
    expect(api.showHotelEditor.value).toBe(false)
    expect(api.newHotelNote.value).toBe('')
    expect([api.newHotelCheckInDay.value, api.newHotelCheckOutDay.value]).toEqual([3, 4])
  })

  it('填真飯店：只換目前這天時，其他天的佔位卡保留', () => {
    const { api, state, activeDayIndex } = setupHotels()
    activeDayIndex.value = 1
    api.openPlaceholderHotelSheet()
    expect(api.applyHotelAllDays.value).toBe(true)
    api.applyHotelAllDays.value = false
    api.setTripHotel(makePlace('g1', 35, 129))
    const id = state.value.hotels![0].id
    expect(state.value.days.map((d) => d.placeIds)).toEqual([['a', PH], [id, 'b', id], [PH, 'c']])
  })

  it('移除佔位卡只動目前這天', () => {
    const { api, state } = setupHotels()
    api.removePlaceholderFromCurrentDay()
    expect(state.value.days[0].placeIds).toEqual(['a'])
    expect(state.value.days[1].placeIds).toEqual([PH, 'b', PH])
  })

  it('移除飯店要先確認，確認後也清掉舊版 hotel 欄位', () => {
    const old = makePlace('h-old', 35, 129, { name: '舊飯店' })
    const { api, state, confirm } = setupHotels({ hotel: old, hotels: [stay('h-old', 1, 3)] })
    api.removeHotelStay('h-old')
    expect(confirm.calls[0].title).toBe('移除這間飯店？')
    expect(state.value.hotels).toHaveLength(1)
    confirm.confirm()
    expect(state.value.hotels).toEqual([])
    expect(state.value.hotel).toBeUndefined()
  })

  it('唯讀時不能改住宿', () => {
    const { api, state, readonly, confirm } = setupHotels({ hotels: [stay('h1', 1, 3)] })
    readonly.value = true
    api.setTripHotel(makePlace('g1', 35, 129))
    api.removeHotelStay('h1')
    api.addHotelToCurrentDay('end')
    expect(state.value.hotels).toHaveLength(1)
    expect(confirm.askConfirm).not.toHaveBeenCalled()
    expect(state.value.days[0].placeIds).toEqual(['a', PH])
  })

  it('把今晚飯店加到當天開頭或結尾', () => {
    const { api, state } = setupHotels({ hotels: [stay('h1', 1, 3)] })
    api.addHotelToCurrentDay('start')
    api.addHotelToCurrentDay('end')
    expect(state.value.days[0].placeIds).toEqual(['h1', 'a', PH, 'h1'])
  })

  it('isTripHotelPlace：名稱像飯店還要有過夜停留或入住時間才算', () => {
    const empty = {}
    expect(isTripHotelPlace(makePlace('hotel-x', 0, 0), empty)).toBe(true)
    expect(isTripHotelPlace(makePlace('x', 0, 0, { category: '住宿區域' }), empty)).toBe(true)
    expect(isTripHotelPlace(makePlace('x', 0, 0, { name: '飯店餐廳', stayMinutes: 60 }), empty)).toBe(false)
    expect(isTripHotelPlace(makePlace('x', 0, 0, { name: 'Hilton Hotel', stayMinutes: 600 }), empty)).toBe(true)
    expect(isTripHotelPlace(makePlace('x', 0, 0, { name: '民宿', openHours: 'Check-in 15:00' }), empty)).toBe(true)
    expect(isTripHotelPlace(makePlace('x', 0, 0), { hotels: [stay('x', 1, 2)] })).toBe(true)
  })
})

function setupFlight(overrides: Partial<PlannerState> = {}, placesByDay: Place[][] = [[], [], []]) {
  const state = ref<PlannerState>(
    makeState({
      days: placesByDay.map((ps, i) => ({ dayNumber: i + 1, title: `D${i + 1}`, placeIds: ps.map((p) => p.id) })),
      ...overrides,
    }),
  )
  const activeDayIndex = ref(0)
  const readonly = ref(false)
  const confirm = fakeConfirm()
  const pushUndoSnapshot = vi.fn()
  const clearStopMetadataAt = vi.fn()
  const scope = effectScope()
  const api = scope.run(() =>
    usePlannerFlight({
      state,
      currentDay: computed(() => state.value.days[activeDayIndex.value]),
      currentDayPlaces: computed(() => placesByDay[activeDayIndex.value] || []),
      activeDayIndex,
      isReadonly: computed(() => readonly.value),
      currentCityLabel: computed(() => '釜山'),
      askConfirm: confirm.askConfirm,
      pushUndoSnapshot,
      clonePlaceAsIndependentStop: (p) => ({ ...p, id: `${p.id}-copy` }),
      clearStopMetadataAt,
    }),
  )!
  return { api, state, activeDayIndex, readonly, confirm, pushUndoSnapshot, clearStopMetadataAt }
}

describe('usePlannerFlight', () => {
  it('開始編輯航班會建立空白欄位；清除要先確認', () => {
    const { api, state, confirm } = setupFlight()
    api.startEditFlight()
    expect(api.showFlightEditor.value).toBe(true)
    expect(state.value.flight).toMatchObject({ arrivalTime: '', departureTime: '', outboundFlightNo: '' })
    api.ensureFlightTime('arrivalTime', '10:30')
    expect(state.value.flight?.arrivalTime).toBe('10:30')
    api.clearFlight()
    expect(state.value.flight).toBeDefined()
    confirm.confirm()
    expect(state.value.flight).toBeUndefined()
    expect(api.showFlightEditor.value).toBe(false)
  })

  it('還沒有航班時填時間會先建立航班', () => {
    const { api, state } = setupFlight()
    api.ensureFlightTime('departureTime', '18:00')
    expect(state.value.flight).toEqual({ arrivalTime: '', departureTime: '18:00' })
  })

  it('開始填租車會預設機場取車並改成自駕；清除要先確認', () => {
    const { api, state, confirm } = setupFlight()
    api.startEditCarRental()
    expect(state.value.transportMode).toBe('car')
    expect(state.value.carRental?.pickupLocation).toBe(api.cityAirportPlace.value?.name)
    expect(api.showCarEditor.value).toBe(true)
    api.clearCarRental()
    confirm.confirm()
    expect(state.value.carRental).toBeUndefined()
  })

  it('自訂目的地沒有內建機場，租車預設寫「城市＋機場」', () => {
    const { api, state } = setupFlight({ customDestination: '冰島' })
    expect(api.cityAirportPlace.value).toBeUndefined()
    api.startEditCarRental()
    expect(state.value.carRental?.pickupLocation).toBe('釜山機場')
  })

  it('最後一天末站不是機場才提示補回程機場，補上時先存復原點', () => {
    const spot = makePlace('s', 35.1, 129)
    const { api, state, activeDayIndex, pushUndoSnapshot, clearStopMetadataAt } = setupFlight({}, [[spot], [spot], [spot]])
    expect(api.isLastDayMissingAirport.value).toBe(false)
    activeDayIndex.value = 2
    expect(api.isLastDayMissingAirport.value).toBe(true)
    const airport = api.cityAirportPlace.value!
    expect(isAirportPlace(airport)).toBe(true)
    api.appendReturnAirport()
    expect(pushUndoSnapshot).toHaveBeenCalledTimes(1)
    expect(clearStopMetadataAt).toHaveBeenCalledWith(state.value.days[2], 1)
    expect(state.value.days[2].placeIds).toEqual(['s', `${airport.id}-copy`])
  })

  it('第 1 天有去程航班、最後一天有回程航班，中間天沒有', () => {
    const { api, activeDayIndex } = setupFlight({
      flight: { arrivalTime: '10:00', departureTime: '18:00', outboundFlightNo: 'BR170' },
    })
    expect(api.outboundFlightEvent.value?.flightNo).toBe('BR170')
    expect(api.returnFlightEvent.value).toBeUndefined()
    activeDayIndex.value = 1
    expect(api.outboundFlightEvent.value).toBeUndefined()
    expect(api.returnFlightEvent.value).toBeUndefined()
    activeDayIndex.value = 2
    expect(api.returnFlightEvent.value?.kind).toBe('return')
  })

  it('唯讀時不能改航班與租車', () => {
    const { api, state, readonly, confirm } = setupFlight()
    readonly.value = true
    api.startEditFlight()
    api.ensureFlightTime('arrivalTime', '10:00')
    api.startEditCarRental()
    api.clearFlight()
    expect(state.value.flight).toBeUndefined()
    expect(state.value.carRental).toBeUndefined()
    expect(confirm.askConfirm).not.toHaveBeenCalled()
  })
})
