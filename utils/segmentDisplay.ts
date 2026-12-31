import type { Place, SegmentOverride } from '~/types/travel'
import { getPlaceById, PLACES } from '~/data/places'
import { getRecommendedPlaceById } from '~/data/recommendedPlaces'
import { CITY_HUB_NAMES, isPlaceholderHotelPlace } from '~/data/sampleHotels'
import {
  calculateDistanceKm,
  describeSegmentPlain,
  estimateTravelMinutes,
  formatDurationShortZh,
  sanitizeSegmentMinutes,
  type TravelEstimate
} from '~/utils/routeMath'
import { taxiFareText } from '~/utils/taxiFare'

export type SegmentDisplayMode = 'walk' | 'transit' | 'car' | 'taxi'

export interface SegmentLiveData {
  summaryLabel: string
  minutes: number
  distanceKm: number
}

export interface ResolveSegmentDisplayOptions {
  from: Place
  to: Place
  dayTransportMode: 'transit' | 'car' | 'taxi'
  override?: SegmentOverride
  live?: SegmentLiveData
  isToday?: boolean
  gapMinutes?: number
  placeHint?: string
  /** plainText 是否帶上時間與公里總計（手冊頁 true、編輯頁主線已另顯故 false） */
  plainIncludeTotals?: boolean
}

/**
 * 有站沒定位、算不出這段路程時，交通列統一寫這個（規劃器、出門手冊、公開攻略頁同一個說法）。
 * 不寫「尚未定位」：放在交通方式的位置，看起來像一種交通方式。
 */
export const UNLOCATED_SEGMENT_LABEL = '路程待確認'
/** 估算層對兩站座標重疊（沒定位）的段落寫「尚未定位（…）」，分鐘與公里都是 0 */
export function isUnlocatedSegmentLabel(label?: string): boolean {
  return /^尚未定位/.test(label || '')
}

/**
 * 匯出用的一段路程文字，例如「自駕 約 13分」。
 * 有站沒定位時分鐘是 0，只寫「路程待確認」，不寫「約 0分」。
 */
export function segmentDurationText(
  seg: Pick<ResolvedSegmentDisplay, 'modeShort' | 'unlocated' | 'isVerified' | 'minutes'>,
  formatMinutes: (minutes: number) => string = formatDurationShortZh
): string {
  if (seg.unlocated) return seg.modeShort
  return `${seg.modeShort} ${seg.isVerified ? '' : '約 '}${formatMinutes(seg.minutes)}`
}

export interface ResolvedSegmentDisplay extends TravelEstimate {
  effectiveMode: 'transit' | 'car' | 'taxi'
  modeShort: string
  /** 這段有站沒定位，算不出路程（modeShort 已換成 UNLOCATED_SEGMENT_LABEL） */
  unlocated: boolean
  displayMode: SegmentDisplayMode
  overrideMode?: SegmentOverride['mode']
  liveMinutes?: number
  liveDiffMinutes?: number
  showLiveDiff: boolean
  liveDetail?: string
  fareText?: string
  isCapped: boolean
  gapMinutes: number
  plainText: string
  /** 估算大眾運輸段的上下車站（如「澀谷站上車 → 原宿站下車」）；即時路線已寫明或無資料時空字串 */
  stationText: string
  /** 路線補充說明：估算段標籤結尾括號裡的字（如「姬路站到姬路城步行約 20 分」），主線放不下另起一行 */
  routeNote?: string
  bufferLabel?: string
  hasOverride: boolean
}

/**
 * 查證過的上下車站：優先用站點自己的 nearestStation。
 * 舊行程經編碼／複製後可能遺失欄位，佔位住宿用名稱裡的樞紐站、
 * 內建站（含機場）用資料庫那筆補回；實際飯店沒有查證資料就不猜。
 */
function verifiedStationFor(place: Place): string {
  const own = (place.nearestStation || '').trim()
  // 佔位住宿的車站必須跟名稱裡的樞紐一致：自訂城市（福岡）cityId 可能是
  // 預設值，舊資料帶著別城市樞紐（西面站）時不能照顯示，跨城市污染。
  if (isPlaceholderHotelPlace(place)) {
    const namedHub = place.name.match(/暫以(.+站)出發/)?.[1]?.trim()
    if (namedHub) return namedHub
    // 範本住宿區帶查證車站（榮一帶＋榮站名城線）：車站名跟住宿區對得上才用，
    // 對不上（舊資料別城市樞紐）照舊不用，防跨城市污染
    if (own) {
      const stationBase = own.replace(/[（(].*$/, '').replace(/站$/, '').trim()
      if (stationBase && place.name.includes(stationBase)) return own
    }
    // 名稱是「暫以 XX 市中心出發」：不是樞紐站出發，不用 cityId 猜樞紐
    if (/市中心出發/.test(place.name)) return ''
    const hub = CITY_HUB_NAMES[place.cityId]
    if (hub?.endsWith('站')) return hub
    return ''
  }
  if (own) return own

  const builtin = getPlaceById(place.id) ?? getRecommendedPlaceById(place.id)
  if (builtin?.nearestStation) return builtin.nearestStation

  // 被拆成單站複本的內建站 id 會變；名稱與座標都對得上才認回資料庫那筆，
  // 避免同名不同地點或使用者改過座標時寫錯站。
  const cloneSource = PLACES.find(
    (candidate) =>
      candidate.nearestStation &&
      candidate.name === place.name &&
      calculateDistanceKm(place.lat, place.lng, candidate.lat, candidate.lng) <= 0.05
  )
  return cloneSource?.nearestStation || ''
}

/**
 * 統一解析單段站間交通的顯示資料（編輯頁與手冊頁共用同一套邏輯）。
 * 時間軸採用穩定基準分鐘（或使用者手動覆寫），即時路況分鐘另外回傳。
 */
export function resolveSegmentDisplay(opts: ResolveSegmentDisplayOptions): ResolvedSegmentDisplay {
  const {
    from,
    to,
    dayTransportMode,
    override: segOv,
    live,
    isToday = false,
    gapMinutes = 0,
    placeHint = '',
    plainIncludeTotals = false
  } = opts

  const effectiveMode: 'transit' | 'car' | 'taxi' =
    segOv?.mode === 'car' || segOv?.mode === 'taxi'
      ? segOv.mode
      : segOv?.mode === 'transit'
        ? 'transit'
        : dayTransportMode

  const base = estimateTravelMinutes(from, to, effectiveMode)

  let modeLabel = live ? live.summaryLabel : base.modeLabel
  let minutes = base.minutes
  const distanceKm = live && live.distanceKm > 0 ? live.distanceKm : base.distanceKm

  if (segOv?.mode === 'walk') {
    modeLabel = '步行'
    // distanceKm 已是路程（直線 × 1.35；即時路況回傳時是實測路程），不再另乘迂迴係數
    minutes = Math.max(3, Math.round((Math.max(0.2, distanceKm) / 4.2) * 60))
  } else if ((segOv?.mode === 'car' || segOv?.mode === 'taxi') && !live) {
    modeLabel = segOv.mode === 'taxi' ? '計程車' : '自駕'
  } else if (segOv?.mode === 'transit' && !live) {
    modeLabel = base.isVerified ? base.modeLabel : '大眾運輸'
  }

  if (typeof segOv?.minutes === 'number' && segOv.minutes >= 0) {
    const sane = sanitizeSegmentMinutes(segOv.minutes, distanceKm, segOv.mode || effectiveMode)
    minutes = sane.minutes
    if (sane.corrected) modeLabel = `${modeLabel}（距離異常，時間待確認）`
  }

  // 主標籤還是泛稱、但兩端查證車站括號裡是同一條線：把線名升成主標籤
  // （上野站（JR 山手線）→ 澀谷站（JR 山手線）就講「JR 山手線直達」），
  // 不要讓讀者只看到「大眾運輸」還要自己猜搭什麼。兩端都是巴士站牌講巴士。
  if (!live && modeLabel.trim() === '大眾運輸') {
    const fromSt = verifiedStationFor(from)
    const toSt = verifiedStationFor(to)
    const lineOf = (s: string) => s.match(/[（(]([^）)]+)[）)]/)?.[1]?.trim() || ''
    const fromLine = lineOf(fromSt)
    if (fromLine && fromLine === lineOf(toSt) && !/巴士|公車|轉|→/.test(fromLine)) {
      modeLabel = `${fromLine}直達`
    } else if (/巴士|公車/.test(fromSt) && /巴士|公車/.test(toSt)) {
      modeLabel = '巴士'
    }
  }

  const liveMinutes = live?.minutes
  const liveDiffMinutes = typeof liveMinutes === 'number' ? liveMinutes - minutes : undefined
  // 今天的路況對未來日期沒有意義：不是行程當天就不跳差異提示、不提供套用，只保留車資參考
  const showLiveDiff =
    isToday &&
    typeof liveDiffMinutes === 'number' &&
    liveDiffMinutes !== 0 &&
    typeof segOv?.minutes !== 'number' &&
    Math.abs(liveDiffMinutes) >= 5

  // 主線只放短方式名；即時路況括號裡的車資等細節拆到 liveDetail
  const parenMatch = modeLabel.match(/（([^）]*)）/)
  const unlocated = isUnlocatedSegmentLabel(modeLabel)
  const modeShort = unlocated
    ? UNLOCATED_SEGMENT_LABEL
    : parenMatch ? modeLabel.slice(0, parenMatch.index).trim() : modeLabel
  const rawLiveDetail = live && parenMatch ? parenMatch[1] : undefined
  // 非即時段：結尾括號是路線補充（下車步行、替代班次、估算說明），主線截掉了就另行顯示
  const routeNote =
    !live && parenMatch && parenMatch.index! + parenMatch[0].length === modeLabel.trimEnd().length
      ? parenMatch[1]
      : undefined
  const liveDetail =
    rawLiveDetail && !isToday
      ? rawLiveDetail === '即時路況'
        ? undefined
        : rawLiveDetail.replace('即時路況・', '車資參考：')
      : rawLiveDetail

  // 目前實際顯示的方式：覆寫優先，其次看顯示標籤，最後跟隨全天模式
  const displayMode: SegmentDisplayMode =
    segOv?.mode ||
    (modeShort.startsWith('步行')
      ? 'walk'
      : modeShort.includes('計程車')
        ? 'taxi'
        : modeShort.includes('自駕')
          ? 'car'
          : effectiveMode)

  // 以實際顯示方式為準：步行／自駕不顯示金額，只有計程車與大眾運輸才有車費估算
  const fareMatch = liveDetail?.match(/₩\s?[\d,]+/)
  const fareText =
    displayMode === 'walk' || displayMode === 'car'
      ? undefined
      : fareMatch
        ? `約 ${fareMatch[0].replace(/\s/g, '')}`
        : displayMode === 'taxi'
          ? taxiFareText(distanceKm, placeHint)
          : undefined

  const isVerified = Boolean(live) || typeof segOv?.minutes === 'number' || base.isVerified

  // 估算大眾運輸段補上下車站：兩端景點有查證過的最近車站才寫，
  // 即時路線已寫明上下車就不重複；步行／計程車／自駕不寫車站；同站不寫（步行就到）。
  // 上下車站以查證過的 nearestStation 為準，方向照 from → to：
  // 段標籤已寫明線路時，車站只寫站名不帶括號線路（最近車站的線路可能
  // 是另一條，兩套線路名並列會打架）；標籤已寫「至／直達 X」時
  // 下車站以標籤為準（例如明治神宮最近站是原宿站，這條線在明治神宮前站下），
  // 但不要因此把下車端整段拿掉，兩端有資料就雙端顯示。
  const stationNameOnly = (s: string) => s.replace(/（[^）]*）\s*$/, '').trim()
  const labelNamesLine = /線|Skyliner|特急|電鐵|巴士|纜車|輕軌|單軌|渡輪/.test(modeLabel)
  const labelDestRaw = modeLabel.match(/(?:至|直達)([^\s／/→，、]+)/)?.[1]
  const labelDest =
    labelDestRaw && !/^(列車|特急|快速|巴士|公車|機場巴士)/.test(labelDestRaw) ? labelDestRaw : ''
  const alignStation = (raw: string) => {
    let name = labelNamesLine ? stationNameOnly(raw) : raw
    // Skyliner 終點是京成上野站，不是 JR 上野站（京成電鐵官方路線）
    if (/Skyliner/i.test(modeLabel) && stationNameOnly(name) === '上野站') name = '京成上野站'
    return name
  }
  const fromStation = alignStation(verifiedStationFor(from))
  const toStationRaw = verifiedStationFor(to)
  const labelDestStation =
    labelDest &&
    toStationRaw &&
    !/巴士|公車/.test(modeLabel) &&
    !labelDest.includes(stationNameOnly(toStationRaw).replace(/站$/, ''))
      ? labelDest.endsWith('站')
        ? labelDest
        : `${labelDest}站`
      : ''
  const toStation = labelDestStation || alignStation(toStationRaw)
  const stationText =
    displayMode === 'transit' && !(live && /下車/.test(modeLabel)) && fromStation !== toStation
      ? fromStation && toStation
        ? `${fromStation}上車 → ${toStation}下車`
        : fromStation
          ? `${fromStation}上車`
          : toStation
            ? `${toStation}下車`
            : ''
      : ''

  const plainBase =
    live && /下車/.test(modeLabel)
      ? ''
      : describeSegmentPlain({
          fromName: from.name,
          toName: to.name,
          modeLabel: plainIncludeTotals ? modeLabel : modeShort,
          minutes: plainIncludeTotals ? minutes : undefined,
          distanceKm: plainIncludeTotals ? distanceKm : undefined,
          isVerified: plainIncludeTotals ? isVerified : undefined,
          includeTotals: plainIncludeTotals
        })
  const plainText = stationText && plainBase ? `${plainBase}（${stationText}）` : plainBase

  return {
    ...base,
    effectiveMode,
    distanceKm,
    minutes,
    liveMinutes,
    liveDiffMinutes,
    showLiveDiff,
    modeLabel,
    modeShort,
    unlocated,
    routeNote,
    displayMode,
    overrideMode: segOv?.mode,
    liveDetail,
    fareText,
    isVerified,
    isCapped: false,
    gapMinutes,
    plainText,
    stationText,
    bufferLabel: segOv?.bufferLabel,
    hasOverride: Boolean(segOv && Object.keys(segOv).length > 0)
  }
}
