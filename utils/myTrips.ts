// 我的行程清單：掃描這台裝置存過的所有規劃器（本機草稿＋已建立雲端共編的行程）。
// 沒有帳號系統，雲端行程靠本機存的 edit key 認領；用共編連結開啟過的行程
// 會在開啟時存一份本機副本，所以也會出現在這裡。
import type { CityId, PlannerState } from '~/types/travel'
import { BUILTIN_DESTINATION_PROFILES } from '~/utils/destination'
import { isPlaceholderHotelId, isPlaceholderHotelPlace } from '~/data/sampleHotels'

export interface MyTripSummary {
  id: string
  title: string
  cityId: CityId
  destination: string
  daysCount: number
  stopsCount: number
  startDate?: string
  endDate?: string
  /** 最後編輯時間（ISO）；舊資料沒有紀錄時為 undefined，不捏造 */
  updatedAt?: string
  isCloud: boolean
  /** 共編金鑰（只存在使用者自己的裝置，用來組共編連結，不顯示文字） */
  editKey?: string
}

const PLANNER_PREFIX = 'tripfly_planner_v2_'

const DEFAULT_TITLES = new Set(['', '我的新行程', '未命名行程'])

export function isDefaultTripTitle(title?: string): boolean {
  const t = (title || '').trim()
  return DEFAULT_TITLES.has(t) || t.startsWith('自訂行程 #')
}

/**
 * 全站站數唯一算法（頁首／我的行程／全程圖／手冊共用）：
 * 未填住宿佔位卡不算站（不是真實站點），機場與真實住宿照算。
 */
type CountableDay = {
  placeIds?: string[]
  stopNameOverrides?: Record<number, string>
}
type CountablePlace = { id?: string; name?: string }

/** 當日站數：未填住宿佔位不算（id 或名稱判讀，複本也算得出）。 */
export function countDayStops(
  day?: CountableDay | null,
  customPlaces?: CountablePlace[] | null
): number {
  if (!day || !Array.isArray(day.placeIds)) return 0
  const byId = new Map((customPlaces || []).map((p) => [p.id, p]))
  return day.placeIds.filter((id, idx) => {
    if (isPlaceholderHotelId(id)) return false
    const overrideName = day.stopNameOverrides?.[idx]
    if (overrideName && isPlaceholderHotelPlace({ name: overrideName })) return false
    return !isPlaceholderHotelPlace(byId.get(id))
  }).length
}

export function countTripStops(
  days?: CountableDay[] | null,
  customPlaces?: CountablePlace[] | null
): number {
  if (!Array.isArray(days)) return 0
  return days.reduce((sum, d) => sum + countDayStops(d, customPlaces), 0)
}

function isRealHotelPlace(place?: { id?: string; name?: string } | null): boolean {
  if (!place) return false
  if (place.id && isPlaceholderHotelId(place.id)) return false
  if (/^住宿（暫以.+出發）$/.test((place.name || '').trim())) return false
  return Boolean((place.name || '').trim())
}

/**
 * 實質規劃內容的唯一判斷（planner 與我的行程共用，不要各寫一套）。
 * 任一成立就算實質內容，行程才升級正式行程（進帳號同步與正式列表）：
 * 有站點、自訂標題、自訂目的地、填了真實住宿（佔位卡不算）、
 * 填了機票（時間或班號）、旅遊風格、自訂景點、非預設同行成員、
 * 已購套票、租車資訊，或已分享（共編／手冊／上架，由呼叫端傳 shared）。
 * 城市／日期／天數／交通方式有預設值、分辨不出是不是使用者選的，
 * 單獨不算實質內容（planner 本機存檔另用指紋變化判斷，不影響這裡）。
 */
export function hasSubstantiveContent(
  state: PlannerState,
  opts?: { shared?: boolean }
): boolean {
  if (!state || !Array.isArray(state.days)) return false
  if (opts?.shared) return true
  const stops = state.days.reduce(
    (sum, d) => sum + (Array.isArray(d.placeIds) ? d.placeIds.length : 0),
    0
  )
  if (stops > 0) return true
  if (!isDefaultTripTitle(state.title)) return true
  if (state.customDestination?.trim()) return true
  if (state.hotels?.some((h) => isRealHotelPlace(h?.place))) return true
  if (isRealHotelPlace(state.hotel)) return true
  const f = state.flight
  if (f?.arrivalTime || f?.departureTime || f?.outboundFlightNo?.trim() || f?.returnFlightNo?.trim()) return true
  if (state.travelStyles?.length || state.customPlaces?.length) return true
  if (state.ownedPassIds?.length || state.carRental) return true
  const m = state.members
  if (m && (m.seniors || m.teens || m.kids || m.toddlers || m.adults !== 2)) return true
  return false
}

/**
 * 純空白行程：0 站、未命名、沒有任何實質內容。
 * 不進帳號同步與正式列表；本機草稿先留著，7 天後自動清理，
 * 也可由我的行程一鍵清理。已分享（有 editKey／上架中）不在此列，
 * 呼叫端清理前必須另外排除。
 */
export function isPureEmptyTrip(state: PlannerState): boolean {
  return Boolean(state && Array.isArray(state.days)) && !hasSubstantiveContent(state)
}

/** 舊名保留：語意同 isPureEmptyTrip（draftTouched 不再影響判斷） */
export function isPristineBlankTrip(state: PlannerState): boolean {
  return isPureEmptyTrip(state)
}

export const EMPTY_DRAFT_TTL_DAYS = 7

/** 純空白草稿是否已超過 7 天沒動（沒有更新紀錄不猜年齡、不清） */
export function isExpiredEmptyDraft(state: PlannerState, now = Date.now()): boolean {
  if (!isPureEmptyTrip(state) || !state.updatedAt) return false
  const then = Date.parse(state.updatedAt)
  if (Number.isNaN(then)) return false
  return now - then > EMPTY_DRAFT_TTL_DAYS * 24 * 60 * 60 * 1000
}

/** 帳號紀錄層級的純空白判斷（沒有完整 state 時用） */
export interface AccountTripLike {
  id: string
  editKey?: string
  title: string
  stopsCount: number
  updatedAt?: string
  substantive?: boolean
}

export function isPureEmptyAccountRecord(
  record: AccountTripLike,
  publishedIds?: Set<string>
): boolean {
  if (record.stopsCount > 0) return false
  if (!isDefaultTripTitle(record.title)) return false
  if (record.substantive) return false
  // 已分享受保護：有共編金鑰或上架中都不清
  if (record.editKey) return false
  if (publishedIds?.has(record.id)) return false
  return true
}

export interface EmptyDraftScan {
  /** 可清理的空行程 id（本機＋帳號，去重） */
  ids: string[]
  /** 其中在帳號裡、需要一併移除帳號紀錄的 id */
  accountIds: string[]
}

/**
 * 掃描可清理的空行程：一鍵清理與自動清理共用。
 * 本機純空白且無 editKey；帳號純空白紀錄（見 isPureEmptyAccountRecord）。
 * 有實質內容、已分享、上架中的一律不列入。
 */
export function scanEmptyDrafts(
  accountTrips: AccountTripLike[] = [],
  publishedIds?: Set<string>
): EmptyDraftScan {
  const ids = new Set<string>()
  const accountIds: string[] = []
  if (import.meta.client) {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (!key || !key.startsWith(PLANNER_PREFIX)) continue
        const id = key.slice(PLANNER_PREFIX.length)
        if (localStorage.getItem(`tripfly_edit_key_${id}`)) continue
        if (publishedIds?.has(id)) continue
        try {
          const parsed = JSON.parse(localStorage.getItem(key) || '') as PlannerState
          if (parsed && isPureEmptyTrip(parsed)) ids.add(id)
        } catch {
          // 略過損壞的項目
        }
      }
    } catch {
      // 忽略無痕模式錯誤
    }
  }
  for (const record of accountTrips) {
    if (isPureEmptyAccountRecord(record, publishedIds)) {
      ids.add(record.id)
      accountIds.push(record.id)
    }
  }
  return { ids: [...ids], accountIds }
}

/**
 * 空白開始時重用既有的 0 站草稿（已實質編輯過、存下來的那份），
 * 不要每按一次新增就多一份。沒有可重用的回傳 null，呼叫端用 blankPlannerPath 開全新 id。
 */
export function findReusableBlankDraftId(): string | null {
  // 只重用純空白草稿；0 站但有實質內容（填了機票／標題等）是正式行程，不能拿來覆寫
  const scan = scanEmptyDrafts()
  return scan.ids[0] || null
}

/** 標題相似度（字元 bigram Dice）：AI 每次取的標題不完全一樣，同段行程也會差幾個字 */
export function titleSimilarity(a: string, b: string): number {
  const norm = (s: string) => s.replace(/[\s・·、，,。.\-—_()（）【】\[\]]/g, '').toLowerCase()
  const x = norm(a)
  const y = norm(b)
  if (!x || !y) return 0
  if (x === y) return 1
  const bigrams = (s: string) => {
    const set = new Map<string, number>()
    for (let i = 0; i < s.length - 1; i++) {
      const g = s.slice(i, i + 2)
      set.set(g, (set.get(g) || 0) + 1)
    }
    return set
  }
  const bx = bigrams(x)
  const by = bigrams(y)
  let hit = 0
  for (const [g, n] of bx) hit += Math.min(n, by.get(g) || 0)
  const total = [...bx.values()].reduce((s, n) => s + n, 0) + [...by.values()].reduce((s, n) => s + n, 0)
  return total ? (2 * hit) / total : 0
}

/**
 * 重複匯入檢查：清單裡已有同天數、標題高度相似（或同目的地且標題都含目的地）的行程，
 * 多半是同一段貼過一次。回傳最像的那份，沒有就 null。只提醒、不擋，使用者可照樣建立。
 */
export function findSimilarTrip(
  trips: MyTripSummary[],
  candidate: { title?: string; destination?: string; daysCount: number; excludeId?: string },
): MyTripSummary | null {
  const title = (candidate.title || '').trim()
  if (!title || !candidate.daysCount) return null
  let best: { trip: MyTripSummary; score: number } | null = null
  for (const trip of trips) {
    if (trip.id === candidate.excludeId) continue
    if (trip.daysCount !== candidate.daysCount) continue
    if (isDefaultTripTitle(trip.title)) continue
    const score = titleSimilarity(title, trip.title)
    const dest = (candidate.destination || '').trim()
    const sameDestination =
      !!dest && trip.destination === dest && title.includes(dest) && trip.title.includes(dest)
    if (score < 0.5 && !sameDestination) continue
    const rank = sameDestination ? Math.max(score, 0.5) : score
    if (!best || rank > best.score) best = { trip, score: rank }
  }
  return best?.trip || null
}

function addDays(dateStr: string, days: number): string | undefined {
  const d = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(d.getTime())) return undefined
  d.setDate(d.getDate() + days)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function listMyTrips(): MyTripSummary[] {
  if (!import.meta.client) return []
  const list: MyTripSummary[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key || !key.startsWith(PLANNER_PREFIX)) continue
      const id = key.slice(PLANNER_PREFIX.length)
      const raw = localStorage.getItem(key)
      if (!raw) continue
      try {
        const parsed = JSON.parse(raw) as PlannerState
        if (!parsed || !Array.isArray(parsed.days)) continue
        const stopsCount = countTripStops(parsed.days, parsed.customPlaces)
        const editKey =
          localStorage.getItem(`tripfly_edit_key_${id}`) || undefined
        // 純空白草稿不進正式列表也不計份數；本機先留著（排到一半找得回來），
        // 滿 7 天沒動才自動清理。已建雲端共編的不動（可能是別人分享來的）
        if (!editKey && isPureEmptyTrip(parsed)) {
          if (isExpiredEmptyDraft(parsed)) {
            try {
              localStorage.removeItem(key)
            } catch {
              // 忽略無痕模式錯誤
            }
          }
          continue
        }
        list.push({
          id,
          title: parsed.title || '未命名行程',
          cityId: parsed.cityId || 'busan',
          destination:
            parsed.customDestination?.trim() ||
            BUILTIN_DESTINATION_PROFILES[parsed.cityId]?.label ||
            '自訂目的地',
          daysCount: parsed.days.length,
          stopsCount,
          startDate: parsed.startDate,
          endDate: parsed.startDate
            ? addDays(parsed.startDate, Math.max(0, parsed.days.length - 1))
            : undefined,
          updatedAt: parsed.updatedAt,
          isCloud: Boolean(editKey),
          editKey
        })
      } catch {
        // 略過損壞的項目
      }
    }
  } catch {
    // 忽略無痕模式錯誤
  }
  // 最近編輯的排最前面；沒有編輯紀錄的舊資料排後面，再依出發日近到遠
  list.sort((a, b) => {
    const at = a.updatedAt ? Date.parse(a.updatedAt) : NaN
    const bt = b.updatedAt ? Date.parse(b.updatedAt) : NaN
    if (!Number.isNaN(at) && !Number.isNaN(bt)) return bt - at
    if (!Number.isNaN(at)) return -1
    if (!Number.isNaN(bt)) return 1
    return (a.startDate || '9999').localeCompare(b.startDate || '9999')
  })
  return list
}

export function formatLastEdited(updatedAt?: string): string {
  if (!updatedAt) return '尚無編輯紀錄'
  const then = new Date(updatedAt)
  if (Number.isNaN(then.getTime())) return '尚無編輯紀錄'
  const diffMin = Math.floor((Date.now() - then.getTime()) / 60000)
  if (diffMin < 1) return '剛剛編輯'
  if (diffMin < 60) return `${diffMin} 分鐘前編輯`
  const diffHour = Math.floor(diffMin / 60)
  if (diffHour < 24) return `${diffHour} 小時前編輯`
  const diffDay = Math.floor(diffHour / 24)
  if (diffDay < 30) return `${diffDay} 天前編輯`
  const y = then.getFullYear()
  const m = String(then.getMonth() + 1).padStart(2, '0')
  const d = String(then.getDate()).padStart(2, '0')
  return `${y}/${m}/${d} 編輯`
}


/**
 * 向伺服器刷新雲端行程的本機副本：站數、標題、日期與最後編輯時間
 * 以伺服器紀錄為準。回傳是否有任何一筆被更新。
 */
export async function refreshMyTripsFromCloud(
  trips: MyTripSummary[]
): Promise<boolean> {
  if (!import.meta.client) return false
  const cloudTrips = trips.filter((t) => t.isCloud)
  if (cloudTrips.length === 0) return false
  let changed = false
  await Promise.all(
    cloudTrips.map(async (trip) => {
      try {
        const res = await fetch(`/api/trips/${encodeURIComponent(trip.id)}`)
        if (!res.ok) return
        const payload = (await res.json()) as {
          updatedAt?: string
          plan?: PlannerState
        }
        if (!payload.plan || !Array.isArray(payload.plan.days)) return
        const plan: PlannerState = {
          ...payload.plan,
          updatedAt: payload.updatedAt || payload.plan.updatedAt
        }
        const raw = localStorage.getItem(`${PLANNER_PREFIX}${trip.id}`)
        const nextRaw = JSON.stringify(plan)
        if (raw !== nextRaw) {
          localStorage.setItem(`${PLANNER_PREFIX}${trip.id}`, nextRaw)
          changed = true
        }
      } catch {
        // 離線或伺服器暫時不穩就維持本機副本
      }
    })
  )
  return changed
}

/**
 * 「空白開始」要去的網址：有純空白草稿就重用，否則開全新 id。
 * 不走 /planner/new：那個網址會載入同名的本機草稿（訪客還沒存到雲端的那份），
 * 按空白開始卻打開舊行程。
 */
export function blankPlannerPath(reusableId: string | null = findReusableBlankDraftId(), now = Date.now()): string {
  return reusableId ? `/planner/${reusableId}` : `/planner/trip-${now.toString(36)}`
}

/** 本機行程清單變動（刪除、清理）時通知全站外框重算導覽徽章份數 */
export const MY_TRIPS_CHANGED_EVENT = 'tripfly:trips-changed'

export function notifyMyTripsChanged(): void {
  if (typeof window === 'undefined') return
  try {
    window.dispatchEvent(new Event(MY_TRIPS_CHANGED_EVENT))
  } catch {
    // 忽略
  }
}

/** 從這台裝置移除行程（草稿＋共編金鑰），並通知導覽徽章重算；store 可注入（測試用） */
export function removeLocalTrips(
  ids: string[],
  store: Pick<Storage, 'removeItem'> | null | undefined = typeof localStorage === 'undefined' ? null : localStorage
): void {
  for (const id of ids) {
    try {
      store?.removeItem(`tripfly_planner_v2_${id}`)
      store?.removeItem(`tripfly_edit_key_${id}`)
    } catch {
      // 忽略無痕模式錯誤
    }
  }
  notifyMyTripsChanged()
}
