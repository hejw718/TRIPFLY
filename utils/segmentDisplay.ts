import type { Place, SegmentOverride } from '~/types/travel'
import {
  describeSegmentPlain,
  estimateTravelMinutes,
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

export interface ResolvedSegmentDisplay extends TravelEstimate {
  effectiveMode: 'transit' | 'car' | 'taxi'
  modeShort: string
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
  bufferLabel?: string
  hasOverride: boolean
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
  const modeShort = parenMatch ? modeLabel.slice(0, parenMatch.index).trim() : modeLabel
  const rawLiveDetail = live && parenMatch ? parenMatch[1] : undefined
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
  // 是另一條，兩套線路名並列會打架）；標籤已寫「至／直達 X 站」時
  // 下車站以標籤為準，不再疊一個不同的最近車站。
  const stationNameOnly = (s: string) => s.replace(/（[^）]*）\s*$/, '').trim()
  const labelNamesLine = /線|Skyliner|特急|電鐵|巴士|纜車|輕軌|單軌|渡輪/.test(modeLabel)
  const labelDest = modeLabel.match(/(?:至|直達)([^\s／/→，、]+)/)?.[1]
  const alignStation = (raw: string) => {
    let name = labelNamesLine ? stationNameOnly(raw) : raw
    // Skyliner 終點是京成上野站，不是 JR 上野站（京成電鐵官方路線）
    if (/Skyliner/i.test(modeLabel) && stationNameOnly(name) === '上野站') name = '京成上野站'
    return name
  }
  const fromStation = alignStation((from.nearestStation || '').trim())
  const toStationRaw = (to.nearestStation || '').trim()
  const toStation =
    labelDest && !labelDest.includes(stationNameOnly(toStationRaw).replace(/站$/, ''))
      ? ''
      : alignStation(toStationRaw)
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
