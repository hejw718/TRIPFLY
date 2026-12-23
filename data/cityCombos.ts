// 多城市行程（2026-12-23 靖雯定案）
// - 最多 2 個城市，只做陸路接得上的組合（換城市那天的交通查得到、排得準）
// - 第一個城市進、第二個城市出；每城住幾晚先自動分，使用者可以加減
// - 行程的 cityId 用「A-B」組合代號（沿用原本的 seoul-busan），各處用 comboParts 拆回兩個城市
import type { CityId } from '~/types/travel'

export type ComboCityId = 'seoul-busan' | 'busan-seoul' | 'tokyo-kansai' | 'kansai-tokyo' | 'kansai-shikoku' | 'shikoku-kansai'
export type BaseCityId = Exclude<CityId, ComboCityId>

export interface CityPair {
  a: BaseCityId
  b: BaseCityId
  /** 換城市的交通（兩個方向一樣），建立行程時顯示 */
  transfer: string
}

// 交通時間查證：
// - KTX 首爾站⇄釜山站多數班次約 2 小時 40 分（2026-12-19 hantabi/koreaera）
// - 東京⇄新大阪 のぞみ全部 2 小時 30 分內、最快約 2 小時 21–22 分（2026-12-23 ekitan、JR 東海 2020 改正新聞）
// - 新大阪⇄高松：新幹線到岡山轉快速マリンライナー，最快約 1 小時 51 分（2026-12-23 ekitan）
export const CITY_PAIRS: CityPair[] = [
  { a: 'seoul', b: 'busan', transfer: 'KTX 約 2 小時 40 分' },
  { a: 'tokyo', b: 'kansai', transfer: '新幹線約 2 小時 30 分' },
  { a: 'kansai', b: 'shikoku', transfer: '新幹線到岡山轉 JR 約 2 小時' }
]

/** 至少 3 天（第 1 晚住第一城、最後一晚住第二城）才能排兩個城市 */
export const MULTI_CITY_MIN_DAYS = 3

const pairOf = (a: string, b: string) =>
  CITY_PAIRS.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a)) || null

/** 組合代號拆成 [先去, 後去]；不是組合回 null */
export function comboParts(cityId: string | undefined | null): [BaseCityId, BaseCityId] | null {
  if (!cityId) return null
  const [a, b, ...rest] = cityId.split('-')
  if (!a || !b || rest.length || !pairOf(a, b)) return null
  return [a as BaseCityId, b as BaseCityId]
}

export function comboIdFor(first: string, second: string): ComboCityId | null {
  return pairOf(first, second) ? (`${first}-${second}` as ComboCityId) : null
}

export const COMBO_CITY_IDS: ComboCityId[] = CITY_PAIRS.flatMap((p) => [`${p.a}-${p.b}`, `${p.b}-${p.a}`] as ComboCityId[])

/** 這個城市可以接哪些第二城 */
export function comboPartners(cityId: string): Array<{ cityId: BaseCityId; transfer: string }> {
  return CITY_PAIRS.flatMap((p) =>
    p.a === cityId ? [{ cityId: p.b, transfer: p.transfer }] : p.b === cityId ? [{ cityId: p.a, transfer: p.transfer }] : []
  )
}

export function comboTransfer(cityId: string): string | null {
  const parts = comboParts(cityId)
  return parts ? pairOf(parts[0], parts[1])!.transfer : null
}

/** 組合城市的每一項資料：由兩個城市的資料組出來（各資料表共用，避免每張表手寫組合） */
export function withCombos<T>(base: Record<BaseCityId, T>, combine: (first: T, second: T, firstId: BaseCityId, secondId: BaseCityId) => T): Record<CityId, T> {
  const out = { ...base } as Record<CityId, T>
  for (const id of COMBO_CITY_IDS) {
    const [a, b] = comboParts(id)!
    out[id] = combine(base[a], base[b], a, b)
  }
  return out
}

/** 第一城住幾晚：照兩邊能玩的量分（量 = 景點停留時間加總），每城至少 1 晚 */
export function defaultFirstNights(days: number, firstWeight: number, secondWeight: number): number {
  const nights = Math.max(0, days - 1)
  if (nights < 2) return nights
  const total = firstWeight + secondWeight
  const raw = total > 0 ? Math.round((nights * firstWeight) / total) : Math.ceil(nights / 2)
  return clampFirstNights(raw, days)
}

export function clampFirstNights(firstNights: number, days: number): number {
  const nights = Math.max(0, days - 1)
  if (nights < 2) return nights
  return Math.min(nights - 1, Math.max(1, Math.round(firstNights)))
}

/** 組合回第一個城市（從那裡進），單一城市原樣回傳 */
export function firstCityOf(cityId: CityId): BaseCityId {
  return comboParts(cityId)?.[0] ?? (cityId as BaseCityId)
}
