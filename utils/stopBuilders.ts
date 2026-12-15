// 新增站點／插入餐點用的純函式：建立各種新站點資料、複製成獨立站、
// 清掉插入位置的殘留逐站資料、算插入後的新順序。實際改行程見 composables/usePlannerStopInsert.ts。
import { CITY_MEAL_SUGGESTIONS } from '~/data/cityMealSuggestions'
import type { CityId, Place, PlannerState } from '~/types/travel'

type PlannerDay = PlannerState['days'][number]
export type MealType = 'breakfast' | 'lunch' | 'dinner'
export type InlineInsertKind = 'spot' | MealType | 'hotel'

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
}
const mealStayMinutes = (meal: MealType) => (meal === 'breakfast' ? 60 : 75)

let stopCloneSeq = 0
/**
 * 產生單站專屬獨立 ID 並複製一份地點資料存入 plan.customPlaces，
 * 徹底杜絕多站共用同一物件互相覆蓋。
 */
export function clonePlaceIntoPlan(basePlace: Place, plan: PlannerState, now = Date.now()): Place {
  if (!Array.isArray(plan.customPlaces)) {
    plan.customPlaces = []
  }
  stopCloneSeq += 1
  const uniqueId = `stop-${basePlace.cityId}-${now.toString(36)}-${stopCloneSeq.toString(36)}-${Math.random().toString(36).slice(2, 5)}`
  const cloned: Place = {
    ...basePlace,
    id: uniqueId,
    tags: [...(basePlace.tags || [])],
  }
  plan.customPlaces.push(cloned)
  return cloned
}

/** 清除指定索引上可能殘留的孤兒覆寫資料（新站不吃到先前刪站殘留的名稱／備註／停留／票券） */
export function clearStopMetadataAt(day: PlannerDay, idx: number) {
  if (day.stopNameOverrides && idx in day.stopNameOverrides) delete day.stopNameOverrides[idx]
  if (day.stopNotes && idx in day.stopNotes) delete day.stopNotes[idx]
  if (day.stayOverrides && idx in day.stayOverrides) delete day.stayOverrides[idx]
  if (day.stopStartOverrides && idx in day.stopStartOverrides) delete day.stopStartOverrides[idx]
  if (day.stopMealOverrides && idx in day.stopMealOverrides) delete day.stopMealOverrides[idx]
  if (day.tickets && idx in day.tickets) delete day.tickets[idx]
}

/**
 * 在 oldLength 站裡的 insertIdx 插入一站後的新順序：每格是原本第幾站，新站記 -1。
 * insertIdx 超出範圍會夾到頭尾。回傳實際插入位置與順序。
 */
export function insertionOrder(oldLength: number, insertIdx: number): { at: number; order: number[] } {
  const at = Math.max(0, Math.min(insertIdx, oldLength))
  const order: number[] = []
  for (let i = 0; i < oldLength; i++) {
    if (i === at) order.push(-1)
    order.push(i)
  }
  if (at >= oldLength) order.push(-1)
  return { at, order }
}

/** 一鍵插入的用餐節點：名稱帶城市在地推薦，座標借前一站（沒有就借第一站或城市第一個地點） */
export function buildMealPlace(input: {
  mealType: MealType
  cityId: CityId
  cityLabel: string
  country: string
  anchor?: Pick<Place, 'lat' | 'lng'> | null
  now?: number
}): Place {
  const { mealType } = input
  const mealLabel = MEAL_LABELS[mealType]
  return {
    id: `meal-${mealType}-${(input.now ?? Date.now()).toString(36)}`,
    name: CITY_MEAL_SUGGESTIONS[input.cityId]?.[mealType] || `${input.cityLabel}${mealLabel}`,
    cityId: input.cityId,
    cityName: input.cityLabel,
    country: input.country,
    category: '美食商圈',
    lat: input.anchor?.lat || 0,
    lng: input.anchor?.lng || 0,
    stayMinutes: mealStayMinutes(mealType),
    openHours: `${mealLabel}用餐時段`,
    summary: '可直接修改餐廳名稱、上下拖曳調整順序或微調用餐時間。',
    estimatedCostTwd: mealType === 'breakfast' ? 250 : 600,
    tags: ['美食', mealLabel],
  }
}

/** 插入點選「住宿」時，把搜尋到的地點轉成飯店站 */
export function buildInlineHotelPlace(place: Place, cityId: CityId, now = Date.now()): Place {
  return {
    ...place,
    id: `hotel-${cityId}-${now.toString(36)}`,
    category: '住宿區域',
    stayMinutes: 45,
    openHours: 'Check-in 15:00 / Check-out 11:00',
    tags: Array.from(new Set([...(place.tags || []), '住宿'])),
  }
}

/** 插入點選「早／午／晚餐」時，把搜尋到的餐廳標成那一餐 */
export function buildMealTaggedPlace(place: Place, mealType: MealType, now = Date.now()): Place {
  return {
    ...place,
    id: `meal-${mealType}-${now.toString(36)}`,
    stayMinutes: mealStayMinutes(mealType),
    tags: Array.from(new Set([...(place.tags || []), '美食', MEAL_LABELS[mealType]])),
  }
}

export interface IgCandidateLike {
  name: string
  note?: string
  sourceUrl?: string
  lat?: number
  lng?: number
  located: boolean
  displayAddress?: string
}

/** IG 靈感匯入的站點：沒定位就暫借參考點座標（再沒有就用釜山市中心，維持舊行為） */
export function buildIgImportPlace(input: {
  item: IgCandidateLike
  index: number
  cityId: CityId
  cityLabel: string
  country: string
  anchor?: Pick<Place, 'lat' | 'lng'> | null
  now?: number
}): Place {
  const { item } = input
  return {
    id: `ig-${input.cityId}-${(input.now ?? Date.now()).toString(36)}-${input.index}`,
    name: item.name.trim(),
    cityId: input.cityId,
    cityName: input.cityLabel,
    country: input.country,
    category: '景點',
    lat: item.located && typeof item.lat === 'number' ? item.lat : input.anchor?.lat || 35.1795,
    lng: item.located && typeof item.lng === 'number' ? item.lng : input.anchor?.lng || 128.9382,
    stayMinutes: 75,
    openHours: '',
    summary: item.located
      ? `從 IG 靈感匯入：${item.displayAddress || item.name}`
      : '從 IG 靈感匯入（尚未定位，可補貼 Google Maps 連結取得精準路線）。',
    estimatedCostTwd: 500,
    tags: ['IG 匯入'],
  }
}

/** IG 匯入的備註：原備註＋來源連結 */
export function igImportNote(item: IgCandidateLike): string {
  return [item.note?.trim(), item.sourceUrl?.trim()].filter(Boolean).join(' · ')
}

/** 搜尋不到本地景點時，用 geocode 結果建立自訂站點 */
export function buildGeocodedPlace(input: {
  keyword: string
  lat: number
  lng: number
  displayName?: string
  cityId: CityId
  cityLabel: string
  country: string
  now?: number
}): Place {
  return {
    id: `custom-${input.cityId}-${(input.now ?? Date.now()).toString(36)}`,
    name: input.keyword,
    cityId: input.cityId,
    cityName: input.cityLabel,
    country: input.country,
    category: '景點',
    lat: input.lat,
    lng: input.lng,
    stayMinutes: 90,
    openHours: '',
    summary: `已定位：${input.displayName?.split(',').slice(0, 2).join(' ') || input.keyword}`,
    estimatedCostTwd: 500,
    tags: ['自訂', '必去'],
  }
}
