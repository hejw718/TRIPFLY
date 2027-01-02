import { describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { usePlannerBookingImport } from '~/composables/usePlannerBookingImport'
import { usePlannerHotels } from '~/composables/usePlannerHotels'
import type { PlannerState } from '~/types/travel'
import {
  cleanDate,
  cleanFlightNo,
  cleanTime,
  BOOKING_EXTRACT_PROMPT,
  flightPatchFromExtract,
  hotelBookingFromExtract,
  hotelStayDays,
  mergeBookingExtracts,
  parseImageDataUrl,
  pickOutboundReturn,
  sanitizeBookingExtract,
  tripDatesFromExtract,
} from '~/utils/bookingImport'
import { makeState } from './fixtures'

const OUT = { flightNo: 'BR 198', airline: '長榮航空', departDate: '2027-03-01', departTime: '8:50', fromCode: 'tpe', fromName: '桃園', fromTerminal: '2', arriveDate: '2027-03-01', arriveTime: '13:15', toCode: 'NRT', toName: '成田', toTerminal: 'Terminal 1' }
const RET = { flightNo: 'BR197', departDate: '2027-03-05', departTime: '14:30', fromCode: 'NRT', arriveDate: '2027-03-05', arriveTime: '17:40', toCode: 'TPE' }

describe('bookingImport 欄位驗證', () => {
  it('時間、日期、班號格式不對就丟掉', () => {
    expect(cleanTime('8:05')).toBe('08:05')
    expect(cleanTime('23:59:00')).toBe('23:59')
    expect(cleanTime('24:00')).toBeUndefined()
    expect(cleanTime('下午 2 點')).toBeUndefined()
    expect(cleanDate('2027-02-29')).toBeUndefined()
    expect(cleanDate('2028-02-29')).toBe('2028-02-29')
    expect(cleanDate('3/1')).toBeUndefined()
    expect(cleanFlightNo('it 200')).toBe('IT200')
    expect(cleanFlightNo('7C2652')).toBe('7C2652')
    expect(cleanFlightNo('12345')).toBeUndefined()
    expect(cleanFlightNo('ABC')).toBeUndefined()
  })

  it('整理 AI 回傳：去掉空欄、不收多餘欄位、航廈統一寫法、退房早於入住就不要退房日', () => {
    const ex = sanitizeBookingExtract({
      flights: [OUT, { passengerName: 'WANG/XIAOMING', pnr: 'ABC123' }, 'junk'],
      hotels: [{ name: '  新宿 華盛頓酒店 ', address: '東京都新宿区', checkInDate: '2027-03-03', checkOutDate: '2027-03-01', bookingNo: '998877' }, { name: '' }],
      baggageNote: '托運 23 公斤',
      passport: 'X1234567',
    })
    expect(ex.flights).toEqual([{ flightNo: 'BR198', airline: '長榮航空', departDate: '2027-03-01', departTime: '08:50', fromCode: 'TPE', fromName: '桃園', fromTerminal: 'T2', arriveDate: '2027-03-01', arriveTime: '13:15', toCode: 'NRT', toName: '成田', toTerminal: 'T1' }])
    expect(ex.hotels).toEqual([{ name: '新宿 華盛頓酒店', address: '東京都新宿区', checkInDate: '2027-03-03' }])
    expect(ex.baggageNote).toBe('托運 23 公斤')
    expect(JSON.stringify(ex)).not.toMatch(/WANG|ABC123|998877|X1234567/)
    expect(sanitizeBookingExtract(null)).toEqual({ flights: [], hotels: [] })
  })

  it('截圖 data URL 只收 JPEG／PNG／WebP', () => {
    expect(parseImageDataUrl('data:image/jpeg;base64,QUJD')).toEqual({ mimeType: 'image/jpeg', data: 'QUJD' })
    expect(parseImageDataUrl('data:image/svg+xml;base64,QUJD')).toBeNull()
    expect(parseImageDataUrl('data:image/png;base64,<script>')).toBeNull()
    expect(parseImageDataUrl(`data:image/png;base64,${'A'.repeat(2_000_001)}`)).toBeNull()
  })
})

describe('bookingImport 套用', () => {
  const ex = sanitizeBookingExtract({ flights: [RET, OUT], hotels: [{ name: 'A 飯店', checkInDate: '2027-03-01', checkOutDate: '2027-03-03' }, { name: 'B 飯店', checkInDate: '2027-03-03', checkOutDate: '2027-03-05' }], baggageNote: '23kg' })

  it('台灣起飛是去程、降落台灣是回程（順序顛倒也一樣）', () => {
    const { outbound, inbound } = pickOutboundReturn(ex.flights)
    expect(outbound?.flightNo).toBe('BR198')
    expect(inbound?.flightNo).toBe('BR197')
  })

  it('沒有機場代碼時依日期：早的是去程', () => {
    const { outbound, inbound } = pickOutboundReturn([{ flightNo: 'MM2', departDate: '2027-03-05' }, { flightNo: 'MM1', departDate: '2027-03-01' }])
    expect(outbound?.flightNo).toBe('MM1')
    expect(inbound?.flightNo).toBe('MM2')
  })

  it('轉機：去程取第一段、回程取最後一段', () => {
    const legs = sanitizeBookingExtract({ flights: [
      { flightNo: 'CI100', departDate: '2027-04-01', departTime: '07:00', fromCode: 'TPE', toCode: 'HKG' },
      { flightNo: 'CX500', departDate: '2027-04-01', departTime: '11:00', fromCode: 'HKG', toCode: 'NRT' },
      { flightNo: 'CX501', departDate: '2027-04-06', departTime: '09:00', fromCode: 'NRT', toCode: 'HKG' },
      { flightNo: 'CI101', departDate: '2027-04-06', departTime: '16:00', fromCode: 'HKG', toCode: 'TPE' },
    ] }).flights
    const { outbound, inbound } = pickOutboundReturn(legs)
    expect(outbound?.flightNo).toBe('CI100')
    expect(inbound?.flightNo).toBe('CI101')
  })

  it('去程抵達→arrivalTime、回程起飛→departureTime，加上台灣端時間與機場', () => {
    expect(flightPatchFromExtract(ex)).toEqual({
      outboundFlightNo: 'BR198', outboundAirline: '長榮航空', outboundDepartTime: '08:50', arrivalTime: '13:15',
      outboundFromCode: 'TPE', outboundFromName: '桃園', outboundFromTerminal: 'T2', outboundToCode: 'NRT', outboundToName: '成田', outboundToTerminal: 'T1',
      returnFlightNo: 'BR197', departureTime: '14:30', returnArrivalTime: '17:40', returnFromCode: 'NRT', returnToCode: 'TPE',
      baggageNote: '23kg',
    })
  })

  it('旅行期間：去程抵達日到回程起飛日；飯店換算成第幾天', () => {
    expect(tripDatesFromExtract(ex)).toEqual({ startDate: '2027-03-01', days: 5 })
    expect(tripDatesFromExtract({ flights: [], hotels: [{ name: 'X', checkInDate: '2027-05-02', checkOutDate: '2027-05-04' }] })).toEqual({ startDate: '2027-05-02', days: 3 })
    expect(hotelStayDays(ex.hotels[1], '2027-03-01', 5)).toEqual({ checkInDay: 3, checkOutDay: 5 })
    expect(hotelStayDays(ex.hotels[0], '2027-04-01', 5)).toBeNull()
    expect(hotelStayDays({ name: 'X' }, '2027-03-01', 5)).toBeNull()
  })

  it('多張截圖合併：同班號只留一段並互補欄位，同名飯店只留一間', () => {
    const merged = mergeBookingExtracts([
      { flights: [{ flightNo: 'BR198', departDate: '2027-03-01' }], hotels: [{ name: 'A' }] },
      { flights: [{ flightNo: 'BR198', departDate: '2027-03-01', arriveTime: '13:15' }, { flightNo: 'BR197' }], hotels: [{ name: 'A', checkInDate: '2027-03-01' }], baggageNote: '23kg' },
    ])
    expect(merged.flights).toEqual([{ flightNo: 'BR198', departDate: '2027-03-01', arriveTime: '13:15' }, { flightNo: 'BR197' }])
    expect(merged.hotels).toEqual([{ name: 'A', checkInDate: '2027-03-01' }])
    expect(merged.baggageNote).toBe('23kg')
  })
})

describe('bookingImport 訂房私人欄位', () => {
  it('讀房型、金額、取消期限、飯店電話；格式不對的丟掉', () => {
    const ex = sanitizeBookingExtract({ hotels: [{ name: 'A', roomType: ' 雙人房  2 小床 ', amount: '¥32,000', cancelDate: '2027-02-27', cancelTime: '23:59:00', phone: 'Tel: +81 3-1234-5678' }] })
    expect(ex.hotels[0]).toMatchObject({ roomType: '雙人房 2 小床', amount: '¥32,000', cancelDate: '2027-02-27', cancelTime: '23:59', phone: '+81 3-1234-5678' })
    const bad = sanitizeBookingExtract({ hotels: [{ name: 'B', cancelDate: '2027-02-30', cancelTime: '18:00', phone: 'none', roomType: '' }] })
    expect(bad.hotels[0]).toEqual({ name: 'B' })
  })
  it('轉成訂房資料：只帶這四類，都沒有回 undefined', () => {
    expect(hotelBookingFromExtract({ name: 'A', address: 'x', roomType: '雙人房', phone: '+81 3-1234-5678' })).toEqual({ roomType: '雙人房', phone: '+81 3-1234-5678' })
    expect(hotelBookingFromExtract({ name: 'A', address: 'x', checkInDate: '2027-03-01' })).toBeUndefined()
  })
  it('提示詞仍要求不回旅客姓名、旅客電話、付款資訊', () => {
    expect(BOOKING_EXTRACT_PROMPT).toContain('不要回傳旅客姓名')
    expect(BOOKING_EXTRACT_PROMPT).toContain('旅客電話')
    expect(BOOKING_EXTRACT_PROMPT).toContain('付款資訊')
  })
})

describe('usePlannerBookingImport', () => {
  function setup(geocode: (q: Record<string, string>) => Promise<any>, overrides: Partial<PlannerState> = {}) {
    const state = ref<PlannerState>(makeState({
      cityId: 'tokyo',
      days: [1, 2, 3, 4, 5].map((n) => ({ dayNumber: n, title: `D${n}`, placeIds: [] })),
      ...overrides,
    }))
    const readonly = ref(false)
    const isReadonly = computed(() => readonly.value)
    const hotels = usePlannerHotels({ state, currentDay: computed(() => state.value.days[0]), isReadonly, askConfirm: vi.fn(), now: () => 1_000_000 })
    const toast = vi.fn()
    const undo = vi.fn()
    const api = usePlannerBookingImport({
      state,
      isReadonly,
      currentCityLabel: ref('東京'),
      newHotelCheckInDay: hotels.newHotelCheckInDay,
      newHotelCheckOutDay: hotels.newHotelCheckOutDay,
      setTripHotel: hotels.setTripHotel,
      showHotelEditor: hotels.showHotelEditor,
      pushUndoSnapshot: undo,
      showActionToast: toast,
      geocode: vi.fn(geocode),
      now: () => 1_000_000,
    })
    return { api, state, readonly, toast, undo, hotels }
  }
  const found = (name: string) => Promise.resolve({ found: true, candidates: [{ name, lat: 35.69, lng: 139.7, displayName: `${name}, 新宿, 東京` }] })

  it('填入航班、出發日期與兩間飯店（依日期換算入住天數，同一毫秒也不撞 id）', async () => {
    const { api, state, toast, undo } = setup((q) => found(q.q))
    api.showBookingImport.value = true
    const ex = sanitizeBookingExtract({ flights: [OUT, RET], hotels: [{ name: 'A 飯店', address: '新宿1-1', checkInDate: '2027-03-01', checkOutDate: '2027-03-03' }, { name: 'B 飯店', checkInDate: '2027-03-03', checkOutDate: '2027-03-05' }] })
    const res = await api.applyBookingImport({ flightPatch: flightPatchFromExtract(ex), startDate: '2027-03-01', hotels: ex.hotels })
    expect(res.missingHotels).toEqual([])
    expect(undo).toHaveBeenCalledTimes(1)
    expect(state.value.flight?.arrivalTime).toBe('13:15')
    expect(state.value.flight?.departureTime).toBe('14:30')
    expect(state.value.flight?.outboundFlightNo).toBe('BR198')
    expect(state.value.startDate).toBe('2027-03-01')
    const stays = state.value.hotels!.map((h) => ({ name: h.place.name, in: h.checkInDay, out: h.checkOutDay, lat: h.place.lat }))
    expect(stays).toEqual([{ name: 'A 飯店', in: 1, out: 3, lat: 35.69 }, { name: 'B 飯店', in: 3, out: 5, lat: 35.69 }])
    expect(new Set(state.value.hotels!.map((h) => h.id)).size).toBe(2)
    expect(toast).toHaveBeenCalledWith('已填入航班、出發日期、2 間住宿', true)
    expect(api.showBookingImport.value).toBe(false)
  })

  it('讀到的房型、金額、取消期限、電話存進對應住宿的私人訂房資料，不進行程本體', async () => {
    const { api, state, toast } = setup((q) => found(q.q), { privateNotes: { note: '原本的備註' } })
    const ex = sanitizeBookingExtract({ hotels: [
      { name: 'A 飯店', checkInDate: '2027-03-01', checkOutDate: '2027-03-03', roomType: '雙人房', amount: '¥32,000', cancelDate: '2027-02-27', cancelTime: '18:00', phone: '+81 3-1234-5678' },
      { name: 'B 飯店', checkInDate: '2027-03-03', checkOutDate: '2027-03-05' },
    ] })
    await api.applyBookingImport({ startDate: '2027-03-01', hotels: ex.hotels })
    const [a, b] = state.value.hotels!
    expect(state.value.privateNotes?.hotelBookings).toEqual({
      [a.id]: { roomType: '雙人房', amount: '¥32,000', cancelDate: '2027-02-27', cancelTime: '18:00', phone: '+81 3-1234-5678' },
    })
    expect(state.value.privateNotes?.hotelBookings?.[b.id]).toBeUndefined()
    expect(state.value.privateNotes?.note).toBe('原本的備註')
    const { privateNotes: _p, ...shared } = state.value
    expect(JSON.stringify(shared)).not.toContain('1234-5678')
    expect(JSON.stringify(shared)).not.toContain('32,000')
    expect(toast).toHaveBeenCalledWith('已填入出發日期、2 間住宿（含 1 筆訂房資料）', true)
  })

  it('飯店先用名稱＋地址查，查不到再只用名稱；全部免費圖資都查不到才帶 aiFallback=1', async () => {
    const calls: Array<{ q: string; aiFallback?: string }> = []
    const { api } = setup((q) => {
      calls.push({ q: q.q, aiFallback: q.aiFallback })
      return q.q === 'A 飯店' ? found('A') : Promise.resolve({ found: false, candidates: [] })
    })
    await api.applyBookingImport({ hotels: [{ name: 'A 飯店', address: '新宿1-1' }] })
    expect(calls).toEqual([
      { q: 'A 飯店 新宿1-1', aiFallback: undefined },
      { q: 'A 飯店', aiFallback: undefined },
    ])

    const fallbackCalls: Array<{ q: string; aiFallback?: string }> = []
    const { api: api2, state: state2 } = setup((q) => {
      fallbackCalls.push({ q: q.q, aiFallback: q.aiFallback })
      return q.aiFallback === '1' ? found('大和Roynet飯店 - 松山') : Promise.resolve({ found: false, candidates: [] })
    })
    const res = await api2.applyBookingImport({ hotels: [{ name: '大和Roynet飯店 - 松山' }] })
    expect(res.missingHotels).toEqual([])
    expect(state2.value.hotels).toHaveLength(1)
    expect(fallbackCalls).toEqual([
      { q: '大和Roynet飯店 - 松山', aiFallback: undefined },
      { q: '大和Roynet飯店 - 松山', aiFallback: '1' },
    ])
  })

  // 原本這裡斷言「只有它時抽屜不關」。實際用起來那是死路：面板裡沒有任何
  // 能修正位置的操作，再按一次「填入行程」只會再查一次、再失敗一次。
  // 現在改成關掉面板、直接把手動新增住宿的表單打開，並帶入入住退房天與 Google Maps 連結。
  it('查不到位置的飯店不加，關掉抽屜、帶入日期並打開手動新增住宿與地圖連結', async () => {
    const { api, state, toast, hotels } = setup(() => Promise.reject(new Error('offline')), { startDate: '2027-03-01' })
    api.showBookingImport.value = true
    const res = await api.applyBookingImport({
      hotels: [{ name: '神秘旅館', checkInDate: '2027-03-02', checkOutDate: '2027-03-04' }],
    })
    expect(res.missingHotels).toEqual(['神秘旅館'])
    expect(state.value.hotels || []).toEqual([])
    expect(toast).toHaveBeenCalledWith('找不到「神秘旅館」的位置，請手動加入住宿', false)
    expect(api.showBookingImport.value).toBe(false)
    expect(hotels.showHotelEditor.value).toBe(true)
    expect(hotels.newHotelCheckInDay.value).toBe(2)
    expect(hotels.newHotelCheckOutDay.value).toBe(4)
    expect(api.missingHotelHint.value).toEqual({
      name: '神秘旅館',
      mapsSearchUrl: 'https://www.google.com/maps/search/?api=1&query=%E7%A5%9E%E7%A7%98%E6%97%85%E9%A4%A8',
    })
    // 關掉表單後提示自動清掉
    hotels.showHotelEditor.value = false
    await Promise.resolve()
    expect(api.missingHotelHint.value).toBeNull()
  })

  it('查得到位置時不會多開手動新增住宿的表單，也不會留提示', async () => {
    const { api, hotels } = setup((q) => found(q.q))
    api.showBookingImport.value = true
    await api.applyBookingImport({ hotels: [{ name: '新宿華盛頓' }] })
    expect(api.showBookingImport.value).toBe(false)
    expect(hotels.showHotelEditor.value).toBe(false)
    expect(api.missingHotelHint.value).toBeNull()
  })

  it('沒寫日期的飯店當整趟都住；保留原本航班的其他欄位', async () => {
    const { api, state } = setup((q) => found(q.q), { flight: { arrivalTime: '10:00', departureTime: '18:00', returnFlightNo: 'XX1' } })
    await api.applyBookingImport({ flightPatch: { arrivalTime: '13:15' }, hotels: [{ name: 'C' }] })
    expect(state.value.flight).toMatchObject({ arrivalTime: '13:15', departureTime: '18:00', returnFlightNo: 'XX1' })
    expect(state.value.hotels!.map((h) => [h.checkInDay, h.checkOutDay])).toEqual([[1, 5]])
  })

  it('唯讀不改', async () => {
    const { api, state, readonly, undo } = setup((q) => found(q.q))
    readonly.value = true
    await api.applyBookingImport({ flightPatch: { arrivalTime: '13:15' }, hotels: [] })
    expect(state.value.flight).toBeUndefined()
    expect(undo).not.toHaveBeenCalled()
  })
})
