// 我的行程清單：掃描這台裝置存過的所有規劃器（本機草稿＋已建立雲端共編的行程）。
// 沒有帳號系統，雲端行程靠本機存的 edit key 認領；用共編連結開啟過的行程
// 會在開啟時存一份本機副本，所以也會出現在這裡。
import type { CityId, PlannerState } from '~/types/travel'
import { BUILTIN_DESTINATION_PROFILES } from '~/utils/destination'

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

/**
 * 0 站且未實質編輯過的空白草稿：只是點進來看一眼留下的，不算一份行程。
 * 改過標題／目的地、加了飯店班機風格、或延遲存檔已啟用（draftTouched）都不算空白。
 */
export function isPristineBlankTrip(state: PlannerState): boolean {
  if (!state || !Array.isArray(state.days)) return false
  if (state.draftTouched) return false
  const stops = state.days.reduce(
    (sum, d) => sum + (Array.isArray(d.placeIds) ? d.placeIds.length : 0),
    0
  )
  if (stops > 0) return false
  const title = (state.title || '').trim()
  if (!DEFAULT_TITLES.has(title) && !title.startsWith('自訂行程 #')) return false
  if (state.customDestination?.trim()) return false
  if (state.hotels?.length || state.hotel) return false
  if (state.flight?.arrivalTime || state.flight?.departureTime) return false
  if (state.travelStyles?.length || state.customPlaces?.length) return false
  const m = state.members
  if (m && (m.seniors || m.teens || m.kids || m.toddlers || m.adults !== 2)) return false
  return true
}

/**
 * 空白開始時重用既有的 0 站草稿（已實質編輯過、存下來的那份），
 * 不要每按一次新增就多一份。沒有可重用的回傳 null，呼叫端走 /planner/new。
 */
export function findReusableBlankDraftId(): string | null {
  const draft = listMyTrips().find((t) => t.stopsCount === 0 && !t.isCloud)
  return draft ? draft.id : null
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
        const stopsCount = parsed.days.reduce(
          (sum, d) => sum + (Array.isArray(d.placeIds) ? d.placeIds.length : 0),
          0
        )
        const editKey =
          localStorage.getItem(`tripfly_edit_key_${id}`) || undefined
        // 自動清理：0 站未編輯的本機空白草稿直接刪，不進列表也不計份數；
        // 已建雲端共編的不動（可能是別人分享來的）
        if (!editKey && isPristineBlankTrip(parsed)) {
          try {
            localStorage.removeItem(key)
          } catch {
            // 忽略無痕模式錯誤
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
