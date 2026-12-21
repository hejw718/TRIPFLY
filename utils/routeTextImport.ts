// 貼上網路行程（部落格／IG／Threads 的多天行程文字）→ AI 依天整理 → 逐站定位 → 加進自己的行程。
// AI 只負責「讀」：把文字拆成哪天、哪幾站、地址、可選段落；回來的東西在這裡一律驗證、裁長度，
// 不合格的欄位丟掉。不編造地點：原文沒提的不收，沒有具體店名的建議（「晚餐吃御好燒」）放進 tips。
// 加進行程沿用 routeDayInsert（取代／接在後面／新增一天），每站都是自己行程的獨立站。
import type { CityId, Place, PlaceCategory, PlannerState } from '~/types/travel'
import { cleanTime } from '~/utils/bookingImport'
import { calculateDistanceKm } from '~/utils/routeMath'
import { dayContentStopCounts, type RouteDay, type RouteInsertMode } from '~/utils/routeDayInsert'

export type RouteTextCategory = 'sight' | 'food' | 'shopping' | 'nature' | 'culture'

export interface RouteTextStop {
  name: string
  /** 當地語言名稱（日文／韓文／英文），定位用 */
  localName?: string
  /** 原文寫的地址，原樣保留 */
  address?: string
  /** AI 推估的大概座標：用來檢查地圖搜尋結果有沒有找錯城市，搜尋不到時當暫定位置 */
  approx?: { lat: number; lng: number }
  note?: string
  stayMinutes?: number
  startTime?: string
  /** 原文標為可選／備案／加購（例如「48H Pass 才有」「彌山（可選）」） */
  optional: boolean
  /** 可選段落的名稱，同一段的站一起勾 */
  group?: string
  category: RouteTextCategory
}

export interface RouteTextDay {
  title: string
  stops: RouteTextStop[]
  /** 沒有具體地點的建議（必吃清單、購物區域），不會變成站點 */
  tips: string[]
}

export interface RouteTextExtract {
  title?: string
  /** 文章的目的地（AI 判斷，定位時當城市提示） */
  destination?: string
  days: RouteTextDay[]
}

export const ROUTE_TEXT_LIMITS = { maxChars: 8000, maxDays: 10, maxStopsPerDay: 15, maxStops: 60 }

export const ROUTE_TEXT_PROMPT = `你是旅遊行程整理助手。下面「原文」是使用者從網路複製的旅遊行程文章，請整理成 JSON（只回 JSON，不要其他文字）：
{
  "title": "文章標題，20 字內",
  "destination": "主要目的地城市，繁體中文，例如 釜山、廣島、京都",
  "days": [
    {
      "title": "這天的主題，例如 松島 → 海雲台",
      "stops": [
        {
          "name": "地點名稱，繁體中文",
          "localName": "當地語言的正式名稱（日本用日文、韓國用韓文、其他用英文），不確定就留空",
          "address": "原文有寫的地址，原樣照抄；原文沒寫就留空，不要自己補",
          "note": "原文對這站的重點，例如兌換時間、建議時段、怎麼去，80 字內",
          "stayMinutes": 原文有寫停留時間才填（分鐘，範圍取中間值），沒寫填 null,
          "startTime": "原文有寫幾點到才填 HH:MM，沒寫填 null",
          "optional": 原文標示可選、選擇性、備案、或只有某種方案才有（例如「如果買 48H 還可以」）就填 true,
          "group": "optional 為 true 時，那段的名稱，例如「48H Pass 加碼」「可選」；否則 null",
          "category": "sight / food / shopping / nature / culture 其中一個",
          "lat": 這個地點的緯度（小數 4 位），你確定位置才填，不確定填 null,
          "lng": 經度，同上
        }
      ],
      "tips": ["這天沒有具體地點的建議，例如「必吃：廣島御好燒、牡蠣」，每條 40 字內"]
    }
  ]
}
規則：
1. 有寫 Day 1、第一天、DAY 2 等就照原文分天；整篇沒有分天就全部放在同一天。
2. 只收原文明確提到、可以在地圖上找到的具體地點，不要自己加原文沒有的地點。
3. 不收住宿／飯店 Check-in、機場、單純轉乘的車站（例如「搭 JR 到宮島口站」的宮島口站不收；但車站本身是目的地，例如觀光列車的乘車站，可以收）。
4. 一行寫了好幾個地點（例如「宮島老街、五重塔、千疊閣」）要拆成好幾站。
5. 「晚餐吃御好燒」「本通商店街或百貨」這種沒有特定店家的建議，放 tips，不要當站點；但有明確商店街名稱且原文建議去逛的，可以當站點（category 用 shopping）。
6. 文章最後的通用補充（服裝、伴手禮清單、交通查詢）不要收。
7. 順序照原文。最多 10 天，每天最多 15 站。

原文：
`

const CATEGORIES: RouteTextCategory[] = ['sight', 'food', 'shopping', 'nature', 'culture']

const clean = (v: unknown, max: number): string | undefined => {
  if (typeof v !== 'string') return undefined
  const s = v.replace(/\s+/g, ' ').trim().slice(0, max)
  return s || undefined
}

function cleanStay(v: unknown): number | undefined {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  if (!Number.isFinite(n) || n <= 0) return undefined
  // 以 15 分為單位，最多 10 小時
  return Math.min(600, Math.max(15, Math.round(n / 15) * 15))
}

function sanitizeStop(raw: unknown): RouteTextStop | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const name = clean(r.name, 40)
  if (!name) return null
  const optional = r.optional === true
  const category = CATEGORIES.includes(r.category as RouteTextCategory) ? (r.category as RouteTextCategory) : 'sight'
  const stop: RouteTextStop = { name, optional, category }
  const localName = clean(r.localName, 60)
  if (localName && localName !== name) stop.localName = localName
  const address = clean(r.address, 120)
  if (address) stop.address = address
  const note = clean(r.note, 120)
  if (note) stop.note = note
  const stay = cleanStay(r.stayMinutes)
  if (stay) stop.stayMinutes = stay
  const start = cleanTime(r.startTime)
  if (start) stop.startTime = start
  if (optional) stop.group = clean(r.group, 20) || '可選'
  const lat = typeof r.lat === 'number' ? r.lat : NaN
  const lng = typeof r.lng === 'number' ? r.lng : NaN
  // 0,0 或超出範圍的不收
  if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (Math.abs(lat) > 0.01 || Math.abs(lng) > 0.01)) {
    stop.approx = { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) }
  }
  return stop
}

/** 驗證 AI 回傳；沒有任何站點就回 null */
export function sanitizeRouteTextExtract(raw: unknown): RouteTextExtract | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const rawDays = Array.isArray(r.days) ? r.days.slice(0, ROUTE_TEXT_LIMITS.maxDays) : []
  let total = 0
  const days: RouteTextDay[] = []
  for (const d of rawDays) {
    if (!d || typeof d !== 'object') continue
    const dr = d as Record<string, unknown>
    const stops: RouteTextStop[] = []
    const seen = new Set<string>()
    for (const s of Array.isArray(dr.stops) ? dr.stops : []) {
      if (stops.length >= ROUTE_TEXT_LIMITS.maxStopsPerDay || total >= ROUTE_TEXT_LIMITS.maxStops) break
      const stop = sanitizeStop(s)
      if (!stop) continue
      const key = `${stop.name}|${stop.address || ''}`.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      stops.push(stop)
      total++
    }
    const tips = (Array.isArray(dr.tips) ? dr.tips : [])
      .map((t) => clean(t, 60))
      .filter((t): t is string => !!t)
      .slice(0, 6)
    if (!stops.length) continue
    days.push({ title: clean(dr.title, 40) || '', stops, tips })
  }
  if (!days.length) return null
  const out: RouteTextExtract = { days }
  const title = clean(r.title, 40)
  if (title) out.title = title
  const destination = clean(r.destination, 20)
  if (destination) out.destination = destination
  return out
}

/** 定位查法：原文地址最準，再來當地語言名稱，最後中文名稱 */
export function stopGeocodeQueries(stop: Pick<RouteTextStop, 'name' | 'localName' | 'address'>): string[] {
  return [stop.address, stop.localName, stop.name]
    .map((q) => q?.trim() || '')
    .filter((q, i, arr) => q && arr.indexOf(q) === i)
}

export interface StopLocation {
  lat: number
  lng: number
  displayAddress?: string
  /** 地圖搜尋不到，用的是 AI 推估的位置 */
  approximate?: boolean
}

/** 地圖搜尋結果離 AI 推估位置超過這個距離，當成找到同名的別處（例如 厳島神社 找到橫濱那間） */
export const APPROX_MISMATCH_KM = 25

/** 地圖搜尋結果可不可信：沒有 AI 推估就信；有的話要離推估位置夠近 */
export function agreesWithApprox(found: Pick<StopLocation, 'lat' | 'lng'>, approx?: { lat: number; lng: number }): boolean {
  if (!approx) return true
  return calculateDistanceKm(found.lat, found.lng, approx.lat, approx.lng) <= APPROX_MISMATCH_KM
}

/**
 * 定位結果裡離其他站太遠的（同名地點定位到別的城市）當成沒定位到。
 * 至少要 3 個有定位的站才判斷；用中位數當中心，避免被那個錯的點拉走。
 * 回傳每個位置是否保留（與 locations 同順序）。
 */
export function keepPlausibleLocations(locations: Array<StopLocation | null>, maxKm = 120): boolean[] {
  const pts = locations.filter((l): l is StopLocation => !!l)
  if (pts.length < 3) return locations.map((l) => !!l)
  const median = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b)
    const m = Math.floor(s.length / 2)
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
  }
  const cLat = median(pts.map((p) => p.lat))
  const cLng = median(pts.map((p) => p.lng))
  return locations.map((l) => !!l && calculateDistanceKm(cLat, cLng, l.lat, l.lng) <= maxKm)
}

/** 匯入的站跟行程原本的站（不含住宿以外也算）中心點距離；任一邊沒有座標回 null */
export function importDistanceKm(imported: StopLocation[], existing: Array<Pick<Place, 'lat' | 'lng'>>): number | null {
  const valid = existing.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
  if (!imported.length || !valid.length) return null
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
  return calculateDistanceKm(
    avg(imported.map((p) => p.lat)), avg(imported.map((p) => p.lng)),
    avg(valid.map((p) => p.lat)), avg(valid.map((p) => p.lng)),
  )
}

export type RouteTextTarget = { mode: RouteInsertMode; dayIndex?: number } | { mode: 'skip' }

/**
 * 預設放哪：從第一個還沒排景點的天開始，依序放進之後還空著的天；
 * 空的天用完就新增在最後。整份行程都排滿了就全部新增在最後。
 */
export function defaultRouteTextTargets(plan: PlannerState, importDays: number): RouteTextTarget[] {
  const counts = dayContentStopCounts(plan)
  const out: RouteTextTarget[] = []
  let cursor = counts.findIndex((c) => c === 0)
  for (let i = 0; i < importDays; i++) {
    if (cursor < 0 || cursor >= counts.length) {
      out.push({ mode: 'new-end' })
      continue
    }
    out.push({ mode: 'replace', dayIndex: cursor })
    let next = cursor + 1
    while (next < counts.length && counts[next] > 0) next++
    cursor = next
  }
  return out
}

const CATEGORY_TO_PLACE: Record<RouteTextCategory, PlaceCategory> = {
  sight: '景點',
  food: '知名餐廳',
  shopping: '美食商圈',
  nature: '自然景觀',
  culture: '文化古蹟',
}

export const UNLOCATED_SUMMARY = '從貼上的行程匯入（尚未定位，可補貼 Google Maps 連結取得精準路線）。'
export const APPROX_SUMMARY = '從貼上的行程匯入（位置是 AI 推估的，出發前建議確認，或補貼 Google Maps 連結）。'

export interface RouteTextBuildContext {
  cityId: CityId
  cityLabel: string
  country: string
  customDestination?: string
  sourceTitle: string
  /** 整批都沒定位時的暫放座標（行程裡最後一個站或城市中心） */
  fallback: Pick<Place, 'lat' | 'lng'>
  now?: number
}

/**
 * 把勾選的站組成 routeDayInsert 用的 RouteDay。
 * 沒定位的站暫放在同一天前一個有定位的站（或整批第一個有定位的站），摘要寫「尚未定位」，
 * 規劃器會提示補 Google Maps 連結。
 */
export function buildRouteDaysFromText(
  days: Array<{ title: string; stops: Array<{ stop: RouteTextStop; location: StopLocation | null }> }>,
  ctx: RouteTextBuildContext,
): RouteDay[] {
  const now = ctx.now ?? Date.now()
  const firstLocated = days.flatMap((d) => d.stops).find((s) => s.location)?.location
  let seq = 0
  return days
    .map((day, di) => {
      const places: Place[] = []
      const stops: RouteDay['stops'] = []
      let lastLoc: Pick<Place, 'lat' | 'lng'> | null = null
      for (const { stop, location } of day.stops) {
        const pos = location || lastLoc || firstLocated || ctx.fallback
        if (location) lastLoc = location
        const id = `txt-${ctx.cityId}-${now.toString(36)}-${(seq++).toString(36)}`
        places.push({
          id,
          name: stop.name,
          cityId: ctx.cityId,
          cityName: ctx.cityLabel,
          country: ctx.country,
          category: CATEGORY_TO_PLACE[stop.category],
          lat: pos.lat,
          lng: pos.lng,
          stayMinutes: stop.stayMinutes || (stop.category === 'food' ? 60 : 90),
          openHours: '',
          summary: !location
            ? UNLOCATED_SUMMARY
            : location.approximate
              ? APPROX_SUMMARY
              : `從貼上的行程匯入：${location.displayAddress || stop.address || stop.name}`,
          estimatedCostTwd: stop.category === 'food' ? 400 : 300,
          tags: ['文字匯入'],
          ...(stop.localName ? { localName: stop.localName } : {}),
          ...(stop.address ? { localAddress: stop.address } : {}),
          aiUnverified: true,
        })
        stops.push({
          placeId: id,
          ...(stop.stayMinutes ? { stay: stop.stayMinutes } : {}),
          ...(stop.startTime ? { startOverride: stop.startTime } : {}),
          ...(stop.note ? { note: stop.note } : {}),
        })
      }
      return {
        slug: 'text-import',
        sourceTitle: ctx.sourceTitle,
        dayNumber: di + 1,
        title: day.title,
        cityId: ctx.cityId,
        ...(ctx.customDestination ? { customDestination: ctx.customDestination } : {}),
        stops,
        places,
        passIds: [],
      }
    })
}
