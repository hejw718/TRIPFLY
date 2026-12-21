import { describe, expect, it } from 'vitest'
import { getItineraryBySlug } from '~/data/itineraries'
import type { PlannerState, PublicItinerary } from '~/types/travel'
import { dayContentStopCounts, extractRouteDay, insertRouteDay, routeMatchesTrip, suggestRouteTarget } from '~/utils/routeDayInsert'
import { isAirportPlace } from '~/utils/routeMath'
import { getPlaceById } from '~/data/places'
import { makePlace, makeState } from './fixtures'

const A = makePlace('r-a', 35.1, 129.0, { name: '松島纜車', cityId: 'busan' })
const B = makePlace('r-b', 35.15, 129.1, { name: 'X the SKY', cityId: 'busan' })
const C = makePlace('r-c', 35.16, 129.16, { name: '汗蒸幕', cityId: 'busan' })
const HOTEL = makePlace('r-hotel', 35.15, 129.05, { name: '作者的飯店', cityId: 'busan', category: '住宿區域' })

function route(): PublicItinerary {
  return {
    slug: 'busan-pass-24h',
    title: '釜山 Pass 24H',
    seoTitle: '', seoDescription: '', cityId: 'busan', cityName: '釜山', country: '韓國', daysCount: 1,
    travelStyle: '', heroGradient: '', highlights: [], transportMode: '大眾運輸', updatedAt: '2026-12-21',
    customPlaces: [A, B, C, HOTEL],
    recommendedPasses: [{ id: 'visit-busan-pass', name: 'Visit Busan Pass', useDays: 'Day 1' } as PublicItinerary['recommendedPasses'][number]],
    faqs: [],
    days: [{
      dayNumber: 1, title: '松島 → 海雲台',
      stops: [
        { placeId: 'r-a', startTime: '10:30', note: 'Pass 兌換 10:30–17:30', stayMinutes: 60, transportToNext: { mode: 'taxi', minutes: 25 } },
        { placeId: 'r-b', startTime: '', note: '', stayMinutes: 90, transportToNext: { mode: 'walk', minutes: 3 } },
        { placeId: 'r-c', startTime: '', note: '建議 18:00 前入場', stayMinutes: 120, transportToNext: { mode: 'taxi', minutes: 30 } },
        { placeId: 'r-hotel', startTime: '', note: '' },
      ],
    }],
  } as unknown as PublicItinerary
}

const MINE_1 = makePlace('m-1', 35.15, 129.06, { name: '西面', cityId: 'busan' })
const MINE_2 = makePlace('m-2', 35.1, 129.03, { name: '南浦洞', cityId: 'busan' })
const MY_HOTEL = makePlace('m-hotel', 35.15, 129.05, { name: '我的飯店', cityId: 'busan', category: '住宿區域' })

function myTrip(): PlannerState {
  return makeState({
    cityId: 'busan',
    customPlaces: [MINE_1, MINE_2, MY_HOTEL],
    days: [
      {
        dayNumber: 1, title: 'D1', placeIds: ['m-hotel', 'm-1', 'm-2', 'm-hotel'],
        stopNotes: { 1: '西面備註', 2: '南浦備註' }, stayOverrides: { 1: 100, 2: 80 },
        segmentOverrides: { 0: { mode: 'walk', minutes: 5 }, 1: { mode: 'transit', minutes: 20 }, 2: { mode: 'taxi', minutes: 15 } },
      },
      { dayNumber: 2, title: 'D2', placeIds: ['m-hotel'] },
    ],
  })
}

describe('extractRouteDay', () => {
  it('取出那天的站，作者的住宿不帶；最後一站到住宿的交通段清掉', () => {
    const r = extractRouteDay(route(), 1)!
    expect(r.stops.map((s) => s.placeId)).toEqual(['r-a', 'r-b', 'r-c'])
    expect(r.stops[0]).toMatchObject({ stay: 60, startOverride: '10:30', note: 'Pass 兌換 10:30–17:30', segment: { mode: 'taxi', minutes: 25 } })
    expect(r.stops[2].segment).toBeUndefined()
    expect(r.passIds).toEqual(['visit-busan-pass'])
    expect(r.places.map((p) => p.name)).toEqual(['松島纜車', 'X the SKY', '汗蒸幕'])
  })
  it('沒有這天、或這天只有住宿 → null', () => {
    expect(extractRouteDay(route(), 9)).toBeNull()
    const onlyHotel = route()
    onlyHotel.days[0].stops = [onlyHotel.days[0].stops[3]]
    expect(extractRouteDay(onlyHotel, 1)).toBeNull()
  })
  it('精選攻略：機場站不帶', () => {
    const kansai = getItineraryBySlug('kansai-5-days-classic')!
    const r = extractRouteDay(kansai, 1)!
    expect(r.places.some((p) => isAirportPlace(p))).toBe(false)
    expect(kansai.days[0].stops.some((s) => isAirportPlace(getPlaceById(s.placeId)))).toBe(true)
  })
})

describe('insertRouteDay', () => {
  it('取代：保留頭尾住宿，中間換成路線；每站都是獨立複本；覆寫跟著對到正確的站', () => {
    const plan = myTrip()
    const res = insertRouteDay(plan, extractRouteDay(route(), 1)!, { mode: 'replace', dayIndex: 0 })
    const day = plan.days[0]
    expect(res).toEqual({ dayIndex: 0, added: 3 })
    expect(day.placeIds[0]).toBe('m-hotel')
    expect(day.placeIds[4]).toBe('m-hotel')
    const names = day.placeIds.map((id) => plan.customPlaces!.find((p) => p.id === id)!.name)
    expect(names).toEqual(['我的飯店', '松島纜車', 'X the SKY', '汗蒸幕', '我的飯店'])
    expect(day.placeIds.slice(1, 4).every((id) => id.startsWith('stop-'))).toBe(true)
    expect(day.stopNotes).toEqual({ 1: 'Pass 兌換 10:30–17:30', 3: '建議 18:00 前入場' })
    expect(day.stayOverrides).toEqual({ 1: 60, 2: 90, 3: 120 })
    expect(day.stopStartOverrides).toEqual({ 1: '10:30' })
    // 飯店→第一站、最後一站→飯店要重算；路線內的交通段照作者
    expect(day.segmentOverrides).toEqual({ 1: { mode: 'taxi', minutes: 25 }, 2: { mode: 'walk', minutes: 3 } })
    expect(day.title).toBe('松島 → 海雲台')
    expect(day.passIds).toEqual(['visit-busan-pass'])
  })

  it('接在後面：原本的站與覆寫不動、路線排在最後一個景點之後（結尾住宿還在最後），不帶指定開始時間', () => {
    const plan = myTrip()
    insertRouteDay(plan, extractRouteDay(route(), 1)!, { mode: 'append', dayIndex: 0 })
    const day = plan.days[0]
    const names = day.placeIds.map((id) => plan.customPlaces!.find((p) => p.id === id)!.name)
    expect(names).toEqual(['我的飯店', '西面', '南浦洞', '松島纜車', 'X the SKY', '汗蒸幕', '我的飯店'])
    expect(day.stopNotes).toEqual({ 1: '西面備註', 2: '南浦備註', 3: 'Pass 兌換 10:30–17:30', 5: '建議 18:00 前入場' })
    expect(day.stayOverrides).toEqual({ 1: 100, 2: 80, 3: 60, 4: 90, 5: 120 })
    expect(day.stopStartOverrides).toBeUndefined()
    // 南浦洞→新路線第一站的交通段清掉重算（原本是到飯店的計程車）
    expect(day.segmentOverrides).toEqual({ 0: { mode: 'walk', minutes: 5 }, 1: { mode: 'transit', minutes: 20 }, 3: { mode: 'taxi', minutes: 25 }, 4: { mode: 'walk', minutes: 3 } })
    expect(day.title).toBe('D1')
  })

  it('票券：取代改用路線的；接在後面兩邊都留', () => {
    const a = myTrip(); a.days[0].passIds = ['old-pass']
    insertRouteDay(a, extractRouteDay(route(), 1)!, { mode: 'replace', dayIndex: 0 })
    expect(a.days[0].passIds).toEqual(['visit-busan-pass'])
    const b = myTrip(); b.days[0].passIds = ['old-pass']
    insertRouteDay(b, extractRouteDay(route(), 1)!, { mode: 'append', dayIndex: 0 })
    expect(b.days[0].passIds).toEqual(['old-pass', 'visit-busan-pass'])
  })

  it('接在只有住宿的那天：放在住宿站後面', () => {
    const plan = myTrip()
    insertRouteDay(plan, extractRouteDay(route(), 1)!, { mode: 'append', dayIndex: 1 })
    const names = plan.days[1].placeIds.map((id) => plan.customPlaces!.find((p) => p.id === id)!.name)
    expect(names).toEqual(['我的飯店', '松島纜車', 'X the SKY', '汗蒸幕'])
  })

  it('新增一天放到最後', () => {
    const plan = myTrip()
    const res = insertRouteDay(plan, extractRouteDay(route(), 1)!, { mode: 'new-end' })
    expect(res).toEqual({ dayIndex: 2, added: 3 })
    expect(plan.days[2]).toMatchObject({ dayNumber: 3, title: '松島 → 海雲台', passIds: ['visit-busan-pass'] })
    expect(plan.days[2].placeIds).toHaveLength(3)
  })

  it('同一條路線加兩次：兩次的站各自獨立，不共用 id', () => {
    const plan = myTrip()
    const r = extractRouteDay(route(), 1)!
    insertRouteDay(plan, r, { mode: 'new-end' })
    insertRouteDay(plan, r, { mode: 'new-end' })
    const ids = [...plan.days[2].placeIds, ...plan.days[3].placeIds]
    expect(new Set(ids).size).toBe(6)
  })
})

describe('預設位置與目的地比對', () => {
  it('第一個沒排景點的天（只有住宿也算空）→ 取代；都排了 → 新增一天', () => {
    expect(suggestRouteTarget(myTrip())).toEqual({ mode: 'replace', dayIndex: 1 })
    const full = myTrip()
    full.days[1].placeIds.push('m-1')
    expect(suggestRouteTarget(full)).toEqual({ mode: 'new-end' })
  })
  it('每天景點數不算住宿站', () => {
    expect(dayContentStopCounts(myTrip())).toEqual([2, 0])
  })
  it('目的地比對', () => {
    expect(routeMatchesTrip({ cityId: 'busan' }, { cityId: 'busan' })).toBe(true)
    expect(routeMatchesTrip({ cityId: 'busan' }, { cityId: 'tokyo' })).toBe(false)
    expect(routeMatchesTrip({ cityId: 'busan', customDestination: '泰國曼谷' }, { cityId: 'busan', customDestination: '泰國曼谷' })).toBe(true)
    expect(routeMatchesTrip({ cityId: 'busan' }, { cityId: 'busan', customDestination: '泰國曼谷' })).toBe(false)
  })
})
