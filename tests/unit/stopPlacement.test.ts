import { describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { usePlannerHotels } from '~/composables/usePlannerHotels'
import { usePlannerStopInsert } from '~/composables/usePlannerStopInsert'
import type { HotelStayItem, Place, PlannerState } from '~/types/travel'
import {
  bestInsertIndex,
  findScheduledCopies,
  scheduledDayNumbersByName,
  scheduledDaysOf,
} from '~/utils/stopPlacement'
import { flightSummaryLabel, tripReadinessIssues } from '~/utils/tripReadiness'
import { makePlace, makeState } from './fixtures'

// 釜山由東到西：海雲台 → 廣安里 → 西面 → 南浦洞 → 甘川洞
const haeundae = makePlace('haeundae', 35.158, 129.16, { name: '海雲台' })
const gwangalli = makePlace('gwangalli', 35.153, 129.118, { name: '廣安里' })
const seomyeon = makePlace('seomyeon', 35.157, 129.059, { name: '西面商圈' })
const nampo = makePlace('nampo', 35.098, 129.03, { name: '南浦洞' })
const gamcheon = makePlace('gamcheon', 35.097, 129.011, { name: '甘川洞文化村', category: '文化古蹟' })
const hotel = makePlace('hotel-busan-1', 35.157, 129.06, { name: '樂天飯店', category: '住宿區域' })
const airport = makePlace('pus', 35.173, 128.946, { name: '金海國際機場', tags: ['機場'] })
const bbq = makePlace('bbq', 35.16, 129.165, { name: '伍班長烤肉', category: '知名餐廳' })
const placeholder = makePlace('stop-busan-x1', 35.157, 129.059, { name: '住宿（暫以西面站出發）', category: '住宿區域' })

describe('bestInsertIndex：新景點放在最順路的位置', () => {
  it('夾在兩站中間比較順就插中間', () => {
    expect(bestInsertIndex([haeundae, seomyeon], gwangalli)).toBe(1)
  })

  it('不放在開頭的飯店前、結尾的飯店／機場後', () => {
    expect(bestInsertIndex([hotel, haeundae, hotel], seomyeon)).toBe(1)
    expect(bestInsertIndex([hotel, seomyeon, airport], gamcheon)).toBe(2)
  })

  it('一般景點不排在晚餐後面，餐廳可以', () => {
    const day = [hotel, haeundae, bbq]
    const meal = (i: number) => (i === 2 ? '晚餐' : null)
    expect(bestInsertIndex(day, gamcheon, meal)).toBeLessThanOrEqual(2)
    expect(bestInsertIndex(day, makePlace('cafe', 35.16, 129.166, { name: '海雲台咖啡廳', category: '知名餐廳' }), meal)).toBe(3)
  })

  it('整天只有機場／飯店：落地日接在飯店後，回程日插在機場前', () => {
    expect(bestInsertIndex([airport, hotel], seomyeon)).toBe(2)
    expect(bestInsertIndex([hotel, airport], seomyeon)).toBe(1)
    expect(bestInsertIndex([placeholder], seomyeon)).toBe(1)
    expect(bestInsertIndex([], seomyeon)).toBe(0)
  })

  it('沒有座標的地點放在結尾飯店前', () => {
    expect(bestInsertIndex([hotel, haeundae, hotel], makePlace('x', 0, 0, { name: '秘境' }))).toBe(2)
  })
})

describe('找重複的景點', () => {
  it('複本換了 id 也認得（同名），飯店、佔位、空白餐點卡不算', () => {
    const copy = { ...gamcheon, id: 'stop-busan-abc' }
    const days = [[hotel, seomyeon], [placeholder, copy, makePlace('meal-lunch-1', 35, 129, { name: '午餐' })]]
    expect(findScheduledCopies(days, gamcheon)).toEqual([{ dayIndex: 1, stopIndex: 1 }])
    expect(findScheduledCopies(days, hotel)).toEqual([])
    const map = scheduledDayNumbersByName([[seomyeon, hotel], [seomyeon, copy]])
    expect(scheduledDaysOf(map, seomyeon)).toEqual([1, 2])
    expect(scheduledDaysOf(map, gamcheon)).toEqual([2])
    expect(scheduledDaysOf(map, hotel)).toEqual([])
  })
})

describe('usePlannerStopInsert：加景點', () => {
  function setup(days: Place[][], current = 0, extra: Partial<Parameters<typeof usePlannerStopInsert>[0]> = {}) {
    const all = new Map([haeundae, gwangalli, seomyeon, nampo, gamcheon, hotel, bbq, placeholder].map((p) => [p.id, p]))
    const state = ref<PlannerState>(makeState({
      days: days.map((d, i) => ({ dayNumber: i + 1, title: `D${i + 1}`, placeIds: d.map((p) => p.id) })),
      customPlaces: [],
    }))
    const currentDay = computed(() => state.value.days[current])
    const resolve = (id: string) => all.get(id) || state.value.customPlaces!.find((p) => p.id === id)
    const confirms: Array<{ title: string; message: string; action: () => void }> = []
    const toast = vi.fn()
    const undo = vi.fn()
    let seq = 0
    const api = usePlannerStopInsert({
      state,
      currentDay,
      currentDayPlaces: computed(() => currentDay.value.placeIds.map((id) => resolve(id)!)),
      isReadonly: computed(() => false),
      currentCityLabel: computed(() => '釜山'),
      searchQuery: ref(''),
      resolvePlaceById: resolve,
      clonePlaceAsIndependentStop: (p) => {
        const c = { ...p, id: `stop-${p.id}-${++seq}` }
        state.value.customPlaces!.push(c)
        return c
      },
      remapDayIndexMaps: vi.fn(),
      pushUndoSnapshot: undo,
      showActionToast: toast,
      askConfirm: vi.fn((title: string, message: string, _l: string, action: () => void) => {
        confirms.push({ title, message, action })
      }),
      mealLabelAt: (idx) => (resolve(currentDay.value.placeIds[idx])?.id === 'bbq' ? '晚餐' : null),
      now: () => 1,
      ...extra,
    })
    return { api, state, confirms, toast, undo }
  }

  it('排進去會讓別站超過營業時間：提示點名哪站、幾點、幾點關', () => {
    const { api, toast } = setup([[haeundae, nampo]], 0, {
      newHoursClashText: (_places, trial) =>
        trial.some((p) => p.name === '廣安里') ? '注意：「南浦洞」會排到 18:10–19:40，但 19:00 就關了' : '',
    })
    api.addPlaceToCurrentDay('gwangalli')
    expect(toast).toHaveBeenCalledWith('已加入「廣安里」，排在「海雲台」之後。注意：「南浦洞」會排到 18:10–19:40，但 19:00 就關了', true)
  })

  it('插在順路的位置並說明排在哪', () => {
    const { api, state, toast, undo } = setup([[haeundae, nampo]])
    api.addPlaceToCurrentDay('gwangalli')
    expect(state.value.days[0].placeIds).toEqual(['haeundae', 'stop-gwangalli-1', 'nampo'])
    expect(toast).toHaveBeenCalledWith('已加入「廣安里」，排在「海雲台」之後', true)
    expect(undo).toHaveBeenCalledTimes(1)
  })

  it('白天景點不排到晚餐後面', () => {
    const { api, state } = setup([[hotel, haeundae, bbq]])
    api.addPlaceToCurrentDay('gamcheon')
    const ids = state.value.days[0].placeIds
    expect(ids.indexOf('stop-gamcheon-1')).toBeLessThan(ids.indexOf('bbq'))
  })

  it('今天已經排了：先問，取消就不加；確定才加', () => {
    const { api, state, confirms, undo } = setup([[haeundae, gamcheon]])
    api.addPlaceToCurrentDay('gamcheon')
    expect(confirms[0].title).toBe('「甘川洞文化村」今天已經排了')
    expect(confirms[0].message).toBe('它是今天第 2 站。確定要再加一次嗎？')
    expect(state.value.days[0].placeIds).toHaveLength(2)
    expect(undo).not.toHaveBeenCalled()
    confirms[0].action()
    expect(state.value.days[0].placeIds).toHaveLength(3)
  })

  it('別天排過（複本也算）：問要不要今天再排一次', () => {
    const { api, state, confirms } = setup([[seomyeon], [haeundae]], 1)
    state.value.customPlaces!.push({ ...seomyeon, id: 'stop-copy' })
    state.value.days[0].placeIds = ['stop-copy']
    api.addPlaceToCurrentDay('seomyeon')
    expect(confirms[0].title).toBe('「西面商圈」已經排在 D1')
    expect(confirms[0].message).toBe('確定要在今天（D2）再排一次嗎？')
  })
})

describe('usePlannerHotels：填飯店', () => {
  function setup(days: string[][], customPlaces: Place[] = []) {
    const state = ref<PlannerState>(makeState({
      days: days.map((ids, i) => ({ dayNumber: i + 1, title: `D${i + 1}`, placeIds: ids })),
      customPlaces,
    }))
    const api = usePlannerHotels({ state, currentDay: computed(() => state.value.days[0]), isReadonly: computed(() => false), askConfirm: vi.fn(), now: () => 1_000_000 })
    return { api, state }
  }

  it('還沒有飯店時，第一間預設住到最後一天', () => {
    const { api } = setup([[], [], [], []])
    expect([api.newHotelCheckInDay.value, api.newHotelCheckOutDay.value]).toEqual([1, 4])
    expect(setup([[]]).api.newHotelCheckOutDay.value).toBe(2)
  })

  it('各天的住宿佔位複本（id 已換成 stop-xxx）也一起換成真飯店', () => {
    const ph1 = makePlace('hotel-placeholder-busan', 35.157, 129.059, { name: '住宿（暫以西面站出發）', category: '住宿區域' })
    const ph2 = { ...ph1, id: 'stop-busan-2' }
    const ph3 = { ...ph1, id: 'stop-busan-3' }
    const { api, state } = setup([['pus', ph1.id, 'a'], [ph2.id, 'b'], [ph3.id, 'pus']], [ph1, ph2, ph3])
    api.setTripHotel(makePlace('g1', 35.157, 129.06, { name: '樂天飯店' }))
    const id = state.value.hotels![0].id
    expect(state.value.days.map((d) => d.placeIds)).toEqual([['pus', id, 'a'], [id, 'b'], [id, 'pus']])
    expect(state.value.hotels![0]).toMatchObject({ checkInDay: 1, checkOutDay: 3 })
    expect(state.value.customPlaces!.map((p) => p.id)).toEqual([id])
  })
})

describe('tripReadinessIssues：STEP 4 出發前檢查', () => {
  const stay = (checkInDay: number, checkOutDay: number): HotelStayItem => ({ id: `h${checkInDay}`, place: hotel, checkInDay, checkOutDay })
  const slot = (a: string, d: string) => ({ arrivalTime: a, departTime: d })

  it('都沒問題：只剩預估班機的提醒', () => {
    const issues = tripReadinessIssues({
      days: [
        { places: [airport, hotel, seomyeon], timeline: [slot('14:00', '15:00'), slot('15:30', '16:00'), slot('16:10', '18:00')] },
        { places: [hotel, haeundae], timeline: [slot('09:30', '09:45'), slot('10:20', '12:00')] },
      ],
      hotels: [stay(1, 2)],
      flight: { arrivalTime: '14:00', departureTime: '14:00' },
    })
    expect(issues.map((i) => [i.id, i.level])).toEqual([['flight-estimate', 'info']])
  })

  it('重複的站、排到太晚、沒住宿的晚上都列出來', () => {
    const copy = { ...gamcheon, id: 'stop-x' }
    const issues = tripReadinessIssues({
      days: [
        { places: [hotel, seomyeon], timeline: [slot('09:30', '09:45'), slot('10:00', '12:00')] },
        { places: [hotel, haeundae, bbq, gamcheon, copy], timeline: [slot('09:30', '09:45'), slot('10:00', '12:00'), slot('17:00', '18:30'), slot('19:25', '21:15'), slot('21:30', '23:20')] },
        { places: [hotel, airport], timeline: [slot('09:00', '09:15'), slot('11:00', '14:00')] },
      ],
      hotels: [stay(1, 2)],
      flight: { arrivalTime: '14:00', departureTime: '14:00', outboundFlightNo: 'BR170' },
    })
    expect(issues.map((i) => i.title)).toEqual([
      '「甘川洞文化村」排了 2 次',
      'D2 排到 23:20',
      '第 2 晚還沒有住宿',
    ])
    expect(issues[0].goTo).toEqual({ step: 3, dayIndex: 1 })
    expect(issues[2].goTo).toEqual({ step: 2 })
  })

  it('跨過午夜算隔天；回程機場等紅眼班機不算太晚；一間都沒住宿時說還沒填', () => {
    const issues = tripReadinessIssues({
      days: [
        { places: [seomyeon, nampo], timeline: [slot('20:00', '23:30'), slot('23:50', '01:10')] },
        { places: [haeundae, airport], timeline: [slot('18:00', '20:00'), slot('21:00', '23:55')] },
      ],
      hotels: [],
    })
    expect(issues.map((i) => i.title)).toEqual(['D1 排到 隔天 01:10', '還沒填住宿'])
  })

  it('有填班號才算「航班已填」', () => {
    expect(flightSummaryLabel({ arrivalTime: '14:00', departureTime: '14:00' })).toBe('航班時間預估')
    expect(flightSummaryLabel({ arrivalTime: '14:00', departureTime: '14:00', returnFlightNo: 'BR169' })).toBe('航班已填')
    expect(flightSummaryLabel(undefined)).toBe('')
  })
})
