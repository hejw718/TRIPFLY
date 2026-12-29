import { PLACE_PHOTOS } from '~/data/placePhotos'
import {
  isPoolRestaurant,
  isPoolSnack,
  isSuburbRegion,
  mainRegionCount,
  poolRegionId,
  type PoolPlace
} from '~/utils/poolBrowse'

export const WEEKLY_PICK_TOTAL = 12
export const WEEKLY_PICK_MEAL_TARGET = 6
export const WEEKLY_PICK_SNACK_TARGET = 4
export const WEEKLY_PICK_FOOD_TARGET = 10
export const WEEKLY_PICK_MAX_PER_REGION = 5
export const WEEKLY_PICK_MAX_PER_SUBREGION = 3
export const WEEKLY_PICK_MAX_SUBURB = 2
export const WEEKLY_PICK_COOLDOWN_WEEKS = 3

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * 取得 Asia/Taipei 時區「當週週二」的 YYYY-MM-DD。
 * 每週二 00:00（台北時間）起算新一週，配合週二海巡補池節奏。
 */
export function getTaipeiWeekTuesday(now: Date = new Date()): string {
  const taipei = new Date(now.getTime() + TAIPEI_OFFSET_MS)
  const dayOfWeek = taipei.getUTCDay() // 0=日, 1=一, 2=二 ... 6=六
  const daysSinceTuesday = (dayOfWeek - 2 + 7) % 7
  const tuesday = new Date(
    Date.UTC(taipei.getUTCFullYear(), taipei.getUTCMonth(), taipei.getUTCDate() - daysSinceTuesday)
  )
  return formatUtcYmd(tuesday)
}

/** 將 YYYY-MM-DD 增減指定天數（純 UTC 日曆運算，不依賴本機時區） */
export function shiftYmdDays(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays))
  return formatUtcYmd(dt)
}

function formatUtcYmd(d: Date): string {
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 32-bit FNV-1a 字串雜湊，純函式、跨環境決定性 */
function hashString(str: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Mulberry32 決定性偽隨機產生器（回傳 [0, 1)） */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type PickCategory = 'meal' | 'snack' | 'spot'

function classifyPick(p: PoolPlace): PickCategory {
  if (isPoolRestaurant(p)) return 'meal'
  if (isPoolSnack(p)) return 'snack'
  return 'spot'
}

export interface WeeklyPickOptions {
  /** 該週週二日期 YYYY-MM-DD（預設為台北時間當週週二） */
  weekKey?: string
  /** 總數上限（預設 12） */
  total?: number
  /** 單一地區上限（預設 5） */
  maxPerRegion?: number
  /** 有實景照的地點 ID 集合（測試可注入，預設使用 PLACE_PHOTOS） */
  photoIds?: ReadonlySet<string>
  /** 避免連續重複的回溯週數（預設 3） */
  cooldownWeeks?: number
}

const DEFAULT_PHOTO_IDS: ReadonlySet<string> = new Set(Object.keys(PLACE_PHOTOS))

/**
 * 決定性抽選核心（單週）：
 * 優先順序（由高到低）：
 * 1. 非前 3 週重複（cooldown 降權，池太小抽不滿時才允許重複）
 * 2. 當週新補進清單（checkedAt 落在該週週二～下週一之間）
 * 3. 有實景照（大卡視覺優先）
 * 4. 決定性隨機值（seed = `${slug}:${weekKey}`）
 */
function pickSingleWeek(
  cityPlaces: PoolPlace[],
  slug: string,
  weekKey: string,
  recentPenalty: ReadonlyMap<string, number>,
  photoIds: ReadonlySet<string>,
  total: number,
  maxPerRegion: number
): PoolPlace[] {
  if (cityPlaces.length === 0) return []
  const targetTotal = Math.min(total, cityPlaces.length)
  const weekEnd = shiftYmdDays(weekKey, 6)
  const rng = mulberry32(hashString(`${slug}:${weekKey}`))

  // 先依 ID 排序再配發亂數，確保不論輸入陣列順序如何、同 seed 結果完全相同
  const ordered = [...cityPlaces].sort((a, b) => a.id.localeCompare(b.id))
  const randById = new Map<string, number>()
  for (const p of ordered) {
    randById.set(p.id, rng())
  }

  const isFreshThisWeek = (p: PoolPlace) =>
    Boolean(p.checkedAt && p.checkedAt >= weekKey && p.checkedAt <= weekEnd)

  const rankComparator = (a: PoolPlace, b: PoolPlace): number => {
    const aRecent = recentPenalty.get(a.id) ?? 0
    const bRecent = recentPenalty.get(b.id) ?? 0
    if (aRecent !== bRecent) return aRecent - bRecent

    const aFresh = isFreshThisWeek(a) ? 0 : 1
    const bFresh = isFreshThisWeek(b) ? 0 : 1
    if (aFresh !== bFresh) return aFresh - bFresh

    const aPhoto = photoIds.has(a.id) ? 0 : 1
    const bPhoto = photoIds.has(b.id) ? 0 : 1
    if (aPhoto !== bPhoto) return aPhoto - bPhoto

    return (randById.get(a.id) ?? 0) - (randById.get(b.id) ?? 0)
  }

  const buckets: Record<PickCategory, PoolPlace[]> = {
    meal: [],
    snack: [],
    spot: []
  }
  for (const p of ordered) {
    buckets[classifyPick(p)].push(p)
  }
  buckets.meal.sort(rankComparator)
  buckets.snack.sort(rankComparator)
  buckets.spot.sort(rankComparator)

  const picked: PoolPlace[] = []
  const pickedIds = new Set<string>()
  const regionCount = new Map<string, number>()
  let suburbCount = 0

  const mainCount = mainRegionCount(slug)
  // 已切市區子分區的城市（如首爾 7 區）單子分區最多 3；
  // 單一主聚落（如東京只有 tokyo-city）主聚落不封頂，避免把主城市擠去近郊；
  // 多主城（如京阪神：大阪／京都／神戶）沿用 maxPerRegion（預設 5）。
  const effectiveMainCap =
    mainCount >= 4 ? WEEKLY_PICK_MAX_PER_SUBREGION : mainCount === 1 ? Infinity : maxPerRegion

  type ConstraintMode = 'strict' | 'relax-main-cap' | 'none'

  const canTake = (p: PoolPlace, mode: ConstraintMode): boolean => {
    if (pickedIds.has(p.id)) return false
    if (mode === 'none') return true
    const rid = poolRegionId(p)
    if (!rid) return true
    if (isSuburbRegion(slug, rid)) {
      return suburbCount < WEEKLY_PICK_MAX_SUBURB
    }
    if (mode === 'strict' && Number.isFinite(effectiveMainCap)) {
      return (regionCount.get(rid) || 0) < effectiveMainCap
    }
    return true
  }

  const take = (p: PoolPlace) => {
    picked.push(p)
    pickedIds.add(p.id)
    const rid = poolRegionId(p)
    if (rid) {
      regionCount.set(rid, (regionCount.get(rid) || 0) + 1)
      if (isSuburbRegion(slug, rid)) suburbCount += 1
    }
  }

  // 在同一個類別內優先守全部約束（近郊 <= 2 ＋ 市區子分區上限）；
  // 若該類還有貨但被地區上限卡住，先放寬市區子分區上限、最後才放寬近郊上限，
  // 確保約束優先序：1. 組成（正餐6／點心4／景點2） > 2. 主城市佔大半 > 3. 地區分散。
  const takeFromWithPriority = (list: PoolPlace[], targetCount: number): number => {
    let taken = 0
    for (const mode of ['strict', 'relax-main-cap', 'none'] as const) {
      for (const p of list) {
        if (taken >= targetCount || picked.length >= targetTotal) break
        if (!canTake(p, mode)) continue
        take(p)
        taken += 1
      }
      if (taken >= targetCount || picked.length >= targetTotal) break
    }
    return taken
  }

  // 1. 先保證組成：正餐 6、點心咖啡 4
  const mealGot = takeFromWithPriority(buckets.meal, WEEKLY_PICK_MEAL_TARGET)
  const snackGot = takeFromWithPriority(buckets.snack, WEEKLY_PICK_SNACK_TARGET)

  // 吃的若不足 10，用另一種吃的補滿至 10
  const foodNeed = Math.min(WEEKLY_PICK_FOOD_TARGET, targetTotal) - (mealGot + snackGot)
  if (foodNeed > 0) {
    const remainingFood = [...buckets.meal, ...buckets.snack]
      .filter((p) => !pickedIds.has(p.id))
      .sort(rankComparator)
    takeFromWithPriority(remainingFood, foodNeed)
  }

  // 景點補 2（或補滿剩餘名額）
  const spotNeed = targetTotal - picked.length
  if (spotNeed > 0) {
    takeFromWithPriority(buckets.spot, spotNeed)
  }

  // 若景點也不夠，用剩餘任何類別補滿
  if (picked.length < targetTotal) {
    const rest = ordered.filter((p) => !pickedIds.has(p.id)).sort(rankComparator)
    takeFromWithPriority(rest, targetTotal - picked.length)
  }

  return picked
}

/**
 * 取得指定城市本週「脆友推薦」名單（預設 12 個：正餐 6、點心咖啡 4、景點 2）。
 * SSR 與 client 只要傳入同一個 weekKey，回傳順序與名單保證完全一致。
 */
export function selectWeeklyPicks(
  places: PoolPlace[],
  slug: string,
  opts: WeeklyPickOptions = {}
): { weekKey: string; picks: PoolPlace[] } {
  const weekKey = opts.weekKey || getTaipeiWeekTuesday()
  const total = opts.total ?? WEEKLY_PICK_TOTAL
  const maxPerRegion = opts.maxPerRegion ?? WEEKLY_PICK_MAX_PER_REGION
  const photoIds = opts.photoIds ?? DEFAULT_PHOTO_IDS
  const cooldownWeeks = opts.cooldownWeeks ?? WEEKLY_PICK_COOLDOWN_WEEKS

  const cityPlaces = places.filter((p) => p.poolSlug === slug)
  if (cityPlaces.length === 0) return { weekKey, picks: [] }

  // 依序往回推算前 N 週名單並給予「越近越降權」的權重（上週權重最高，避免相鄰兩週重複）
  const history: PoolPlace[][] = []
  for (let offset = cooldownWeeks; offset >= 1; offset--) {
    const pastWeek = shiftYmdDays(weekKey, -7 * offset)
    const penalty = new Map<string, number>()
    for (let i = 0; i < history.length; i++) {
      const weight = i + 1 // 越近的週權重越高
      for (const p of history[i]) penalty.set(p.id, weight)
    }
    history.push(pickSingleWeek(cityPlaces, slug, pastWeek, penalty, photoIds, total, maxPerRegion))
  }

  const recentPenalty = new Map<string, number>()
  for (let i = 0; i < history.length; i++) {
    const weight = i + 1
    for (const p of history[i]) recentPenalty.set(p.id, weight)
  }

  const picks = pickSingleWeek(cityPlaces, slug, weekKey, recentPenalty, photoIds, total, maxPerRegion)
  return { weekKey, picks }
}

/**
 * 從現有 summary / tips 挑一句短定位句（第一版不新增資料欄位）。
 * 優先取 summary 的第一句，過長則適度截斷，避免卡片文字爆行。
 */
export function poolShortPitch(place: Pick<PoolPlace, 'summary' | 'tips'>): string {
  const raw = (place.summary || place.tips || '').trim()
  if (!raw) return ''
  // 以句號、分號或換行切出第一句
  const first = raw.split(/[。；;\n]/).map((s) => s.trim()).find(Boolean) || raw
  return first.length > 42 ? `${first.slice(0, 41)}…` : first
}

/**
 * 展開詳情區的提醒列去重：過濾掉與上方 summary 已經講過的重複句子（例如兩邊都寫「平日傍晚剛開店」）。
 */
export function dedupPoolTipLines(summary: string | undefined, lines: string[]): string[] {
  const sum = (summary || '').replace(/\s+/g, '')
  if (!sum) return lines
  return lines.filter((line) => {
    const clean = line.replace(/\s+/g, '')
    if (!clean) return false
    if (sum.includes(clean)) return false
    // 前 6 個中文字已完整出現在 summary 裡（如「平日傍晚剛開店…」）視為同句重複
    const prefix = clean.slice(0, Math.min(6, clean.length))
    if (prefix.length >= 6 && sum.includes(prefix)) return false
    return true
  })
}
