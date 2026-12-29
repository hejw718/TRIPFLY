import { getPlaceById } from '~/data/places'
import { evaluateDayEfficiency, isAirportPlace, isFullDayAttraction, isHotelPlace } from '~/utils/routeMath'
import type { Place, PublicItinerary } from '~/types/travel'

/**
 * 行程攻略的「快速情境」標籤：每個都要有資料依據，不憑感覺貼。
 *   first   首次出發：作者把它定位成新手／經典路線（標題或風格寫了）
 *   slow    不趕路慢走：作者寫了慢旅／不趕路／放空，或「平均每天 ≤ 2.5 站、沒有一天超過 3 站」
 *           （樂園這種整天的景點只算 1 站，所以有整天景點、或寫了快閃的不套站數規則）
 *   food    美食逛街：風格寫了美食／購物，或站點有四成以上是餐廳、美食商圈
 *   smooth  順路不回頭：每一天都過規劃器同一套順路分數（evaluateDayEfficiency ≥ 85）
 * 「免轉車」沒有轉乘資料可以判斷，所以不做這個標籤，改用算得出來的「順路不回頭」。
 */
export type ItinerarySceneId = 'first' | 'slow' | 'food' | 'smooth'

export const ITINERARY_SCENES: ReadonlyArray<{ id: ItinerarySceneId; label: string }> = [
  { id: 'first', label: '首次出發' },
  { id: 'slow', label: '不趕路慢走' },
  { id: 'food', label: '美食逛街' },
  { id: 'smooth', label: '順路不回頭' }
]

const SMOOTH_SCORE = 85
const FOOD_CATEGORIES = new Set(['知名餐廳', '美食商圈'])

function dayPlaces(trip: PublicItinerary): Place[][] {
  return trip.days.map((day) =>
    day.stops
      .map((stop) => trip.customPlaces?.find((p) => p.id === stop.placeId) || getPlaceById(stop.placeId))
      .filter((p): p is Place => Boolean(p))
  )
}

const cache = new WeakMap<PublicItinerary, Set<ItinerarySceneId>>()

export function itineraryScenes(trip: PublicItinerary): Set<ItinerarySceneId> {
  const hit = cache.get(trip)
  if (hit) return hit
  const text = `${trip.title} ${trip.travelStyle}`
  const days = dayPlaces(trip)
  const sights = days.flat().filter((p) => !isAirportPlace(p) && !isHotelPlace(p))
  const scenes = new Set<ItinerarySceneId>()

  if (/新手|首次|第一次|經典/.test(text)) scenes.add('first')

  const perDayCounts = days.map((d) => d.filter((p) => !isAirportPlace(p) && !isHotelPlace(p)).length)
  const avg = perDayCounts.length ? sights.length / perDayCounts.length : 0
  const lightDays = sights.length > 0 && avg <= 2.5 && perDayCounts.every((n) => n <= 3)
  const hasFullDay = sights.some((p) => isFullDayAttraction(p))
  if (/慢旅|不趕路|漫步|悠閒|放空/.test(text) || (lightDays && !hasFullDay && !/快閃|衝刺/.test(text))) scenes.add('slow')

  const foodShare = sights.length ? sights.filter((p) => FOOD_CATEGORIES.has(p.category)).length / sights.length : 0
  if (/美食|購物|逛街/.test(trip.travelStyle) || foodShare >= 0.4) scenes.add('food')

  const scored = days.filter((d) => d.length >= 3)
  if (scored.length > 0 && scored.every((d) => evaluateDayEfficiency(d).score >= SMOOTH_SCORE)) scenes.add('smooth')

  cache.set(trip, scenes)
  return scenes
}

/** 卡片上的一句話亮點：順路就先講順路，再接作者寫的第一個亮點（沒有就用旅遊風格） */
export function itineraryPitch(trip: PublicItinerary): string {
  // 心得與站方說明擇一：有站方說明就用說明，不再顯示心得（highlights[0]）
  const first = trip.authorBio || trip.highlights?.[0] || trip.travelStyle
  return itineraryScenes(trip).has('smooth') ? `每天動線都順路，${first}` : first
}
