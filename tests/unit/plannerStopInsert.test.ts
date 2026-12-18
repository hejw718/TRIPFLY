import { describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { usePlannerStopInsert } from '~/composables/usePlannerStopInsert'
import type { Place, PlannerState } from '~/types/travel'
import {
  buildGeocodedPlace,
  buildIgImportPlace,
  buildInlineHotelPlace,
  buildMealPlace,
  buildMealTaggedPlace,
  clearStopMetadataAt,
  clonePlaceIntoPlan,
  igImportNote,
  insertionOrder,
} from '~/utils/stopBuilders'
import { makePlace, makeState } from './fixtures'

const NOW = 1_700_000_000_000
const stamp = NOW.toString(36)

describe('utils/stopBuilders', () => {
  it('插入位置的新順序：新站記 -1，超出範圍夾到頭尾', () => {
    expect(insertionOrder(3, 1)).toEqual({ at: 1, order: [0, -1, 1, 2] })
    expect(insertionOrder(3, 0)).toEqual({ at: 0, order: [-1, 0, 1, 2] })
    expect(insertionOrder(3, 3)).toEqual({ at: 3, order: [0, 1, 2, -1] })
    expect(insertionOrder(3, 99)).toEqual({ at: 3, order: [0, 1, 2, -1] })
    expect(insertionOrder(2, -5)).toEqual({ at: 0, order: [-1, 0, 1] })
    expect(insertionOrder(0, 0)).toEqual({ at: 0, order: [-1] })
  })

  it('清掉指定位置殘留的名稱、備註、停留、指定時間、餐別、票券，其他位置不動', () => {
    const day = {
      dayNumber: 1,
      title: 'D1',
      placeIds: [],
      stopNameOverrides: { 1: '舊名', 2: '留著' },
      stopNotes: { 1: '舊備註' },
      stayOverrides: { 1: 30 },
      stopStartOverrides: { 1: '10:00' },
      stopMealOverrides: { 1: 'none' as const },
      tickets: { 1: { purchased: true } },
    } as PlannerState['days'][number]
    clearStopMetadataAt(day, 1)
    expect(day.stopNameOverrides).toEqual({ 2: '留著' })
    expect(day.stopNotes).toEqual({})
    expect(day.stayOverrides).toEqual({})
    expect(day.stopStartOverrides).toEqual({})
    expect(day.stopMealOverrides).toEqual({})
    expect(day.tickets).toEqual({})
  })

  it('複製成獨立站：新 id、標籤是新陣列、存進 customPlaces', () => {
    const plan = makeState()
    const base = makePlace('a', 35, 129, { tags: ['夜景'] })
    const c1 = clonePlaceIntoPlan(base, plan, NOW)
    const c2 = clonePlaceIntoPlan(base, plan, NOW)
    expect(c1.id).toMatch(new RegExp(`^stop-busan-${stamp}-`))
    expect(c1.id).not.toBe(c2.id)
    expect(c1.tags).toEqual(['夜景'])
    expect(c1.tags).not.toBe(base.tags)
    expect(plan.customPlaces!.map((p) => p.id)).toEqual([c1.id, c2.id])
  })

  it('用餐節點：名稱用城市在地推薦，沒有就用「城市＋餐別」，座標借參考點', () => {
    const lunch = buildMealPlace({ mealType: 'lunch', cityId: 'busan', cityLabel: '釜山', country: '韓國', anchor: { lat: 35.1, lng: 129 }, now: NOW })
    expect(lunch).toMatchObject({
      id: `meal-lunch-${stamp}`,
      category: '美食商圈',
      lat: 35.1,
      lng: 129,
      stayMinutes: 75,
      openHours: '午餐用餐時段',
      estimatedCostTwd: 600,
      tags: ['美食', '午餐'],
    })
    expect(lunch.name).toBe('札嘎其海鮮市場 / BIFF 廣場黑糖餅')
    const breakfast = buildMealPlace({ mealType: 'breakfast', cityId: 'nowhere' as any, cityLabel: '冰島', country: '', now: NOW })
    expect(breakfast).toMatchObject({ name: '冰島早餐', stayMinutes: 60, estimatedCostTwd: 250, lat: 0, lng: 0 })
  })

  it('插入點選住宿或某一餐：轉成飯店站／標上餐別，標籤不重複', () => {
    const place = makePlace('x', 35, 129, { tags: ['美食', '住宿'] })
    expect(buildInlineHotelPlace(place, 'busan', NOW)).toMatchObject({
      id: `hotel-busan-${stamp}`,
      category: '住宿區域',
      stayMinutes: 45,
      tags: ['美食', '住宿'],
    })
    expect(buildMealTaggedPlace(place, 'dinner', NOW)).toMatchObject({
      id: `meal-dinner-${stamp}`,
      stayMinutes: 75,
      tags: ['美食', '住宿', '晚餐'],
    })
  })

  it('IG 匯入：有定位用自己的座標，沒定位借參考點並註明；備註接上來源連結', () => {
    const base = { cityId: 'busan' as const, cityLabel: '釜山', country: '韓國', anchor: { lat: 1, lng: 2 }, now: NOW }
    const located = buildIgImportPlace({ ...base, index: 0, item: { name: ' 咖啡廳 ', located: true, lat: 35, lng: 129, displayAddress: '海雲台' } })
    expect(located).toMatchObject({ id: `ig-busan-${stamp}-0`, name: '咖啡廳', lat: 35, lng: 129, summary: '從 IG 靈感匯入：海雲台' })
    const unlocated = buildIgImportPlace({ ...base, index: 1, item: { name: '秘境', located: false } })
    expect(unlocated).toMatchObject({ lat: 1, lng: 2 })
    expect(unlocated.summary).toContain('尚未定位')
    expect(igImportNote({ name: 'x', located: false, note: ' 必吃 ', sourceUrl: 'https://ig/p/1' })).toBe('必吃 · https://ig/p/1')
    expect(igImportNote({ name: 'x', located: false })).toBe('')
  })

  it('geocode 結果：摘要取地址前兩段', () => {
    const p = buildGeocodedPlace({ keyword: '甘川洞', lat: 35.09, lng: 129.01, displayName: '甘川洞, 沙下區, 釜山, 韓國', cityId: 'busan', cityLabel: '釜山', country: '韓國', now: NOW })
    expect(p).toMatchObject({ id: `custom-busan-${stamp}`, name: '甘川洞', stayMinutes: 90, summary: '已定位：甘川洞  沙下區', tags: ['自訂', '必去'] })
  })
})

// 釜山三站＋東京一站（約 900 公里外，用來觸發遠站確認）
const busanA = makePlace('a', 35.158, 129.16, { name: '海雲台' })
const busanB = makePlace('b', 35.153, 129.118, { name: '廣安里' })
const busanC = makePlace('c', 35.098, 129.03, { name: '南浦洞' })
const tokyo = makePlace('t', 35.659, 139.7, { name: '澀谷' })

function setup(dayPlaces: Place[], extra: Place[] = []) {
  const all = new Map([...dayPlaces, ...extra].map((p) => [p.id, p]))
  const state = ref<PlannerState>(
    makeState({ days: [{ dayNumber: 1, title: 'D1', placeIds: dayPlaces.map((p) => p.id) }], customPlaces: [] }),
  )
  const currentDay = computed(() => state.value.days[0])
  const currentDayPlaces = computed(() =>
    currentDay.value.placeIds.map((id) => all.get(id) || state.value.customPlaces!.find((p) => p.id === id)!),
  )
  const confirms: Array<{ title: string; action: () => void }> = []
  const deps = {
    pushUndoSnapshot: vi.fn(),
    showActionToast: vi.fn(),
    remapDayIndexMaps: vi.fn(),
    askConfirm: vi.fn((title: string, _m: string, _l: string, action: () => void) => {
      confirms.push({ title, action })
    }),
    geocode: vi.fn(async () => ({ found: true, lat: 35.1, lng: 129.05, displayName: '甘川洞, 沙下區' })),
  }
  const searchQuery = ref('')
  let seq = 0
  const api = usePlannerStopInsert({
    state,
    currentDay,
    currentDayPlaces,
    isReadonly: computed(() => false),
    currentCityLabel: computed(() => '釜山'),
    searchQuery,
    resolvePlaceById: (id) => all.get(id),
    clonePlaceAsIndependentStop: (p) => {
      const c = { ...p, id: `clone-${p.id}-${++seq}` }
      state.value.customPlaces!.push(c)
      return c
    },
    now: () => NOW,
    ...deps,
  })
  return { api, state, deps, confirms, searchQuery }
}

describe('usePlannerStopInsert', () => {
  it('站間插入景點：複製成獨立站、插在指定位置並重映逐站資料', () => {
    const { api, state, deps } = setup([busanA, busanB])
    const onAdded = vi.fn()
    api.insertPlaceAt(1, busanC, false, { onAdded })
    expect(state.value.days[0].placeIds).toEqual(['a', 'clone-c-1', 'b'])
    expect(deps.remapDayIndexMaps).toHaveBeenCalledWith(state.value.days[0], [0, -1, 1])
    expect(onAdded).toHaveBeenCalledTimes(1)
  })

  it('插入點選晚餐：存成標好餐別的站，插完切回景點', () => {
    const { api, state } = setup([busanA, busanB])
    api.inlineInsertKind.value = 'dinner'
    api.insertPlaceAt(2, busanC, false)
    expect(state.value.days[0].placeIds[2]).toBe(`meal-dinner-${stamp}`)
    expect(state.value.customPlaces!.at(-1)!.tags).toContain('晚餐')
    expect(api.inlineInsertKind.value).toBe('spot')
  })

  it('插入點選住宿：建立飯店站，行程還沒有飯店時順便設成住宿', () => {
    const { api, state } = setup([busanA, busanB])
    api.inlineInsertKind.value = 'hotel'
    api.insertPlaceAt(0, busanC, false)
    const id = `hotel-busan-${stamp}`
    expect(state.value.days[0].placeIds[0]).toBe(id)
    expect(state.value.hotel?.id).toBe(id)
    expect(api.inlineInsertKind.value).toBe('spot')
  })

  it('一鍵插入早餐：名稱帶在地推薦、座標借前一站', () => {
    const { api, state } = setup([busanA, busanB])
    api.insertMealAt(1, 'breakfast')
    const meal = state.value.customPlaces!.at(-1)!
    expect(state.value.days[0].placeIds).toEqual(['a', meal.id, 'b'])
    expect(meal).toMatchObject({ name: '西面豬肉湯飯一條街', lat: busanA.lat, lng: busanA.lng, country: '韓國' })
  })

  it('孤立遠站先確認：取消什麼都不加，確認後才插入並捲動', () => {
    const { api, state, confirms } = setup([busanA, busanB])
    const onAdded = vi.fn()
    api.insertPlaceAt(2, tokyo, false, { onAdded })
    expect(confirms[0].title).toBe('「澀谷」離今天其他站點很遠，確定加入？')
    expect(state.value.days[0].placeIds).toEqual(['a', 'b'])
    expect(onAdded).not.toHaveBeenCalled()
    confirms[0].action()
    expect(state.value.days[0].placeIds).toEqual(['a', 'b', 'clone-t-1'])
    expect(onAdded).toHaveBeenCalledTimes(1)
  })

  it('景點資料庫一鍵加入：順路在最後就放最後、清掉殘留資料、存復原點並說明位置', () => {
    const { api, state, deps } = setup([busanA, busanB], [busanC])
    state.value.days[0].stopNotes = { 2: '刪站殘留' }
    api.addPlaceToCurrentDay('c')
    expect(state.value.days[0].placeIds).toEqual(['a', 'b', 'clone-c-1'])
    expect(state.value.days[0].stopNotes).toEqual({})
    expect(deps.pushUndoSnapshot).toHaveBeenCalledTimes(1)
    expect(deps.showActionToast).toHaveBeenCalledWith('已加入「南浦洞」，排在今天最後', true)
    api.addPlaceToCurrentDay('not-exist')
    expect(deps.pushUndoSnapshot).toHaveBeenCalledTimes(1)
  })

  it('IG 匯入：整批加入並寫備註；同批彼此靠近的遠站不用確認（整批換城市）', () => {
    const { api, state, deps, confirms } = setup([busanA, busanB])
    api.handleImportIgCandidates([
      { name: '澀谷 A', located: true, lat: 35.659, lng: 139.7, note: '必去' },
      { name: '澀谷 B', located: true, lat: 35.66, lng: 139.71 },
    ])
    expect(confirms).toHaveLength(0)
    expect(state.value.days[0].placeIds.slice(2)).toEqual([`ig-busan-${stamp}-0`, `ig-busan-${stamp}-1`])
    expect(state.value.days[0].stopNotes).toEqual({ 2: '必去' })
    expect(deps.showActionToast).toHaveBeenCalledWith('已從 IG 靈感匯入 2 個站點', true)
  })

  it('IG 匯入：單獨一個遠站要先確認整批', () => {
    const { api, state, confirms } = setup([busanA, busanB])
    api.handleImportIgCandidates([
      { name: '澀谷', located: true, lat: 35.659, lng: 139.7 },
      { name: '秘境', located: false },
    ])
    expect(confirms[0].title).toBe('有 1 個站點離今天其他站點很遠，確定加入？')
    expect(state.value.days[0].placeIds).toHaveLength(2)
    confirms[0].action()
    expect(state.value.days[0].placeIds).toHaveLength(4)
  })

  it('IG 匯入：真的加入後才通知面板清空；按「先不要」不通知（保留清單）', () => {
    const { api, state, confirms } = setup([busanA, busanB])
    const onImported = vi.fn()
    api.handleImportIgCandidates([{ name: '澀谷', located: true, lat: 35.659, lng: 139.7 }], onImported)
    expect(confirms).toHaveLength(1)
    // 沒按確定（=先不要）：不加站、不通知
    expect(state.value.days[0].placeIds).toHaveLength(2)
    expect(onImported).not.toHaveBeenCalled()
    confirms[0].action()
    expect(onImported).toHaveBeenCalledTimes(1)

    const direct = vi.fn()
    api.handleImportIgCandidates([{ name: '秘境', located: false }], direct)
    expect(confirms).toHaveLength(1)
    expect(direct).toHaveBeenCalledTimes(1)
  })

  it('搜尋不到時用 geocode 定位加入，清空搜尋字；找不到給提示', async () => {
    const { api, state, deps, searchQuery } = setup([busanA, busanB])
    searchQuery.value = ' 甘川洞 '
    await api.searchAndAddCustomPlace()
    expect(deps.geocode).toHaveBeenCalledWith({ q: '甘川洞', city: 'busan' })
    expect(state.value.days[0].placeIds.at(-1)).toBe(`custom-busan-${stamp}`)
    expect(searchQuery.value).toBe('')
    expect(api.geocodeFeedback.value).toBe('')
    expect(deps.showActionToast).toHaveBeenCalledWith('已定位「甘川洞」並加入，排在今天最後', true)
    expect(deps.pushUndoSnapshot).toHaveBeenCalledTimes(1)
    expect(api.geocodingCustom.value).toBe(false)

    deps.geocode.mockResolvedValueOnce({ found: false } as any)
    searchQuery.value = '不存在'
    await api.searchAndAddCustomPlace()
    expect(api.geocodeFeedback.value).toBe('找不到「不存在」的精準座標，建議改輸入完整地標或英文名再試。')

    deps.geocode.mockRejectedValueOnce(new Error('down'))
    await api.searchAndAddCustomPlace()
    expect(api.geocodeFeedback.value).toBe('定位服務暫時無回應，請稍後再試。')
  })
})
