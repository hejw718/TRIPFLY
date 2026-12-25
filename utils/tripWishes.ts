// 許願池：前後端共用的整理規則與排序／建議天數。
// 資料存在雲端行程旁的獨立欄位（見 server/utils/tripWishStore.ts），要共編金鑰才讀寫得到。
import type { Place, TripWish, TripWishPlace } from '~/types/travel'
import { calculateDistanceKm } from '~/utils/routeMath'
import { isTrackableStop, samePlaceIdentity } from '~/utils/stopPlacement'
import { cleanOpenHours } from '~/utils/openHours'

export const WISH_MAX_ITEMS = 80
export const WISH_MAX_VOTES = 40
export const WISH_NAME_MAX = 60
export const WISH_BY_MAX = 20
export const WISH_DEFAULT_BY = '旅伴'

const VOTER_RE = /^[a-z0-9]{8,40}$/

const cleanText = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : ''

export function isValidVoterId(v: unknown): v is string {
  return typeof v === 'string' && VOTER_RE.test(v)
}

export function newVoterId(): string {
  return (Date.now().toString(36) + Math.random().toString(36).slice(2, 12)).toLowerCase()
}

export function newWishId(): string {
  return 'wish-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

/** 暱稱整理：空白就用「旅伴」 */
export function sanitizeWishBy(raw: unknown): string {
  return cleanText(raw, WISH_BY_MAX) || WISH_DEFAULT_BY
}

/** 許願池留過的暱稱（先留的在前、不含預設的「旅伴」）：從行程開分帳本時當成員建議 */
export function wishNicknames(wishes: Pick<TripWish, 'by' | 'createdAt'>[]): string[] {
  const sorted = [...wishes].sort((x, y) => String(x.createdAt).localeCompare(String(y.createdAt)))
  return [...new Set(sorted.map((w) => (w.by || '').trim()).filter((n) => n && n !== WISH_DEFAULT_BY))]
}

/** 從搜尋選到的地點取快照；名稱空白或座標不合理回 null */
export function sanitizeWishPlace(raw: unknown): TripWishPlace | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const name = cleanText(r.name, WISH_NAME_MAX)
  const lat = Number(r.lat)
  const lng = Number(r.lng)
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  const id = cleanText(r.id, 80) || `wish-place-${Date.now().toString(36)}`
  const stay = Number(r.stayMinutes)
  const mapsUrl = typeof r.mapsUrl === 'string' && /^https:\/\/[^\s]+$/i.test(r.mapsUrl) ? r.mapsUrl.slice(0, 300) : undefined
  // 手動只寫名稱（PlaceAutocomplete 的 manual-）或沒座標（0,0）算還沒定位
  const unlocated = r.unlocated === true || id.startsWith('manual-') || (lat === 0 && lng === 0)
  const out: TripWishPlace = {
    id,
    name,
    lat,
    lng,
    category: cleanText(r.category, 20) || '景點',
  }
  const localName = cleanText(r.localName, WISH_NAME_MAX)
  if (localName) out.localName = localName
  const summary = cleanText(r.summary, 160)
  if (summary) out.summary = summary
  const openHours = cleanOpenHours(cleanText(r.openHours, 200)).slice(0, 120)
  if (openHours) out.openHours = openHours
  const nearestStation = cleanText(r.nearestStation, 80)
  if (nearestStation) out.nearestStation = nearestStation
  if (Number.isFinite(stay) && stay > 0) out.stayMinutes = Math.min(600, Math.round(stay))
  if (mapsUrl) out.mapsUrl = mapsUrl
  const gid = cleanText(r.googlePlaceId, 120)
  if (gid) out.googlePlaceId = gid
  if (unlocated) out.unlocated = true
  return out
}

/** 整份清單整理（讀 KV、寫回前都過一次）：去重 id、票數去重、上限 */
export function sanitizeWishes(raw: unknown): TripWish[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: TripWish[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const w = item as Record<string, unknown>
    const id = cleanText(w.id, 40)
    if (!id || seen.has(id)) continue
    const place = sanitizeWishPlace(w.place)
    if (!place) continue
    const voterIds = Array.isArray(w.voterIds)
      ? [...new Set(w.voterIds.filter(isValidVoterId))].slice(0, WISH_MAX_VOTES)
      : []
    const createdAt = typeof w.createdAt === 'string' && !Number.isNaN(Date.parse(w.createdAt))
      ? new Date(w.createdAt).toISOString()
      : new Date(0).toISOString()
    seen.add(id)
    out.push({ id, place, by: sanitizeWishBy(w.by), createdAt, voterIds })
    if (out.length >= WISH_MAX_ITEMS) break
  }
  return out
}

/**
 * 同一個地點已經有人許過就不再新增，改成幫它 +1。
 * 判斷有先後：先比 id，再交給 samePlaceIdentity（兩邊都有 Google id 就以 id 為準）。
 * 以前是 id ‖ googleId ‖ 名稱 的 OR 串，名稱那條會蓋過 Google id，
 * 而且名稱比對還去掉括號，兩間不同分店的星巴克會被併成同一則，
 * 後許的那個地點直接被丟掉，只剩幫前一則 +1。
 */
export function findSameWish(wishes: TripWish[], place: TripWishPlace): TripWish | undefined {
  return (
    wishes.find((w) => w.place.id === place.id) ||
    wishes.find((w) => samePlaceIdentity(w.place, place))
  )
}

export type WishAction =
  | { action: 'add'; place: unknown; by?: unknown; voterId: unknown }
  | { action: 'vote' | 'unvote'; wishId: unknown; voterId: unknown }
  | { action: 'remove'; wishId: unknown }

export type ApplyWishResult =
  | { ok: true; wishes: TripWish[]; wishId?: string; merged?: boolean }
  | { ok: false; status: number; message: string }

/** 套用一個動作（伺服器端用；純函式方便測試） */
export function applyWishAction(current: TripWish[], body: WishAction, now = new Date()): ApplyWishResult {
  const wishes = current.map((w) => ({ ...w, voterIds: [...w.voterIds] }))
  if (body.action === 'add') {
    if (!isValidVoterId(body.voterId)) return { ok: false, status: 400, message: '裝置代碼格式不正確，重新整理後再試。' }
    const place = sanitizeWishPlace(body.place)
    if (!place) return { ok: false, status: 400, message: '地點名稱不能空白。' }
    const same = findSameWish(wishes, place)
    if (same) {
      // 重複許願：幫原本那則 +1，不新增第二則
      if (!same.voterIds.includes(body.voterId) && same.voterIds.length < WISH_MAX_VOTES) same.voterIds.push(body.voterId)
      return { ok: true, wishes, wishId: same.id, merged: true }
    }
    if (wishes.length >= WISH_MAX_ITEMS) return { ok: false, status: 400, message: `許願池最多 ${WISH_MAX_ITEMS} 個地點，先刪掉一些再加。` }
    const wish: TripWish = {
      id: newWishId(),
      place,
      by: sanitizeWishBy(body.by),
      createdAt: now.toISOString(),
      voterIds: [body.voterId],
    }
    wishes.push(wish)
    return { ok: true, wishes, wishId: wish.id }
  }
  const target = wishes.find((w) => w.id === body.wishId)
  if (!target) return { ok: false, status: 404, message: '這個許願已經被刪掉了。' }
  if (body.action === 'remove') {
    return { ok: true, wishes: wishes.filter((w) => w !== target) }
  }
  if (!isValidVoterId(body.voterId)) return { ok: false, status: 400, message: '裝置代碼格式不正確，重新整理後再試。' }
  if (body.action === 'vote') {
    if (!target.voterIds.includes(body.voterId) && target.voterIds.length < WISH_MAX_VOTES) target.voterIds.push(body.voterId)
  } else {
    target.voterIds = target.voterIds.filter((v) => v !== body.voterId)
  }
  return { ok: true, wishes, wishId: target.id }
}

/** 顯示順序：票多的在前，同票先許的在前 */
export function sortWishes(wishes: TripWish[]): TripWish[] {
  return [...wishes].sort(
    (a, b) => b.voterIds.length - a.voterIds.length || Date.parse(a.createdAt) - Date.parse(b.createdAt),
  )
}

/** 排進行程用的地點：沒有 cityId 等欄位的快照補成完整 Place */
export function wishToPlace(wish: TripWish, base: Pick<Place, 'cityId' | 'cityName' | 'country'>): Place {
  const p = wish.place
  return {
    id: p.id.startsWith('wish-') ? p.id : `wish-${wish.id}`,
    name: p.name,
    localName: p.localName,
    cityId: base.cityId,
    cityName: base.cityName,
    country: base.country,
    category: (p.category || '景點') as Place['category'],
    lat: p.lat,
    lng: p.lng,
    stayMinutes: p.stayMinutes || 90,
    openHours: p.openHours || '',
    ...(p.nearestStation ? { nearestStation: p.nearestStation } : {}),
    summary: p.summary || (p.unlocated ? '旅伴許願的地點，還沒定位，補上 Google Maps 連結交通時間會準一點。' : '旅伴許願的地點'),
    estimatedCostTwd: 0,
    tags: ['許願'],
    ...(p.mapsUrl ? { mapsUrl: p.mapsUrl } : {}),
    ...(p.googlePlaceId ? { googlePlaceId: p.googlePlaceId } : {}),
  } as Place
}

/**
 * 建議排哪一天：離那天已排景點最近的一天（住宿、機場、空白餐點卡不算）。
 * 沒定位、或每天都還沒排景點就不建議。
 */
export function suggestWishDay(
  dayPlaces: Place[][],
  place: TripWishPlace,
  /** 這天排得下嗎（不會排到打烊後、也不把別站擠過營業時間）；有排得下的天就只從那些天挑 */
  fitsDay?: (dayIndex: number) => boolean,
): { dayIndex: number; nearestName: string; km: number; full?: boolean } | null {
  if (place.unlocated) return null
  const nearestOf = (dayIndices: number[]) => {
    let best: { dayIndex: number; nearestName: string; km: number } | null = null
    for (const dayIndex of dayIndices) {
      for (const p of dayPlaces[dayIndex] || []) {
        if (!isTrackableStop(p) || !Number.isFinite(p.lat) || !Number.isFinite(p.lng) || (p.lat === 0 && p.lng === 0)) continue
        const km = calculateDistanceKm(place.lat, place.lng, p.lat, p.lng)
        if (!best || km < best.km) best = { dayIndex, nearestName: p.name, km }
      }
    }
    return best
  }
  const all = dayPlaces.map((_, i) => i)
  if (fitsDay) {
    const roomyDays = all.filter((i) => fitsDay(i))
    const roomy = nearestOf(roomyDays)
    if (roomy) return roomy
    // 排得下、但那天還沒排任何景點 → 沒有可以量距離的錨點。
    // 以前會掉到下面回「最近的那天」並標 full，等於把空白天藏起來，
    // 明明有地方排卻跟使用者說排不下。
    if (roomyDays.length) return { dayIndex: roomyDays[0], nearestName: '', km: 0 }
    const nearest = nearestOf(all)
    return nearest && { ...nearest, full: true }
  }
  return nearestOf(all)
}
