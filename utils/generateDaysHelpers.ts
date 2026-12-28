// generateDaysFromPool 的純輔助函式（2026-12-28 從 autoGenerateTrip.ts 拆出）。
// 這裡的函式不讀生成管線的內部狀態，需要的東西都用參數傳進來，
// 行為與拆分前完全相同；主流程留在 utils/autoGenerateTrip.ts。
import { calculateDistanceKm, isMealPlace, meanLatLng } from '~/utils/routeMath'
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

export interface ClusterContext {
  wishlistIds: Set<string>
  maxFullSights: number
  denseCity: boolean
  coveredCentroids: Array<{ lat: number; lng: number }>
  mainBase: Place | null
  travelCapForDay: (idx: number) => number
  routeTravel: (set: Place[], idx: number) => number
  weightOf: (p: Place) => number
  areaOf: (p: Place) => unknown
  isBigSight: (p: Place) => boolean
  moveDayTooFar: (p: Place, idx: number) => boolean
  isBaseSwitchDay: (idx: number) => boolean
}

export function buildCluster(
  seed: Place,
  pool: Place[],
  idx: number,
  ctx: ClusterContext
): { set: Place[]; score: number } | null {
  const {
    wishlistIds, maxFullSights, denseCity, coveredCentroids,
    travelCapForDay, routeTravel, weightOf, areaOf, isBigSight, moveDayTooFar
  } = ctx
  const distKm = (a: Place, b: Place) => calculateDistanceKm(a.lat, a.lng, b.lat, b.lng)
  const cap = travelCapForDay(idx) + (wishlistIds.has(seed.id) ? 60 : 0)
  if (moveDayTooFar(seed, idx)) return null
  if (routeTravel([seed], idx) > cap) return null
  const set = [seed]
  let staySum = seed.stayMinutes || 90
  const isMoveDay = ctx.isBaseSwitchDay(idx)
  for (;;) {
    if (set.length >= maxFullSights) break
    const bigCount = set.filter(isBigSight).length
    const candidates = pool
      .filter((p) => !set.includes(p) && !moveDayTooFar(p, idx))
      // 近郊區一區一天：奈良日不混大阪城、市區日不帶神戶站
      .filter((p) => areaOf(p) === areaOf(seed))
      // 換住宿日放寬到 28km：金刀比羅宮到栗林公園約 24km，移動日順路串得起來
      .filter((p) => minDistToSet(p, set) <= (isMoveDay ? 28 : 22))
      // 密集城市：還要離種子夠近，不然鏈式串接會跨半個城市
      .filter((p) => isMoveDay || !denseCity || distKm(seed, p) <= 3.5)
      .filter((p) => !(isBigSight(p) && bigCount >= 1))
      .sort(
        (a, b) =>
          weightOf(b) / (1 + minDistToSet(b, set) / (denseCity ? 4 : 12)) -
          weightOf(a) / (1 + minDistToSet(a, set) / (denseCity ? 4 : 12))
      )
    let added = false
    for (const cand of candidates) {
      const trial = [...set, cand]
      const trialStay = staySum + (cand.stayMinutes || 90)
      const trialTravel = routeTravel(trial, idx)
      // 停留＋移動留餐食空間：完整天約 09:45–20:00，餐食約 2.5 小時。
      // 換住宿日 08:30 出發、22:00 前收尾，扣餐食與準備約剩 630 分；
      // 北海道札幌⇄函館移動本身 4 小時，用 700 會組出走不完的聚落、收尾整天削光
      if (trialStay + trialTravel > (isMoveDay ? 630 : 500)) continue
      if (trialTravel > cap + (trial.some((p) => wishlistIds.has(p.id)) ? 60 : 0)) continue
      set.push(cand)
      staySum = trialStay
      added = true
      break
    }
    if (!added) break
  }
  // 區域多樣性：完整天去住宿以外的代表區（京都／西歸浦）加分，
  // 不要每天都排住宿附近的商圈、代表景點反而漏掉。
  //
  // 距離要對「整趟的主據點」算，不是對當天的住宿算。對當天住宿算的話，
  // 使用者換到神戶住，神戶自己的團離 0 公里拿 0 分、京都的團離 70 公里拿 12 分，
  // 加分項反過來跟使用者的選擇對打——實測住神戶那兩天一個神戶的站都沒有，
  // 住奈良那兩天連奈良公園都沒排到。
  // 對主據點算的話，住大阪時京都團加分、大阪團不加（原本的用意保留）；
  // 住神戶時神戶團與京都團都離大阪夠遠、一樣加分，決定權回到權重與距離。
  const centroid = meanLatLng(set)!
  const mainBase = ctx.mainBase
  const centroidDist = mainBase
    ? calculateDistanceKm(mainBase.lat, mainBase.lng, centroid.lat, centroid.lng)
    : 0
  const diversityBonus = denseCity ? 0 : centroidDist > 25 ? 12 : centroidDist > 15 ? 6 : 0
  // 新區域加分、重複區域扣分：與已覆蓋區中心相距 25km 以上算新區
  const nearestCovered = coveredCentroids.length
    ? Math.min(
        ...coveredCentroids.map((c) =>
          calculateDistanceKm(c.lat, c.lng, centroid.lat, centroid.lng)
        )
      )
    : null
  // 門檻跟城市尺度走：東京西側離晴空塔約 13km 就是另一區，
  // 用跨城市的 25km 門檻永遠拿不到新區加分、整區缺席
  const regionBonus =
    nearestCovered == null
      ? 0
      : denseCity
        ? nearestCovered > 10
          ? 8
          : nearestCovered > 6
            ? 4
            : nearestCovered < 5
              ? -6
              : 0
        : nearestCovered > 25
          ? 20
          : nearestCovered > 15
            ? 8
            : nearestCovered < 10
              ? -12
              : 0
  // 聚落越攤越扣分：密集城市一區一天，中央區那種站到站 5km 的串連
  // 不該贏過新宿澀谷原宿這種 2km 內的緊湊聚落
  let diameterKm = 0
  for (let i = 0; i < set.length; i++) {
    for (let j = i + 1; j < set.length; j++) {
      diameterKm = Math.max(diameterKm, distKm(set[i], set[j]))
    }
  }
  const score =
    set.reduce((s, p) => s + weightOf(p), 0) -
    routeTravel(set, idx) * 0.05 -
    Math.max(0, diameterKm - 2) * (denseCity ? 10 : 0) -
    // 完整天只有一站（又不是全日樂園）密度不足，輸給同區兩三站的一天
    (denseCity && set.length === 1 && (set[0].stayMinutes || 0) < 360 ? 8 : 0) +
    diversityBonus +
    regionBonus +
    // 站數獎勵：同區小站串起來的一天比單一大站更充實，
    // 不要清水周邊咖啡甜點全輸給一個和服體驗把預算吃完
    set.length * 3
  return { set, score }
}

export function dinnerPlaceholder(
  idx: number,
  near: Place | null | undefined
): Place | null {
  if (!near) return null
  const place: Place = {
    ...near,
    id: `meal-dinner-free-d${idx + 1}`,
    name: '晚餐：住宿附近找吃的',
    localName: undefined,
    localAddress: undefined,
    category: '知名餐廳',
    stayMinutes: 75,
    openHours: '',
    summary: '這附近有名的餐廳前幾天都排過了：回住宿附近找喜歡的店，或點這站換成想吃的餐廳。',
    tips: undefined,
    bookingUrl: undefined,
    tags: ['晚餐'],
    estimatedCostTwd: 0,
  }
  return place
}

export function dayCentroid(dayPlaces: Place[], isBasePlace: (p: Place) => boolean) {
  // 住宿不算進聚落中心：住難波玩京都時中心被住宿拉偏，
  // 午餐會挑到離景點遠、離住宿近的店（嵐山湯豆腐配祇園景點）
  const located = dayPlaces.filter(
    (p) => p.lat && p.lng && !isBasePlace(p)
  )
  return meanLatLng(located)
}
export interface MealPickContext {
  perDay: Place[][]
  restaurants: Place[]
  usedR: Set<string>
  wishlistIds: Set<string>
  partySize: number
  members: FamilyComposition
  denseCity: boolean
  parkDayIdx: Set<number>
  dayTripDayIdx: Set<number>
  rng: (() => number) | null
  allowedOnDay: (p: Place, idx: number) => boolean
  restaurantAreaOk: (r: Place, idx: number, tag: string) => boolean
  hotelForDay: (idx: number) => Place | null | undefined
  nightHotelForDay: (idx: number) => Place | null | undefined
  isBasePlace: (p: Place) => boolean
  dayTripLunchKm: (pts: Place[]) => number
}

export function pickRestaurant(
  dayPlaces: Place[],
  tag: string,
  exclude: Set<string> | undefined,
  idx: number,
  ctx: MealPickContext
): Place | null {
  const {
    perDay, restaurants, usedR, wishlistIds, partySize, members, denseCity,
    parkDayIdx, dayTripDayIdx, rng, allowedOnDay, restaurantAreaOk,
    hotelForDay, nightHotelForDay, isBasePlace, dayTripLunchKm
  } = ctx
  const distKm = (a: Place, b: Place) => calculateDistanceKm(a.lat, a.lng, b.lat, b.lng)
  const center = dayCentroid(dayPlaces, isBasePlace)
  const distToCenter = (r: Place) =>
    center ? calculateDistanceKm(center.lat, center.lng, r.lat, r.lng) : 0
  // 咖啡甜點是配角不當正餐（舒芙蕾午餐）：午晚餐都降權，有正餐店就不挑它
  const cafePenalty = (r: Place) =>
    (/cafe|caphe|coffee|咖啡|甜點|鬆餅|蛋糕|冰淇淋|布丁/i.test(`${r.name} ${(r.tags || []).join(' ')}`) ||
      /舒芙蕾/.test(r.summary || '')) &&
    !/拉麵|燒肉|壽司|食堂|定食|丼|鍋|串燒|居酒屋/.test(r.name)
      ? 1
      : 0
  // 一個人旅行優先一人友善（吧台／一人份），帶長輩優先長輩好走的店
  const sceneBonus = (r: Place) =>
    (partySize === 1 && (r.tags || []).includes('一人友善') ? 1 : 0) +
    (members.seniors > 0 && (r.tags || []).includes('長輩好走') ? 1 : 0)
  // 晚餐接在當天最後一站後面吃：挑店要看離最後一站多遠，
  // 只看聚落中心會把晚餐挑回出發區（豐洲玩完回淺草吃晚餐）
  const lastSight = [...dayPlaces].reverse().find((p) => !isBasePlace(p))
  const distScore = (r: Place) =>
    tag === '晚餐' && lastSight
      ? distToCenter(r) + distKm(lastSight, r)
      : distToCenter(r)
  // 餐點種類多元不重複：整趟已排過的料理種類降權（壽喜燒吃兩次、拉麵連三天都不好），
  // 種類從店名/標籤/簡介判斷；同種類只降權不排除，池子小或就近只有那家時照排
  const CUISINES: Array<[string, RegExp]> = [
    ['壽喜燒', /壽喜燒|すき焼き/], ['拉麵', /拉麵|ラーメン|ramen/i], ['燒肉', /燒肉|焼肉|烤肉/],
    ['壽司', /壽司|寿司|sushi/i], ['豬排', /豬排|とんかつ|カツ丼/], ['烏龍麵', /烏龍|うどん/],
    ['蕎麥麵', /蕎麥|そば/], ['天婦羅', /天婦羅|天ぷら|てんぷら/], ['鰻魚', /鰻|うなぎ/],
    ['咖哩', /咖哩|カレー|curry/i], ['丼飯', /丼/], ['鍋物', /鍋|しゃぶ|涮/],
    ['串燒', /串燒|焼き鳥|串かつ|串炸/], ['居酒屋', /居酒屋/], ['海鮮', /海鮮|刺身|生魚片/],
    ['湯飯', /湯飯|국밥/], ['烤腸', /烤腸|곱창|막창/], ['炸雞', /炸雞|치킨/],
    ['冷麵', /冷麵|냉면|밀면/], ['披薩', /披薩|pizza/i], ['漢堡', /漢堡|burger/i],
    ['咖啡甜點', /cafe|coffee|咖啡|甜點|蛋糕/i], ['早餐吐司', /吐司|三明治|法式吐司/],
    ['中式', /中式|中華料理|中華粥|餃子|小籠包|廣東料理/],
  ]
  const cuisineOf = (r: Place) => {
    const text = `${r.name} ${(r.tags || []).join(' ')} ${r.summary || ''}`
    return CUISINES.find(([, re]) => re.test(text))?.[0] || ''
  }
  const usedCuisines = new Set(
    perDay.flat().filter((p) => p.category === '知名餐廳').map(cuisineOf).filter(Boolean)
  )
  const cuisinePenalty = (r: Place) => {
    const c = cuisineOf(r)
    return c && usedCuisines.has(c) && !wishlistIds.has(r.id) ? 1 : 0
  }
  // 同品牌分店整趟只吃一次（謝甜記本店＋貮号店同一天午晚餐都排是重複）
  const usedRestaurantNames = perDay.flat().filter((p) => p.category === '知名餐廳').map((p) => p.name)
  const brandPenalty = (r: Place) =>
    !wishlistIds.has(r.id) && usedRestaurantNames.some((name) => samePlaceName(name, r.name)) ? 1 : 0
  const byRank = (a: Place, b: Place) =>
    cafePenalty(a) - cafePenalty(b) ||
    brandPenalty(a) - brandPenalty(b) ||
    cuisinePenalty(a) - cuisinePenalty(b) ||
    Number(wishlistIds.has(b.id)) - Number(wishlistIds.has(a.id)) ||
    sceneBonus(b) - sceneBonus(a) ||
    distScore(a) - distScore(b)
  const unused = restaurants.filter(
    (r) =>
      allowedOnDay(r, idx) &&
      !usedR.has(r.id) &&
      !exclude?.has(r.id) &&
      mealHoursOk(r, tag) &&
      restaurantAreaOk(r, idx, tag) &&
      // 整趟已有同地點的景點站（廣藏市場景點版＋餐廳版），不要跨天重複排
      !perDay.flat().some(
        (p) =>
          !isBasePlace(p) &&
          p.category !== '知名餐廳' &&
          distKm(p, r) < 0.3 &&
          samePlaceName(p.name, r.name)
      )
  )
  // 離當天聚落太遠的店不硬塞（為一餐跑 30 公里比沒排更糟），交給市場備援／誠實標示；
  // 先用距離篩掉再挑，不要標籤對的那家太遠就整餐放棄、近的備選也不看
  const near = unused.filter((r) => {
    if (wishlistIds.has(r.id)) return true
    // 近郊日午餐在當地吃，不拉回市區（姬路玩完回難波吃午餐）
    if (tag === '午餐' && dayTripDayIdx.has(idx) && center && distToCenter(r) > dayTripLunchKm(dayPlaces)) return false
    // 密集城市一餐跨半個城市（淺草玩完去新宿吃晚餐）比就近找吃的更糟：
    // 距離上限跟城市尺度走，跨城市行程維持 25km
    const dayHotel = hotelForDay(idx)
    // 遠郊日（犬山城這種離住宿 25km 的單點日）：餐廳池都在市區，
    // 回市區吃午/晚餐是順路，不套密集城市距離上限
    const farDayTrip =
      center != null && dayHotel != null &&
      calculateDistanceKm(center.lat, center.lng, dayHotel.lat, dayHotel.lng) > 15
    const capKm = denseCity && !parkDayIdx.has(idx) && !farDayTrip ? 9 : 25
    if (center && distToCenter(r) > capKm) {
      // 晚餐可以回住宿附近吃（奈良一日遊回難波吃晚餐是順路，不是硬塞遠店）
      const nearHotel =
        tag === '晚餐' &&
        [hotelForDay(idx), nightHotelForDay(idx)].some(
          (h) => h != null && distKm(r, h) <= (denseCity ? 3 : 6)
        )
      if (!nearHotel) return false
    }
    // 晚餐接在最後一站後面：離最後一站太遠就是折返/大跳區
    if (denseCity && !parkDayIdx.has(idx) && !farDayTrip && tag === '晚餐' && lastSight && distKm(lastSight, r) > 6) return false
    return true
  })
  const tagged = near.filter((r) => (r.tags || []).includes(tag)).sort(byRank)
  const any = near.sort(byRank)
  // 標了午餐的只有咖啡甜點店時，寧可挑沒標籤的正餐店
  const ranked =
    tagged.length && !(tagged.every((r) => cafePenalty(r) > 0) && any.some((r) => cafePenalty(r) === 0))
      ? tagged
      : any
  if (rng && ranked.length > 1) {
    // 換一組：同級（咖啡、許願池、一人／長輩加分都一樣）又只遠 3 公里內的前四家輪流
    const top = ranked[0]
    const peers = ranked.slice(0, 4).filter(
      (r) =>
        cafePenalty(r) === cafePenalty(top) &&
        wishlistIds.has(r.id) === wishlistIds.has(top.id) &&
        sceneBonus(r) === sceneBonus(top) &&
        distToCenter(r) - distToCenter(top) <= 3
    )
    return peers[Math.floor(rng() * peers.length)] || top
  }
  return ranked[0] || null
}

// 午餐插在同一區的兩站中間（大須觀音 → 名古屋站吃飯 → 大須商店街）會回頭，
// 除非這家店本身就在那一區
// 為了吃這餐多繞的路（分鐘）
export function detourMinutes(
  before: Place | undefined,
  after: Place | undefined,
  meal: Place,
  travel: (a: Place, b: Place) => number
): number {
  return before && after
    ? Math.max(0, travel(before, meal) + travel(meal, after) - travel(before, after))
    : 0
}

export function splitsCluster(
  before: Place | undefined,
  after: Place | undefined,
  lunch: Place,
  isBasePlace: (p: Place) => boolean
): boolean {
  const distKm = (a: Place, b: Place) => calculateDistanceKm(a.lat, a.lng, b.lat, b.lng)
  return Boolean(
    before && after && !isBasePlace(before) && !isBasePlace(after) &&
    distKm(before, after) <= 1 &&
    Math.min(distKm(lunch, before), distKm(lunch, after)) > 1
  )
}
export interface InsertLunchContext {
  isBasePlace: (p: Place) => boolean
  airportPlace: Place | null
  departureAirportPlace: Place | null
  timelineOfDay: (places: Place[], idx: number) => Array<{ arrivalTime: string; gapMinutesBefore?: number } | null>
  toMin: (hhmm?: string, fallback?: number) => number
  dayTripDayIdx: Set<number>
  travel: (a: Place, b: Place) => number
}

export function insertLunch(dayPlaces: Place[], idx: number, lunch: Place, ctx: InsertLunchContext): void {
  const { isBasePlace, airportPlace, departureAirportPlace, timelineOfDay, toMin, dayTripDayIdx, travel } = ctx
  let startPos = 0
  while (startPos < dayPlaces.length && isBasePlace(dayPlaces[startPos])) startPos++
  const endPos = dayPlaces.length && (dayPlaces[dayPlaces.length - 1].id === airportPlace?.id || dayPlaces[dayPlaces.length - 1].id === departureAirportPlace?.id)
    ? dayPlaces.length - 1
    : dayPlaces.length
  let bestPos = endPos
  let bestScore = Infinity
  for (let pos = startPos; pos <= endPos; pos++) {
    const trial = [...dayPlaces.slice(0, pos), lunch, ...dayPlaces.slice(pos)]
    const tl = timelineOfDay(trial, idx)
    const arr = toMin(tl[pos].arrivalTime, 0)
    const gap = tl[pos].gapMinutesBefore || 0
    const score =
      (arr >= 11 * 60 && arr <= 14 * 60 + 30
        ? Math.abs(arr - 12 * 60)
        : 1000 + Math.abs(arr - 12 * 60)) +
      // 太早到會被標成早餐、不算午餐，額外重罰，不要為了少等空檔排早上
      (arr < 11 * 60 ? (11 * 60 - arr) * 2 : 0) +
      gap * 1.5 +
      (splitsCluster(trial[pos - 1], trial[pos + 1], lunch, isBasePlace)
        ? 60 + 1.5 * detourMinutes(trial[pos - 1], trial[pos + 1], lunch, travel)
        : 0) +
      // 近郊日一站一站往前走（鎌倉 → 長谷 → 江之島）：午餐不要先跑到江之島吃再折回長谷
      (dayTripDayIdx.has(idx) ? 1.5 * detourMinutes(trial[pos - 1], trial[pos + 1], lunch, travel) : 0)
    if (score < bestScore) { bestScore = score; bestPos = pos }
  }
  dayPlaces.splice(bestPos, 0, lunch)
}

// 餐廳池補不上：同區市場／小吃類景點當這一餐（真實存在的站，不是編店）
export interface MealFallbackContext {
  remaining: Place[]
  perDay: Place[][]
  denseCity: boolean
  dayTripDayIdx: Set<number>
  allowedOnDay: (p: Place, idx: number) => boolean
  isBigSight: (p: Place) => boolean
  isBasePlace: (p: Place) => boolean
  weightOf: (p: Place) => number
  dayTripLunchKm: (pts: Place[]) => number
}

export function mealFallbackSight(
  dayPlaces: Place[],
  exclude: Set<string> | undefined,
  idx: number,
  ctx: MealFallbackContext
): Place | null {
  const { remaining, perDay, denseCity, dayTripDayIdx, allowedOnDay, isBigSight, isBasePlace, weightOf, dayTripLunchKm } = ctx
  const distKm = (a: Place, b: Place) => calculateDistanceKm(a.lat, a.lng, b.lat, b.lng)
  const center = dayCentroid(dayPlaces, isBasePlace)
  return (
    remaining
      .filter((p) => isMealPlace(p) && !isBigSight(p) && !exclude?.has(p.id) && allowedOnDay(p, idx))
      .filter(
        (p) =>
          !perDay.flat().some(
            (q) => q.category === '知名餐廳' && distKm(p, q) < 0.3 && samePlaceName(p.name, q.name)
          )
      )
      .filter((p) => !center || calculateDistanceKm(center.lat, center.lng, p.lat, p.lng) <= (dayTripDayIdx.has(idx) ? dayTripLunchKm(dayPlaces) : denseCity ? 9 : 25))
      .sort(
        (a, b) =>
          (center
            ? calculateDistanceKm(center.lat, center.lng, a.lat, a.lng) -
              calculateDistanceKm(center.lat, center.lng, b.lat, b.lng)
            : 0) || weightOf(b) - weightOf(a)
      )[0] || null
  )
}

export interface AddMealContext {
  pickRestaurant: (dayPlaces: Place[], tag: string, exclude: Set<string> | undefined, idx: number) => Place | null
  mealFallbackSight: (dayPlaces: Place[], exclude: Set<string> | undefined, idx: number) => Place | null
  insertLunch: (dayPlaces: Place[], idx: number, lunch: Place) => void
  pushBeforeAirport: (dayPlaces: Place[], place: Place) => void
  takeFromRemaining: (p: Place) => void
  usedR: Set<string>
  mealShortfallNotes: Array<string | undefined>
}

export function addMeal(
  dayPlaces: Place[],
  idx: number,
  tag: '午餐' | '晚餐',
  ctx: AddMealContext
): boolean {
  const { pickRestaurant, mealFallbackSight, insertLunch, pushBeforeAirport, takeFromRemaining, usedR, mealShortfallNotes } = ctx
  const meal = pickRestaurant(dayPlaces, tag, undefined, idx)
  if (meal) {
    usedR.add(meal.id)
    if (tag === '午餐') insertLunch(dayPlaces, idx, meal)
    else pushBeforeAirport(dayPlaces, meal)
    return true
  }
  const fallback = mealFallbackSight(dayPlaces, undefined, idx)
  if (fallback) {
    takeFromRemaining(fallback)
    if (tag === '午餐') insertLunch(dayPlaces, idx, fallback)
    else pushBeforeAirport(dayPlaces, fallback)
    return true
  }
  mealShortfallNotes[idx] =
    (mealShortfallNotes[idx] ? `${mealShortfallNotes[idx]}；` : '') +
    `附近餐廳資料不足，${tag}就近找吃的（可點新增站點補上）`
  return false
}
