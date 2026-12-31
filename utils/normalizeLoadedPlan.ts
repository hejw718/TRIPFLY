// 載入行程（雲端／data 參數／本機存檔）時對舊資料做的修補，從 pages/planner/[id].vue 拆出。
import type { Place, PlannerState } from '~/types/travel'
import { getPlaceById } from '~/data/places'
import { buildPlaceholderHotel, isPlaceholderHotelId } from '~/data/sampleHotels'
import { clonePlaceIntoPlan } from '~/utils/stopBuilders'
import { cleanImportedSummary } from '~/utils/routeTextImport'

// 舊行程自動帶入的範例飯店轉虛線佔位卡：座標不變，不再顯示真實飯店名
export function convertSampleHotelsToPlaceholder(plan: PlannerState) {
  const isSample = (id?: string) => !!id && id.startsWith('hotel-sample-')
  const placeholder = buildPlaceholderHotel(plan.cityId)
  if (!placeholder) return
  let touched = false
  for (const day of plan.days || []) {
    day.placeIds = day.placeIds.map((id) => {
      if (isSample(id)) { touched = true; return placeholder.id }
      return id
    })
  }
  if (isSample(plan.hotel?.id)) { plan.hotel = placeholder; touched = true }
  if (plan.hotels?.some((h) => isSample(h.place.id))) {
    plan.hotels = plan.hotels.filter((h) => !isSample(h.place.id))
    touched = true
  }
  if (touched && plan.customPlaces) {
    plan.customPlaces = plan.customPlaces.filter((cp) => !isSample(cp.id))
    if (!plan.customPlaces.some((cp) => cp.id === placeholder.id)) plan.customPlaces.push(placeholder)
  }
}

// 登記在 Step 2 的真飯店（佔位、舊範例飯店不算）
function registeredStayPlaces(plan: PlannerState): Place[] {
  const list = plan.hotels?.length ? plan.hotels.map((h) => h.place) : plan.hotel ? [plan.hotel] : []
  return list.filter((p) => p && !isPlaceholderHotelId(p.id) && !p.id.startsWith('hotel-sample-'))
}

const stayKey = (p: Pick<Place, 'name' | 'lat' | 'lng'>) =>
  `${(p.name || '').replace(/\s+/g, '').toLowerCase()}@${Number(p.lat).toFixed(6)},${Number(p.lng).toFixed(6)}`

/**
 * 同一間飯店在各天本來就該是同一個站點，改名、補定位才會整趟同步。修補兩種舊資料：
 * 1) 以前載入去重沒排除飯店，重複出現的飯店被拆成 stop-xxx 複本；
 * 2) 不連續住同一間（A→B→A）被存成兩個飯店站點。
 * 名稱與座標完全相同才接回，座標不同（可能是同品牌不同分店）不動。
 */
export function relinkHotelStops(plan: PlannerState): boolean {
  if (!plan || !Array.isArray(plan.days)) return false
  const stayPlaces = registeredStayPlaces(plan)
  if (stayPlaces.length === 0) return false
  const canonical = new Map<string, string>()
  const remap = new Map<string, string>()
  for (const place of stayPlaces) {
    const key = stayKey(place)
    const first = canonical.get(key)
    if (!first) canonical.set(key, place.id)
    else if (first !== place.id) remap.set(place.id, first)
  }
  for (const cp of plan.customPlaces || []) {
    if (!cp.id.startsWith('stop-')) continue
    const first = canonical.get(stayKey(cp))
    if (first) remap.set(cp.id, first)
  }
  if (remap.size === 0) return false
  // 第二段住宿改指向同一個飯店站點（住宿本身與訂房資料用住宿 id，不動）
  for (const stay of plan.hotels || []) {
    const to = remap.get(stay.place.id)
    if (to) stay.place = { ...stay.place, id: to }
  }
  const swap = (id: string) => remap.get(id) || id
  for (const day of plan.days) {
    if (Array.isArray(day.placeIds)) day.placeIds = day.placeIds.map(swap)
  }
  // 「已確認順序」簽名跟著換，不然接回後那幾天又跳建議順序
  if (Array.isArray(plan.dismissedRouteDays)) {
    plan.dismissedRouteDays = plan.dismissedRouteDays.map((sig) => {
      const at = sig.indexOf(':')
      return at < 0 ? sig : sig.slice(0, at + 1) + sig.slice(at + 1).split('>').map(swap).join('>')
    })
  }
  if (plan.customPlaces) plan.customPlaces = plan.customPlaces.filter((cp) => !remap.has(cp.id))
  return true
}

// 載入舊行程時自動去重：同一個地點 ID 出現第二次（含以上）就複製成獨立自訂地點，避免舊資料繼續互相覆蓋。
// 登記的飯店除外：整趟同一間飯店本來就共用一個站點（補定位、改名會整趟同步）。
export function deduplicateSharedPlaceIds(plan: PlannerState): boolean {
  if (!plan || !Array.isArray(plan.days)) return false
  const stayIds = new Set(registeredStayPlaces(plan).map((p) => p.id))
  const seenIds = new Set<string>()
  let mutated = false

  const lookupInPlan = (id: string): Place | undefined => {
    if (plan.hotel && plan.hotel.id === id) return plan.hotel
    const matchedStay = plan.hotels?.find((h) => h.place.id === id)
    if (matchedStay) return matchedStay.place
    return plan.customPlaces?.find((p) => p.id === id) || getPlaceById(id)
  }

  for (const day of plan.days) {
    if (!Array.isArray(day.placeIds)) continue
    for (let i = 0; i < day.placeIds.length; i++) {
      const pid = day.placeIds[i]
      if (!pid || stayIds.has(pid)) continue
      if (seenIds.has(pid)) {
        const src = lookupInPlan(pid)
        if (src) {
          const cloned = clonePlaceIntoPlan(src, plan)
          day.placeIds[i] = cloned.id
          seenIds.add(cloned.id)
          mutated = true
          // 住宿佔位／機場每天同 id，克隆換 id 後「已確認順序」簽名要跟著換，
          // 不然初次生成排好的天會因為簽名對不上又跳建議順序橫幅
          if (Array.isArray(plan.dismissedRouteDays)) {
            const prefix = `d${day.dayNumber}:`
            plan.dismissedRouteDays = plan.dismissedRouteDays.map((sig) =>
              sig.startsWith(prefix)
                ? prefix +
                  sig
                    .slice(prefix.length)
                    .split('>')
                    .map((id) => (id === pid ? cloned.id : id))
                    .join('>')
                : sig,
            )
          }
        }
      } else {
        seenIds.add(pid)
      }
    }
  }
  return mutated
}

/** 舊行程的匯入站簡介（每站都寫「從貼上的行程匯入：…」）換成現在的短寫法 */
export function cleanImportedSummaries(plan: PlannerState): void {
  const fix = (p?: Place) => {
    if (!p?.summary) return p
    const next = cleanImportedSummary(p.summary, p.name)
    return next === p.summary ? p : { ...p, summary: next }
  }
  if (plan.customPlaces) plan.customPlaces = plan.customPlaces.map((p) => fix(p)!)
  for (const stay of plan.hotels || []) stay.place = fix(stay.place)!
}

/** 載入的行程：先把拆開的同一間飯店接回、去重、再把範例飯店換成佔位卡 */
export function normalizeLoadedPlan(plan: PlannerState) {
  cleanImportedSummaries(plan)
  relinkHotelStops(plan)
  deduplicateSharedPlaceIds(plan)
  convertSampleHotelsToPlaceholder(plan)
}
