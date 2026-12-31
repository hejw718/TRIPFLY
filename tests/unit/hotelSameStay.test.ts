import { describe, expect, it } from 'vitest'
import { computed, ref } from 'vue'
import type { HotelStayItem, PlannerState } from '~/types/travel'
import { deduplicateSharedPlaceIds, cleanImportedSummaries, normalizeLoadedPlan, relinkHotelStops } from '~/utils/normalizeLoadedPlan'
import { sameNameOtherStays, usePlannerHotels } from '~/composables/usePlannerHotels'
import { buildOwnTripFromText, type OwnTripSelection } from '~/utils/ownTripImport'
import {
  APPROX_SUMMARY,
  UNLOCATED_SUMMARY,
  cleanImportedSummary,
  importedStopSummary,
  type RouteTextSpot,
  type StopLocation,
} from '~/utils/routeTextImport'
import { makePlace, makeState } from './fixtures'

const hotelPlace = (id: string, name = '沖繩飯店', lat = 26.21, lng = 127.68) =>
  makePlace(id, lat, lng, { name, category: '住宿區域' as any })
const stay = (id: string, place = hotelPlace(id), checkInDay = 1, checkOutDay = 2): HotelStayItem => ({ id, place, checkInDay, checkOutDay })

describe('載入行程時飯店不再被拆開', () => {
  it('整趟同一間：每天的飯店站維持同一個站點', () => {
    const plan = makeState({
      hotels: [stay('hotel-x', hotelPlace('hotel-x'), 1, 3)],
      days: [
        { dayNumber: 1, title: '', placeIds: ['a', 'hotel-x'] },
        { dayNumber: 2, title: '', placeIds: ['hotel-x', 'b', 'hotel-x'] },
      ] as PlannerState['days'],
    })
    deduplicateSharedPlaceIds(plan)
    expect(plan.days.map((d) => d.placeIds)).toEqual([['a', 'hotel-x'], ['hotel-x', 'b', 'hotel-x']])
  })

  it('一般景點重複出現照舊拆成獨立複本', () => {
    const plan = makeState({
      customPlaces: [makePlace('spot', 26, 127)],
      days: [
        { dayNumber: 1, title: '', placeIds: ['spot'] },
        { dayNumber: 2, title: '', placeIds: ['spot'] },
      ] as PlannerState['days'],
    })
    deduplicateSharedPlaceIds(plan)
    expect(plan.days[1].placeIds[0]).not.toBe('spot')
  })
})

describe('relinkHotelStops：修好以前被拆開的飯店', () => {
  it('以前去重拆出來的複本（名稱、座標都一樣）接回飯店站點，複本清掉、簽名跟著換', () => {
    const plan = makeState({
      hotels: [stay('hotel-x', hotelPlace('hotel-x'), 1, 3)],
      customPlaces: [hotelPlace('stop-okinawa-1'), hotelPlace('stop-okinawa-2'), makePlace('b', 26.3, 127.7)],
      days: [
        { dayNumber: 1, title: '', placeIds: ['a', 'hotel-x'] },
        { dayNumber: 2, title: '', placeIds: ['stop-okinawa-1', 'b', 'stop-okinawa-2'] },
      ] as PlannerState['days'],
      dismissedRouteDays: ['d2:stop-okinawa-1>b>stop-okinawa-2'],
    })
    expect(relinkHotelStops(plan)).toBe(true)
    expect(plan.days[1].placeIds).toEqual(['hotel-x', 'b', 'hotel-x'])
    expect(plan.customPlaces!.map((p) => p.id)).toEqual(['b'])
    expect(plan.dismissedRouteDays).toEqual(['d2:hotel-x>b>hotel-x'])
  })

  it('舊的 A→B→A：兩筆 A 名稱、座標相同就共用同一個站點，住宿本身（訂房資料用）不動', () => {
    const plan = makeState({
      hotels: [stay('hotel-a1', hotelPlace('hotel-a1'), 1, 2), stay('hotel-b', hotelPlace('hotel-b', '那霸民宿', 26.3, 127.7), 2, 3), stay('hotel-a2', hotelPlace('hotel-a2'), 3, 4)],
      days: [
        { dayNumber: 1, title: '', placeIds: ['hotel-a1'] },
        { dayNumber: 2, title: '', placeIds: ['hotel-a1', 'hotel-b'] },
        { dayNumber: 3, title: '', placeIds: ['hotel-b', 'hotel-a2'] },
        { dayNumber: 4, title: '', placeIds: ['hotel-a2'] },
      ] as PlannerState['days'],
    })
    relinkHotelStops(plan)
    expect(plan.hotels!.map((h) => [h.id, h.place.id])).toEqual([
      ['hotel-a1', 'hotel-a1'],
      ['hotel-b', 'hotel-b'],
      ['hotel-a2', 'hotel-a1'],
    ])
    expect(plan.days.map((d) => d.placeIds)).toEqual([['hotel-a1'], ['hotel-a1', 'hotel-b'], ['hotel-b', 'hotel-a1'], ['hotel-a1']])
  })

  it('同名但座標不同（可能是不同分店）不合併', () => {
    const plan = makeState({
      hotels: [stay('h1', hotelPlace('h1', '東橫INN', 33.59, 130.42), 1, 2), stay('h2', hotelPlace('h2', '東橫INN', 33.59, 130.4), 2, 3)],
      days: [{ dayNumber: 1, title: '', placeIds: ['h1'] }, { dayNumber: 2, title: '', placeIds: ['h1', 'h2'] }] as PlannerState['days'],
    })
    expect(relinkHotelStops(plan)).toBe(false)
    expect(plan.hotels!.map((h) => h.place.id)).toEqual(['h1', 'h2'])
  })

  it('normalizeLoadedPlan 重複跑結果不變', () => {
    const plan = makeState({
      hotels: [stay('hotel-x', hotelPlace('hotel-x'), 1, 3)],
      days: [
        { dayNumber: 1, title: '', placeIds: ['a', 'hotel-x'] },
        { dayNumber: 2, title: '', placeIds: ['hotel-x', 'b'] },
      ] as PlannerState['days'],
    })
    normalizeLoadedPlan(plan)
    const once = JSON.stringify(plan)
    normalizeLoadedPlan(plan)
    expect(JSON.stringify(plan)).toBe(once)
  })
})

describe('貼上行程匯入：A→B→A 共用同一個飯店站點', () => {
  const spot = (name: string): RouteTextSpot => ({ name }) as RouteTextSpot
  const at = (lat: number, lng: number): StopLocation => ({ lat, lng, displayAddress: '那霸市' })
  const selection = (thirdHotelLoc: StopLocation | null): OwnTripSelection =>
    ({
      title: '沖繩',
      days: [
        { title: 'D1', stops: [], hotel: { spot: spot('沖繩飯店'), location: at(26.21, 127.68) } },
        { title: 'D2', stops: [], hotel: { spot: spot('那霸民宿'), location: at(26.3, 127.7) } },
        { title: 'D3', stops: [], hotel: { spot: spot('沖繩飯店'), location: thirdHotelLoc } },
        { title: 'D4', stops: [] },
      ],
    }) as OwnTripSelection
  const ctx = { cityId: 'okinawa' as any, cityLabel: '沖繩', country: '日本', fallback: { lat: 26.2, lng: 127.68 }, now: 1_000_000 }

  it('第二段 A 另開一筆住宿，但飯店站點跟第一段相同', () => {
    const r = buildOwnTripFromText(selection(at(26.2101, 127.6801)), ctx)
    expect(r.hotels.map((h) => [h.place.name, h.checkInDay, h.checkOutDay])).toEqual([
      ['沖繩飯店', 1, 2],
      ['那霸民宿', 2, 3],
      ['沖繩飯店', 3, 4],
    ])
    expect(r.hotels[2].id).not.toBe(r.hotels[0].id)
    expect(r.hotels[2].place.id).toBe(r.hotels[0].place.id)
    // 第 3 天晚上、第 4 天早上的飯店站都是同一個站點
    expect(r.days[2].placeIds.at(-1)).toBe(r.hotels[0].place.id)
    expect(r.days[3].placeIds[0]).toBe(r.hotels[0].place.id)
  })

  it('兩段都定位到但相距超過 300 公尺：當成不同分店', () => {
    const r = buildOwnTripFromText(selection(at(26.24, 127.68)), ctx)
    expect(r.hotels[2].place.id).not.toBe(r.hotels[0].place.id)
  })
})

describe('改住宿時，共用同一個飯店站點的住宿一起改', () => {
  it('改名、補座標兩段都變，入住天數各自留著', () => {
    const shared = hotelPlace('hotel-a')
    const state = ref<PlannerState>(
      makeState({
        hotels: [stay('hotel-a', shared, 1, 2), stay('hotel-b', hotelPlace('hotel-b', '那霸民宿'), 2, 3), stay('stay-a2', { ...shared }, 3, 4)],
        days: [{ dayNumber: 1, title: '', placeIds: [] }, { dayNumber: 2, title: '', placeIds: [] }, { dayNumber: 3, title: '', placeIds: [] }] as PlannerState['days'],
      }),
    )
    const api = usePlannerHotels({ state, currentDay: computed(() => state.value.days[0]), isReadonly: computed(() => false), askConfirm: () => {} })
    api.updateHotelStay('hotel-a', { name: 'Hotel Okinawa', lat: 26.22, lng: 127.69 })
    const a2 = state.value.hotels!.find((h) => h.id === 'stay-a2')!
    expect(a2.place).toMatchObject({ name: 'Hotel Okinawa', lat: 26.22, lng: 127.69 })
    expect([a2.checkInDay, a2.checkOutDay]).toEqual([3, 4])
    expect(state.value.hotels!.find((h) => h.id === 'hotel-b')!.place.name).toBe('那霸民宿')
  })
})

describe('sameNameOtherStays：同名的另一間只拿來問，不自動改', () => {
  const stays = [stay('h1', hotelPlace('h1', '沖繩飯店')), stay('h2', hotelPlace('h2', '沖繩 飯店')), stay('h3', hotelPlace('h3', '那霸民宿'))]
  it('找出改名前同名、不同站點的住宿', () => {
    expect(sameNameOtherStays(stays, 'h1', '沖繩飯店', 'Hotel Okinawa').map((h) => h.id)).toEqual(['h2'])
  })
  it('名字沒變就不問', () => {
    expect(sameNameOtherStays(stays, 'h1', '沖繩飯店', '沖繩飯店')).toEqual([])
  })
})

describe('匯入站簡介：不再每站重複「從貼上的行程匯入」', () => {
  it('定位到只放地址；推估、沒定位各一句短的', () => {
    expect(importedStopSummary({ approximate: false, displayAddress: '那霸市壺川' })).toBe('那霸市壺川')
    expect(importedStopSummary({ approximate: true, displayAddress: '那霸市' })).toBe(APPROX_SUMMARY)
    expect(importedStopSummary(null)).toBe(UNLOCATED_SUMMARY)
    expect(UNLOCATED_SUMMARY).toContain('尚未定位')
  })
  it('舊資料轉成新寫法；跟站名一樣的就留白', () => {
    expect(cleanImportedSummary('從貼上的行程匯入（位置是 AI 推估的，出發前建議確認，或補貼 Google Maps 連結）。')).toBe(APPROX_SUMMARY)
    expect(cleanImportedSummary('從貼上的行程匯入（尚未定位，可補貼 Google Maps 連結取得精準路線）。')).toBe(UNLOCATED_SUMMARY)
    expect(cleanImportedSummary('從 IG 靈感匯入（尚未定位，可補貼 Google Maps 連結取得精準路線）。')).toBe(UNLOCATED_SUMMARY)
    expect(cleanImportedSummary('從貼上的行程匯入：那霸市壺川 3-3')).toBe('那霸市壺川 3-3')
    expect(cleanImportedSummary('從貼上的行程匯入：唐吉訶德壺川', '唐吉訶德壺川')).toBe('')
    expect(cleanImportedSummary('國際通上的老字號')).toBe('國際通上的老字號')
  })
  it('載入時把自訂站與飯店的舊簡介都換掉', () => {
    const plan = makeState({
      customPlaces: [makePlace('s', 26, 127, { name: '國際通', summary: '從貼上的行程匯入：那霸市牧志' })],
      hotels: [stay('h', hotelPlace('h', '沖繩飯店'))],
    })
    plan.hotels![0].place.summary = '從貼上的行程匯入（位置是 AI 推估的，出發前建議確認，或補貼 Google Maps 連結）。'
    cleanImportedSummaries(plan)
    expect(plan.customPlaces![0].summary).toBe('那霸市牧志')
    expect(plan.hotels![0].place.summary).toBe(APPROX_SUMMARY)
  })
})
