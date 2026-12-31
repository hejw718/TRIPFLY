// 改班機後補排首尾日：行程先用預估班機（14:00 落地／14:00 起飛）生成，
// 之後才填真的班機（例如 19:00 起飛），回程日會只排到上午、下午整段空白。
// 回程日補午餐＋附近小站填到去機場前，抵達日晚餐前空太久補一站。
// 班機改早時反過來：回程日排過頭（站排到起飛後）要修剪到趕得上飛機，
// 移除了哪些站回報給呼叫端講明（規劃頁有復原快照）。補了會趕不上飛機、
// 過 22:00、或撞營業時間的就不補。規劃頁改班機後呼叫，可復原。
import { getPlacesByCity } from '~/data/places'
import { customDestinationAirportPlace } from '~/utils/autoGenerateTrip'
import { openHoursRanges } from '~/utils/openHours'
import type { FlightSchedule, Place, PlannerState } from '~/types/travel'
import { dayToStops, stopsToDay } from '~/utils/routeDayInsert'
import {
  AIRPORT_ARRIVAL_BUFFER_MINUTES,
  calculateDistanceKm,
  computeDayTimeline,
  estimateTravelMinutes,
  inferStopMealLabel,
  isAirportPlace,
  isHotelPlace,
  isParkLikePlace,
} from '~/utils/routeMath'
import { isTransitHubSight } from '~/utils/transitHub'
import { isSameArrivalAirport, toMin } from '~/utils/flightTimeline'
import { resolvePlaceFromState } from '~/utils/resolvePlanPlace'

type PlannerDay = PlannerState['days'][number]

function openRange(p: Place): { open: number; close: number } | null {
  if (/24\s*小時/.test(p.openHours || '')) return null
  const ranges = openHoursRanges(p.openHours)
  if (!ranges.length) return null
  const open = Math.min(...ranges.map(([o]) => o))
  const close = Math.max(...ranges.map(([o, c]) => (c <= o ? c + 1440 : c)))
  return { open, close }
}

const isBase = (p?: Place) => !p || isHotelPlace(p) || isAirportPlace(p) || p.category === '交通樞紐'
// 這裡問的是「這天補站時，類似的地點是不是已經排過了」，不是「是不是同一個地點」，
// 所以刻意去掉括號：淺草寺（雷門）跟淺草寺算同一類，不要重複補。
// 判斷「是不是同一個地點」請用 stopPlacement 的 samePlaceIdentity。
  const looseName = (n: string) => n.replace(/[（(].*?[）)]/g, '').replace(/\s+/g, '').toLowerCase()

export interface EdgeRefillResult {
  plan: PlannerState
  /** 每天補了哪些站（dayIndex 0 起算）；extended 是延長停留的站；
   *  removed 是班機改早、回程日排過頭被移掉的站（要明說，不能默默刪）；
   *  startShifted 是修剪完出發時間還是太晚、把開跑提早到的時間 */
  added: Array<{ dayIndex: number; names: string[]; extended?: string[]; removed?: string[]; startShifted?: string }>
}

/** 候選池：自訂城市用 AI 池（customPlaces 裡 aiUnverified 的站），內建城市用資料庫 */
function candidatePool(plan: PlannerState): Place[] {
  const ai = (plan.customPlaces || []).filter((p) => p.aiUnverified)
  if (plan.customDestination?.trim()) return ai
  return [...ai, ...getPlacesByCity(plan.cityId)]
}

export function refillEdgeDaysForFlight(
  plan: PlannerState,
  options: {
    mode?: 'transit' | 'car' | 'taxi'
    /** 補抵達日機場（預設補）。規劃器只在第一次填落地時間時補，之後使用者刪掉的機場不再塞回去 */
    addArrivalAirport?: boolean
    /** 補回程日機場（預設補）。同上，只在第一次填起飛時間時補 */
    addDepartureAirport?: boolean
  } = {},
): EdgeRefillResult {
  const flight = plan.flight
  const days = plan.days
  if (!flight || days.length < 2 || plan.tripKind === 'local') return { plan, added: [] }
  const mode = options.mode || (plan.transportMode === 'car' ? 'car' : plan.transportMode === 'taxi' ? 'taxi' : 'transit')
  const customPlaces = [...(plan.customPlaces || [])]
  // 住宿存在 hotels 裡：只查自訂站和資料庫會讀不到抵達日第一站的住宿，機場就補不上
  const resolve = (id: string) => resolvePlaceFromState({ ...plan, customPlaces }, id)
  const scheduledNames = new Set(
    days.flatMap((d) => d.placeIds.map((id) => resolve(id)).filter((p): p is Place => Boolean(p)).map((p) => looseName(p.name))),
  )
  const pool = candidatePool(plan).filter(
    (p) =>
      Number.isFinite(p.lat) && Number.isFinite(p.lng) && !(p.lat === 0 && p.lng === 0) &&
      !isBase(p) && !isTransitHubSight(p) && !p.id.startsWith('meal-'),
  )
  const added: EdgeRefillResult['added'] = []
  const nextDays = [...days]

  const timelineOf = (day: PlannerDay, places: Place[], dayIndex: number, f: FlightSchedule) =>
    computeDayTimeline(places, dayIndex + 1, mode, f, day.stayOverrides, day.startTime, day.stopStartOverrides, day.segmentOverrides)

  const placesOf = (day: PlannerDay) => day.placeIds.map((id) => resolve(id))

  const take = (p: Place) => scheduledNames.add(looseName(p.name))
  const unused = (p: Place) => !scheduledNames.has(looseName(p.name))

  /** 試著把 place 插在 day 的某個位置，回傳插好的新 day（不檢查） */
  const insertAt = (day: PlannerDay, at: number, placeId: string, meal?: 'lunch', stay?: number): PlannerDay => {
    const stops = dayToStops(day)
    // 新站前一段的交通覆寫是「前一站 → 原下一站」的，插入後不適用，清掉
    if (at > 0 && stops[at - 1]) stops[at - 1] = { ...stops[at - 1], segment: undefined, segmentPass: undefined }
    stops.splice(at, 0, { placeId, ...(meal ? { meal } : {}), ...(stay ? { stay } : {}) })
    return stopsToDay(day, stops)
  }

  const fitsHours = (p: Place, arrive: number, depart: number) => {
    const r = openRange(p)
    if (!r) return true
    return arrive >= r.open && depart <= r.close
  }

  // ---- 機場站：行程是在沒有機場站的時候生成的（舊版、或生成時沒填班機），
  // 改填班機後補上抵達日「機場入境 → 機場快線 → 住宿寄放行李」拆段與回程日機場，
  // 跟一開始就填班機生成的結果一樣 ----
  const airportFor = (): Place | null => {
    if (plan.customDestination?.trim()) return customDestinationAirportPlace(plan.customDestination.trim(), plan.cityId)
    return getPlacesByCity(plan.cityId).find((p) => isAirportPlace(p)) || null
  }
  const airport = airportFor()
  const airportAdded: Record<number, string[]> = {}
  if (airport) {
    const ensureAirportPlace = () => {
      if (plan.customDestination?.trim() && !customPlaces.some((p) => p.id === airport.id)) customPlaces.push(airport)
    }
    // 天數已引用機場、站點資料卻沒有（舊版只寫回 days）：先補回資料，免得後面讀到空站
    if (nextDays.some((d) => d.placeIds.includes(airport.id)) && !resolve(airport.id)) ensureAirportPlace()
    // 抵達日：第一站不是機場 → 前面補機場；第一站是住宿（入境緩衝全塞在住宿卡）時住宿改回寄放行李 30 分。
    // 使用者填的落地機場跟內建機場不同（飛別的機場進來）就不補
    const first = nextDays[0]
    const firstPlaces = placesOf(first)
    if (options.addArrivalAirport !== false && toMin(flight.arrivalTime) >= 0 && firstPlaces[0] && isSameArrivalAirport(flight, airport) && !firstPlaces.some((p) => isAirportPlace(p)) && !first.placeIds.includes(airport.id)) {
      ensureAirportPlace()
      const stops = dayToStops(first)
      if (isHotelPlace(firstPlaces[0])) stops[0] = { ...stops[0], stay: 30, note: '先到住宿寄放行李（多數飯店 15:00 後才能入住），再出門' }
      stops.unshift({ placeId: airport.id, stay: 60, note: '入境／通關＋領行李約 60 分鐘（估算，依現場排隊為準）' })
      nextDays[0] = stopsToDay(first, stops)
      airportAdded[0] = [airport.name]
    }
    // 回程日：最後一站不是機場 → 補上
    const lastI = nextDays.length - 1
    const lastDay = nextDays[lastI]
    const lastPlaces = placesOf(lastDay)
    if (options.addDepartureAirport !== false && toMin(flight.departureTime) >= 0 && lastPlaces.length && !lastPlaces.some((p) => isAirportPlace(p)) && !lastDay.placeIds.includes(airport.id)) {
      ensureAirportPlace()
      const stops = dayToStops(lastDay)
      stops.push({ placeId: airport.id, note: '提早到機場報到、托運行李，過安檢後候機' })
      nextDays[lastI] = stopsToDay(lastDay, stops)
      airportAdded[lastI] = [airport.name]
    }
  }

  // ---- 回程日：補午餐＋附近小站，填到去機場前 ----
  const lastIdx = days.length - 1
  const dep = toMin(flight.departureTime)
  if (Number.isFinite(dep)) {
    let day = nextDays[lastIdx]
    const names: string[] = []
    const extended: string[] = []
    // 到機場的最晚時間：起飛前 2.5 小時；沒有機場站時再扣進城的路（約 50 分）
    const hasAirportStop = isAirportPlace(
      placesOf(day).filter((p): p is Place => Boolean(p)).at(-1),
    )
    const cap = dep - AIRPORT_ARRIVAL_BUFFER_MINUTES - (hasAirportStop ? 0 : 50) - 15
    const endOf = (d: PlannerDay) => {
      // 有站點資料遺失（自訂站沒跟著行程走）也不能整段跳過修剪：
      // 用讀得到的站算收尾（逐站覆寫跟著重映），至少把排過頭的站移掉
      const all = placesOf(d)
      const keptIdx = all.map((p, i) => (p ? i : -1)).filter((i) => i >= 0)
      const places = keptIdx.map((i) => all[i] as Place)
      if (!places.length) return NaN
      const remap = <T,>(rec?: Record<number, T>) => {
        if (!rec) return undefined
        const out: Record<number, T> = {}
        keptIdx.forEach((oldI, newI) => {
          if (rec[oldI] != null) out[newI] = rec[oldI]
        })
        return Object.keys(out).length ? out : undefined
      }
      const view: PlannerDay = keptIdx.length === all.length
        ? d
        : {
            ...d,
            stayOverrides: remap(d.stayOverrides),
            stopStartOverrides: remap(d.stopStartOverrides),
            segmentOverrides: remap(d.segmentOverrides),
          }
      const tl = timelineOf(view, places, lastIdx, flight)
      if (!tl.length) return NaN
      const lastI = places.length - 1
      return toMin(isAirportPlace(places[lastI]) ? tl[lastI].arrivalTime : tl[lastI].departTime)
    }
    const hasLunch = (d: PlannerDay) => {
      const places = placesOf(d) as Place[]
      const tl = timelineOf(d, places, lastIdx, flight)
      return places.some((p, i) => p && tl[i] && inferStopMealLabel(p, toMin(d.stopStartOverrides?.[i] || tl[i].arrivalTime), d.stopMealOverrides?.[i]) === '午餐')
    }
    const lunchAt = (d: PlannerDay) => {
      const places = placesOf(d) as Place[]
      const tl = timelineOf(d, places, lastIdx, flight)
      const i = places.findIndex((p, k) => p && tl[k] && inferStopMealLabel(p, toMin(d.stopStartOverrides?.[k] || tl[k].arrivalTime), d.stopMealOverrides?.[k]) === '午餐')
      return i >= 0 ? toMin(d.stopStartOverrides?.[i] || tl[i].arrivalTime) : NaN
    }
    // 班機改早：回程日原本排到下午、現在趕不上飛機，先修剪再談補站。
    // 從最後的非 base 站開始移（午餐排太晚先移午餐），移到到機場時間
    // 回到 cap 內；移掉的站名記下來明說，呼叫端有復原快照可救回。
    const removedNames: string[] = []
    for (let guard = 0; guard <= day.placeIds.length; guard++) {
      const end = endOf(day)
      if (!Number.isFinite(end) || end <= cap) break
      const places = placesOf(day)
      let dropIdx = -1
      for (let i = places.length - 1; i >= 0; i--) {
        if (places[i] && !isBase(places[i])) { dropIdx = i; break }
      }
      if (dropIdx < 0) break
      const dropped = places[dropIdx] as Place
      const stops = dayToStops(day)
      stops.splice(dropIdx, 1)
      // 前一段交通覆寫是往被移站的，清掉避免套到下一站
      if (dropIdx > 0 && stops[dropIdx - 1]) {
        stops[dropIdx - 1] = { ...stops[dropIdx - 1], segment: undefined, segmentPass: undefined }
      }
      day = stopsToDay(day, stops)
      // 餐食卡被修剪掉也要明說（早班機趕不上原本的早餐），不能默默消失
      removedNames.push(dropped.name)
    }
    // 站都移完了還超界，多半是晚班機生成時把開跑挪晚（11:09 出門）：
    // 班機改早後出發時間要跟著提早，不然只剩住宿→機場還是趕不上
    let startShifted: string | undefined
    {
      const end = endOf(day)
      if (Number.isFinite(end) && end > cap) {
        const start = toMin(day.startTime) >= 0 ? toMin(day.startTime) : 9 * 60 + 30
        const shifted = Math.max(7 * 60, start - (end - cap))
        if (shifted < start) {
          startShifted = `${String(Math.floor(shifted / 60)).padStart(2, '0')}:${String(shifted % 60).padStart(2, '0')}`
          day = { ...day, startTime: startShifted }
        }
      }
    }
    const insertSlots = (d: PlannerDay) => {
      const places = placesOf(d)
      let first = 0
      while (first < places.length && isBase(places[first])) first++
      const last = hasAirportStop ? places.length - 1 : places.length
      const out: number[] = []
      for (let at = Math.max(1, Math.min(first, last)); at <= last; at++) out.push(at)
      return out.length ? out : [last]
    }
    const anchorOf = (d: PlannerDay) => {
      const places = placesOf(d).filter((p): p is Place => Boolean(p))
      return [...places].reverse().find((p) => !isBase(p)) || places.find((p) => isHotelPlace(p)) || places[0]
    }
    /** 在所有可插的位置試，挑符合條件、加最少移動（午餐挑最接近 12:00）的那個 */
    const tryPlace = (d: PlannerDay, p: Place, asLunch: boolean, stay?: number): PlannerDay | null => {
      let best: { day: PlannerDay; score: number } | null = null
      const baseEnd = endOf(d)
      for (const at of insertSlots(d)) {
        let trial = insertAt(d, at, p.id, asLunch ? 'lunch' : undefined, stay)
        const places = placesOf(trial)
        if (places.some((x) => !x)) continue
        let tl = timelineOf(trial, places as Place[], lastIdx, flight)
        let arrive = toMin(tl[at].arrivalTime)
        // 回程日第一站太早到（還沒開門／午餐太早）：晚點出門，最晚 10:30 出發
        const isFirstStop = places.slice(0, at).every((x) => isBase(x as Place))
        const wantFrom = asLunch ? 11 * 60 + 30 : openRange(p)?.open
        if (isFirstStop && wantFrom != null && arrive < wantFrom) {
          const start = toMin(trial.startTime) >= 0 ? toMin(trial.startTime) : toMin(tl[0].arrivalTime)
          const shifted = Math.min(10 * 60 + 30, start + (wantFrom - arrive))
          if (shifted > start) {
            trial = { ...trial, startTime: `${String(Math.floor(shifted / 60)).padStart(2, '0')}:${String(shifted % 60).padStart(2, '0')}` }
            tl = timelineOf(trial, places as Place[], lastIdx, flight)
            arrive = toMin(tl[at].arrivalTime)
          }
        }
        const depart = toMin(tl[at].departTime)
        const end = endOf(trial)
        if (!(end <= cap)) continue
        if (!fitsHours(p, arrive, depart)) continue
        if (asLunch && (arrive < 11 * 60 || arrive > 14 * 60)) continue
        const prev = places[at - 1] as Place
        const next = places[at + 1] as Place | undefined
        const detour =
          estimateTravelMinutes(prev, p, mode).minutes +
          (next ? estimateTravelMinutes(p, next, mode).minutes - estimateTravelMinutes(prev, next, mode).minutes : 0)
        // 景點優先塞進既有的等待空檔（例如午餐前），讓整天往後推得最少
        const score = asLunch ? Math.abs(arrive - 12 * 60) + detour : (end - baseEnd) + detour * 0.5
        if (!best || score < best.score) best = { day: trial, score }
      }
      return best?.day || null
    }

    for (let guard = 0; guard < 5; guard++) {
      const end = endOf(day)
      if (!Number.isFinite(end) || cap - end < 60) break
      const anchor = anchorOf(day)
      const near = (p: Place) => (anchor ? calculateDistanceKm(anchor.lat, anchor.lng, p.lat, p.lng) : 0)
      const needLunch = !hasLunch(day)
      let placed = false
      if (needLunch) {
        const lunches = pool
          .filter((p) => p.category === '知名餐廳' && unused(p) && !(p.tags || []).every((t) => t === '早餐' || t === '晚餐'))
          .filter((p) => near(p) <= 8)
          .sort((a, b) => Number((b.tags || []).includes('午餐')) - Number((a.tags || []).includes('午餐')) || near(a) - near(b))
        for (const r of lunches.slice(0, 6)) {
          const next = tryPlace(day, r, true)
          if (next) { day = next; take(r); names.push(r.name); placed = true; break }
        }
      }
      if (!placed) {
        const sights = pool
          .filter((p) => p.category !== '知名餐廳' && unused(p))
          // 停留超過 3 小時的（動物園、大型樂園）補半天不划算；2～3 小時的商圈可縮短停留
          .filter((p) => (p.stayMinutes || 90) <= 180 && !isParkLikePlace(p))
          .filter((p) => near(p) <= 10)
          .sort((a, b) => near(a) - near(b))
        for (const s of sights.slice(0, 8)) {
          // 時間不夠整段停留時縮短（最少 45 分），例如只剩 1.5 小時就逛 50 分鐘
          const full = s.stayMinutes || 90
          const short = Math.max(45, Math.min(full, 120, cap - end - 50))
          const next = (full <= 120 ? tryPlace(day, s, false) : null) || (short < full ? tryPlace(day, s, false, short) : null)
          // 補景點不能把剛排好的午餐擠掉，也不能把午餐推過 13:30
          const lunchOk = (d: PlannerDay) => {
            const before = lunchAt(day)
            const after = lunchAt(d)
            return !Number.isFinite(before) || after <= Math.max(13 * 60 + 30, before)
          }
          if (next && (needLunch || (hasLunch(next) && lunchOk(next)))) { day = next; take(s); names.push(s.name); placed = true; break }
        }
      }
      if (!placed) break
    }
    // 補不進新站但還早：把剛才縮短停留的站延長回原本建議的停留，別太早到機場乾等。
    // 延長會把午餐推過 13:30 時，改試把這站挪到午餐後再延長；挑最晚（但趕得上）到機場的排法
    // 之前補排縮短過的站（班機又改晚了）也一起延長
    const shortened = (placesOf(day) as Place[])
      .filter((p, i) => p && !isBase(p) && p.category !== '知名餐廳' && (day.stayOverrides?.[i] ?? Infinity) < (p.stayMinutes || 90))
      .map((p) => p.name)
    const stretchNames = [...new Set([...names, ...shortened])]
    // 已在起飛前 3 小時內到機場就不延長：不然每次補排都再延長一點，不冪等
    if (stretchNames.length && endOf(day) < dep - 180) {
      const lunchBefore = lunchAt(day)
      const lunchLimit = Math.max(13 * 60 + 30, Number.isFinite(lunchBefore) ? lunchBefore : 0)
      for (const name of stretchNames) {
        // 每輪重抓位置：前一站可能被挪動過
        const i = (placesOf(day) as Place[]).findIndex((x) => x?.name === name)
        const p = (placesOf(day) as Place[])[i]
        const cur = day.stayOverrides?.[i]
        if (!p || cur == null) continue
        const full = p.stayMinutes || 90
        const room = cap - endOf(day)
        if (!(room > 0) || cur >= full) continue
        const stops = dayToStops(day)
        const [rec] = stops.splice(i, 1)
        const without = stopsToDay(day, stops)
        const options: PlannerDay[] = []
        // 停留從「填滿」往下試到只多 15 分；挪位置後交通時間會變，所以每種長度都試
        for (let stay = Math.min(full, cur + room + 60); stay > cur; stay -= 15) {
          options.push({ ...day, stayOverrides: { ...day.stayOverrides, [i]: stay } })
          for (const at of insertSlots(without)) {
            const moved = dayToStops(without)
            moved.splice(at, 0, { ...rec, stay })
            options.push(stopsToDay(without, moved))
          }
        }
        let best: { day: PlannerDay; end: number } | null = null
        for (const trial of options) {
          const tp = placesOf(trial) as Place[]
          const k = tp.findIndex((x) => x?.id === p.id)
          const tl = timelineOf(trial, tp, lastIdx, flight)
          const e = endOf(trial)
          if (!(e <= cap) || !(lunchAt(trial) <= lunchLimit)) continue
          if (!fitsHours(p, toMin(tl[k].arrivalTime), toMin(tl[k].departTime))) continue
          if (!best || e > best.end) best = { day: trial, end: e }
        }
        if (best && best.end > endOf(day)) {
          day = best.day
          if (!names.includes(name)) extended.push(name)
        }
      }
    }
    // 補完還是太早到機場（起飛前超過 3 小時）：晚點出門，不要在機場乾等；
    // 午餐不推過 13:30、開跑不晚於 11:30，挪完驗證趕得上才採用
    {
      const end = endOf(day)
      const target = dep - 170
      if (Number.isFinite(end) && end < dep - 180) {
        const start = toMin(day.startTime) >= 0 ? toMin(day.startTime) : 9 * 60 + 30
        const lunch = lunchAt(day)
        const shift = Math.min(
          target - end,
          11 * 60 + 30 - start,
          Number.isFinite(lunch) ? 13 * 60 + 30 - lunch : Infinity
        )
        if (shift >= 5) {
          const shifted = start + shift
          const trial = {
            ...day,
            startTime: `${String(Math.floor(shifted / 60)).padStart(2, '0')}:${String(shifted % 60).padStart(2, '0')}`
          }
          if (endOf(trial) <= cap) day = trial
        }
      }
    }
    if (names.length) {
      // 生成時寫的「回程時間比較緊，建議在機場吃」已經不適用
      if (hasLunch(day) && day.stopNotes) {
        const notes = { ...day.stopNotes }
        for (const [k, v] of Object.entries(notes)) {
          const cleaned = v.split('；').filter((part) => !part.includes('回程時間比較緊')).join('；')
          if (cleaned) notes[Number(k)] = cleaned
          else delete notes[Number(k)]
        }
        day = { ...day, stopNotes: Object.keys(notes).length ? notes : undefined }
        if (!day.stopNotes) delete day.stopNotes
      }
      nextDays[lastIdx] = day
      added.push({
        dayIndex: lastIdx,
        names,
        ...(removedNames.length ? { removed: removedNames } : {}),
        ...(startShifted ? { startShifted } : {}),
      })
    } else if (extended.length || removedNames.length || startShifted) {
      nextDays[lastIdx] = day
      added.push({
        dayIndex: lastIdx,
        names: [],
        ...(extended.length ? { extended } : {}),
        ...(removedNames.length ? { removed: removedNames } : {}),
        ...(startShifted ? { startShifted } : {}),
      })
    }
  }

  // ---- 抵達日：晚餐前空 2 小時以上（落地改早了）補一站 ----
  const arr = toMin(flight.arrivalTime)
  if (Number.isFinite(arr)) {
    let day = nextDays[0]
    const names: string[] = []
    for (let guard = 0; guard < 2; guard++) {
      const places = placesOf(day)
      if (places.some((p) => !p)) break
      const tl = timelineOf(day, places as Place[], 0, flight)
      // 找晚餐前的空檔（晚餐指定 17:30 開始造成的等待）
      const dinnerAt = (places as Place[]).findIndex(
        (p, i) => tl[i] && inferStopMealLabel(p, toMin(day.stopStartOverrides?.[i] || tl[i].arrivalTime), day.stopMealOverrides?.[i]) === '晚餐',
      )
      if (dinnerAt <= 0) break
      const gap = toMin(day.stopStartOverrides?.[dinnerAt] || tl[dinnerAt].arrivalTime) - toMin(tl[dinnerAt - 1].departTime) -
        estimateTravelMinutes(places[dinnerAt - 1] as Place, places[dinnerAt] as Place, mode).minutes
      if (!(gap >= 120)) break
      const prev = places[dinnerAt - 1] as Place
      const near = (p: Place) => calculateDistanceKm(prev.lat, prev.lng, p.lat, p.lng)
      const sights = pool
        .filter((p) => p.category !== '知名餐廳' && unused(p) && (p.stayMinutes || 90) <= Math.min(150, gap) && !isParkLikePlace(p))
        .filter((p) => near(p) <= 6)
        .sort((a, b) => near(a) - near(b))
      let placed = false
      for (const s of sights.slice(0, 8)) {
        const trial = insertAt(day, dinnerAt, s.id)
        const tp = placesOf(trial) as Place[]
        const ttl = timelineOf(trial, tp, 0, flight)
        const arrive = toMin(ttl[dinnerAt].arrivalTime)
        const depart = toMin(ttl[dinnerAt].departTime)
        const dinnerStart = toMin(trial.stopStartOverrides?.[dinnerAt + 1] || ttl[dinnerAt + 1]?.arrivalTime)
        const lastDepart = toMin(ttl[ttl.length - 1].departTime)
        if (!fitsHours(s, arrive, depart) || depart > dinnerStart || lastDepart > 22 * 60) continue
        day = trial
        take(s)
        names.push(s.name)
        placed = true
        break
      }
      if (!placed) break
    }
    if (names.length) {
      nextDays[0] = day
      added.push({ dayIndex: 0, names })
    }
  }

  for (const [k, names] of Object.entries(airportAdded)) {
    const dayIndex = Number(k)
    const hit = added.find((a) => a.dayIndex === dayIndex)
    if (hit) hit.names = [...names, ...hit.names]
    else added.push({ dayIndex, names })
  }
  if (!added.length) return { plan, added }
  return {
    plan: { ...plan, days: nextDays, ...(customPlaces.length !== (plan.customPlaces || []).length ? { customPlaces } : {}) },
    added: added.sort((a, b) => a.dayIndex - b.dayIndex),
  }
}
