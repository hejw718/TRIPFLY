// generateDaysFromPool 的純輔助函式（2026-12-28 從 autoGenerateTrip.ts 拆出）。
// 這裡的函式不讀生成管線的內部狀態，需要的東西都用參數傳進來，
// 行為與拆分前完全相同；主流程留在 utils/autoGenerateTrip.ts。
import { calculateDistanceKm } from '~/utils/routeMath'
import { openHoursRanges } from '~/utils/openHours'
import type { FamilyComposition } from '~/utils/familyRecommender'
import type { Place } from '~/types/travel'

/** 兩個名字是不是同一個地方（去掉括號後互相包含，或開頭 3 字相同） */
export function samePlaceName(a: string, b: string): boolean {
  const clean = (x: string) => x.replace(/[（(].*?[）)]/g, '').trim()
  const ca = clean(a)
  const cb = clean(b)
  if (!ca || !cb) return false
  if (ca.includes(cb) || cb.includes(ca)) return true
  let common = 0
  while (common < Math.min(ca.length, cb.length) && ca[common] === cb[common]) common++
  return common >= 3
}

const weekdayChars = ['日', '一', '二', '三', '四', '五', '六']
export function weekdayOfDay(startDate: string | undefined, idx: number): string | null {
  if (!startDate) return null
  const d = new Date(`${startDate}T00:00:00`)
  if (Number.isNaN(d.getTime())) return null
  d.setDate(d.getDate() + idx)
  return weekdayChars[d.getDay()]
}
export function monthOfDay(startDate: string | undefined, idx: number): number | null {
  if (!startDate) return null
  const d = new Date(`${startDate}T00:00:00`)
  if (Number.isNaN(d.getTime())) return null
  d.setDate(d.getDate() + idx)
  return d.getMonth() + 1
}

// 池子座標衛生：AI 偶爾給兩站同一組座標（或沒給座標），排進去就會出現
// 0 分 0km 段＋「尚未取得真實座標」橫幅，生成自己生出警告。進管線前先過濾
// 無效座標，並把與已保留站（或機場／住宿）座標幾乎重疊的後到站丟掉；
// 口袋名單是使用者指定要去的，保留並讓重疊的非口袋站讓路。
export function hasValidCoord(p: Place): boolean {
  return (
  Number.isFinite(p.lat) && Number.isFinite(p.lng) &&
  Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 &&
  !(p.lat === 0 && p.lng === 0)
  )
}
// 座標幾乎重疊（30 公尺內）當成同一個地方只留一個。餐廳跟已排的景點／住宿比時還要名字也像：
// 同一棟樓、同一條街上的店（橋村炸雞離弘大商圈 20 公尺）是不同地方，不能刪
export function sanitizePool(pool: Place[], taken: Place[], wishlistIds: Set<string>, takenNeedsSameName = false): Place[] {
  const kept: Place[] = []
  const overlaps = (p: Place, list: Place[], needSameName = false) =>
    list.some(
      (q) =>
        q.id !== p.id &&
        calculateDistanceKm(p.lat, p.lng, q.lat, q.lng) < 0.03 &&
        (!needSameName || samePlaceName(p.name, q.name))
    )
  for (const p of pool) {
    if (!hasValidCoord(p)) continue
    if (kept.some((q) => q.id === p.id)) continue
    if (overlaps(p, taken, takenNeedsSameName) && !wishlistIds.has(p.id)) continue
    if (overlaps(p, kept)) {
      if (!wishlistIds.has(p.id)) continue
      // 口袋站座標與先保留的非口袋站重疊：換掉先保留的那站
      for (let i = kept.length - 1; i >= 0; i--) {
        if (calculateDistanceKm(p.lat, p.lng, kept[i].lat, kept[i].lng) < 0.03 && !wishlistIds.has(kept[i].id)) {
          kept.splice(i, 1)
        }
      }
      if (overlaps(p, kept)) continue
    }
    kept.push(p)
  }
  return kept
}

// 抵達日、回程日照優先序挑站：換一組時在相近名次之間輕微洗牌（最多往前後挪幾名，不會跳到排很後面的站）；
// 許願池的站不動，固定排在前面
export function variantOrder(list: Place[], rng: (() => number) | null, wishlistIds: Set<string>): Place[] {
  if (!rng) return [...list]
  return list
    .map((p, i) => ({ p, key: wishlistIds.has(p.id) ? i - 1000 : i + rng() * 4 }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.p)
}
export function pickNearBestCluster(
  clusters: Array<{ set: Place[]; score: number }>,
  best: { set: Place[]; score: number },
  rng: (() => number) | null,
  wishlistIds: Set<string>
): { set: Place[]; score: number } {
  const wishCount = (set: Place[]) => set.filter((p) => wishlistIds.has(p.id)).length
  if (!rng) return best
  const margin = Math.max(5, Math.abs(best.score) * 0.15)
  const seen = new Set<string>()
  const near = clusters.filter((c) => {
    if (c.score < best.score - margin || wishCount(c.set) < wishCount(best.set)) return false
    const key = c.set.map((p) => p.id).sort().join(',')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return near.length ? near[Math.floor(rng() * near.length)] : best
}

// 權重看站點本身（分類／停留長度／標籤），不看資料庫順序：
// 照順序算的話新補入的地點永遠墊底，京都新點搶不過大阪老站點。
// 咖啡甜點是配角（串在主景點旁邊），權重低於文化自然主景點。
export const CATEGORY_WEIGHT: Record<string, number> = {
  '文化古蹟': 16,
  '自然景觀': 14,
  '海景散步': 12,
  '文化體驗': 12,
  '景點': 10,
  '美食商圈': 8
}
// 選了玩法（經典打卡＝城、塔、地標）：符合的站加權，代表地標要排得進去，
// 不要被一堆同分的市區小站擠掉
export function matchesStyleKeywords(p: Place, styleKeywords: string[]): boolean {
  return styleKeywords.some(
    (k) => p.name.includes(k) || p.category.includes(k) || (p.tags || []).some((t) => t.includes(k))
  )
}

export interface WeightContext {
  wishlistIds: Set<string>
  styleKeywords: string[]
  members: FamilyComposition
}

/** 站點權重：看站點本身，不看資料庫順序（理由見上方註解） */
export function weightOf(p: Place, ctx: WeightContext): number {
  const { wishlistIds, styleKeywords, members } = ctx
  const matchesStyle = (q: Place) => matchesStyleKeywords(q, styleKeywords)
  return (
  (wishlistIds.has(p.id) ? 60 : 0) +
  (matchesStyle(p) ? 6 : 0) +
  (CATEGORY_WEIGHT[p.category] ?? 8) +
  ((p.stayMinutes || 0) >= 180 ? 6 : (p.stayMinutes || 0) >= 120 ? 4 : (p.stayMinutes || 0) >= 90 ? 2 : 0) +
  ((p.tags || []).some((t) => t === '必訪' || t === '必去') ? 8 : 0) +
  ((p.tags || []).includes('世界遺產') ? 8 : 0) +
  // 帶長輩優先長輩好走（與階梯扣分並存）、帶幼兒優先推車友善
  (members.seniors > 0 && (p.tags || []).includes('長輩好走') ? 8 : 0) +
  (members.toddlers > 0 && (p.tags || []).includes('推車友善') ? 6 : 0) -
  ((p.tags || []).some((t) => /咖啡|甜點|抹茶|鯛魚燒|小吃/.test(t)) ? 3 : 0) -
  // 博物館／美術館／水族館是專門興趣與雨天備案：沒選文化／親子玩法時降權，
  // 不要擠掉經典打卡的代表區（2026-12-26 室內補池後東京西側整區消失實測）
  ((p.tags || []).some((t) => /博物館|美術館|水族館/.test(t)) && !matchesStyle(p) && !wishlistIds.has(p.id) ? 5 : 0) -
  // 微型小店（停留 ≤30 分的小吃/伴手禮/小社）是順路加站，不是完整天的錨點；
  // 不降權會一區塞滿小店、擠掉西側這類代表區（淺草逛吃補池後實測）
  ((p.stayMinutes || 0) <= 30 &&
  !(p.tags || []).some((t) => t === '必訪' || t === '必去' || t === '地標')
    ? 9
    : 0) -
  // 購物商圈站價值低於文化自然景點，避免完整天全排逛街、漏掉京都這類代表區；
  // 但必訪地標（澀谷 SKY、明治神宮這類順便能逛的）不要被購物標籤扣掉，
  // 否則東京西側整區輸給東側、4 天完全排不進去
  (((p.tags || []).some((t) => /購物|百貨/.test(t)) || p.name.includes('商圈')) &&
  !(p.tags || []).some((t) => t === '必訪' || t === '必去' || t === '地標' || t === '世界遺產')
    ? 6
    : 0)
  )
}

// 一組景點的移動總量：住宿出發、最近鄰串連、再回住宿（返宿段算進預算）
// 住宿出發、每次走最近（分鐘）的下一站：回傳站序與移動總量（含返宿）
export function nearestChain(
  set: Place[],
  startHotel: Place | null | undefined,
  nightHotel: Place | null | undefined,
  travel: (a: Place, b: Place) => number
): { order: Place[]; total: number } {
  const rest = [...set]
  const order: Place[] = []
  let cursor: Place | null = startHotel ?? null
  let total = 0
  while (rest.length) {
    let bestI = 0
    let bestT = Infinity
    rest.forEach((p, i) => {
      const t = cursor ? travel(cursor, p) : 0
      if (t < bestT) { bestT = t; bestI = i }
    })
    total += bestT
    cursor = rest.splice(bestI, 1)[0]
    order.push(cursor)
  }
  if (nightHotel && cursor) total += travel(cursor, nightHotel)
  return { order, total }
}
export function routeTravelOf(chain: { total: number } | null): number { return chain ? chain.total : 0 }
export function minDistToSet(p: Place, set: Place[]): number {
  return set.length ? Math.min(...set.map((q) => calculateDistanceKm(p.lat, p.lng, q.lat, q.lng))) : 0
}

export interface ParkScoreContext {
  wishlistIds: Set<string>
  members: FamilyComposition
  travelStyleIds?: string[]
}

export function parkScore(p: Place, ctx: ParkScoreContext): number {
  const { wishlistIds, members } = ctx
  const opts = { travelStyleIds: ctx.travelStyleIds }
  let score = wishlistIds.has(p.id) ? 10 : 0
  const kids = members.kids + members.toddlers + (members.teens || 0)
  if (kids > 0 && /動物|樂園|環球|迪士尼|水族/.test(p.name)) score += 3
  if (members.seniors > 0 && /環球|迪士尼|雲霄|刺激/.test(p.name)) score -= 2
  if (opts.travelStyleIds?.includes('classic') && /環球|迪士尼|USJ/.test(p.name)) score += 2
  if (opts.travelStyleIds?.includes('family') && /動物|水族|樂園/.test(p.name)) score += 2
  if (opts.travelStyleIds?.includes('nature') && /動物|植物|花園/.test(p.name)) score += 2
  return score
}
export function parkHoursMin(p: Place): { open: number; close: number } | null {
  const [first] = openHoursRanges(p.openHours)
  return first ? { open: first[0], close: first[1] } : null
}
export function parkCloseMin(p: Place): number | null { return parkHoursMin(p)?.close ?? null }
export function parkFeasible(p: Place, travelFromHotelMin: number, morningPrepMin: number): boolean {
  const close = parkCloseMin(p)
  if (close == null) return true
  const t = travelFromHotelMin
  const start = t > 45 ? 8 * 60 + 30 : 9 * 60 + 30
  return start + morningPrepMin + t + 180 <= close
}

export function openClose(r: Place): { open: number | null; close: number | null } {
  if (/24\s*小時/.test(r.openHours || '')) return { open: 0, close: 24 * 60 }
  const ranges = openHoursRanges(r.openHours)
  if (!ranges.length) return { open: null as number | null, close: null as number | null }
  return {
    open: Math.min(...ranges.map(([open]) => open)),
    close: Math.max(...ranges.map(([, close]) => close))
  }
}
export function mealHoursOk(r: Place, tag: string): boolean {
  const { open, close } = openClose(r)
  if (tag === '晚餐' && close != null && close < 19 * 60) return false
  if (tag === '午餐' && ((close != null && close < 11 * 60 + 30) || (open != null && open > 12 * 60))) return false
  if (tag === '晚餐' && open != null && open > 18 * 60) return false
  if (tag === '早餐' && open != null && open > 10 * 60 + 30) return false
  return true
}
