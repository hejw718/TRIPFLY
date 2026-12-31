// 行程合理性即時健檢：有不合理處直接在時間軸上方醒目飆出警告（沒有問題時完全隱藏）
import type { Place, PlannerState } from '~/types/travel'
import { findFarStops, FAR_STOP_THRESHOLD_KM } from '~/utils/farStop'
import { isColocatedByDesign } from '~/utils/stopPlacement'
import {
  airportWaitSummary,
  estimateTravelMinutes,
  formatDurationZh,
  isAirportPlace,
  isHotelPlace,
  isStairsHeavyPlace,
  isTransitPlaceholderPlace,
} from '~/utils/routeMath'
import { minutesToHhmm } from '~/utils/scheduleDelay'
import { TIME_OF_DAY_RULES } from '~/utils/routeTextImport'
import { TIME_HINT_TAG } from '~/utils/ownTripImport'

export interface SanityAlert {
  id: string
  level: 'error' | 'warn'
  title: string
  detail: string
  stopIdx?: number
  removeStopIdx?: number
  /** 分項：一站一行（名稱＋狀況），畫面優先顯示這個，不再把好幾站擠成一段 */
  items?: Array<{ label: string; text: string; stopIdx?: number }>
  /** 建議怎麼做（一句），畫面放在最後一行 */
  tip?: string
  /** 一鍵處理（例如下雨換室內），畫面放在右側按鈕 */
  action?: { key: 'rain-swap'; label: string }
  /** 資料出處（天氣），小字放最後 */
  source?: string
}

export interface DaySanityInput {
  places: Place[]
  /** 延誤順延後的實際時間（與 places 同順序） */
  stops: Array<{ actualStartMin: number; actualEndMin: number }>
  day: Pick<PlannerState['days'][number], 'dayNumber' | 'segmentPasses' | 'segmentOverrides' | 'stopStartOverrides'> | undefined
  /**
   * 每站開始前的空檔（分鐘，與 places 同順序；時間軸 gapMinutesBefore）。
   * 指定開始時間的站若是負的＝前面照排會晚到，趕不上那個時間（例如 14:30 的巴士）。
   */
  gapsBefore?: number[]
  totalDays: number
  departureTime?: string
  seniors: number
  isReadonly: boolean
  /** 當日總停留（小時，字串，如 "8.5"） */
  stayHours: string
  getStopDisplayName: (place: Place, idx: number) => string
  /** 營業時間衝突或當日公休文案；沒有就回 null */
  getHoursConflict: (place: Place, idx: number) => string | null
  getSegment: (idx: number) => { distanceKm: number; minutes: number } | null
  isHotelNode: (place: Place) => boolean
  /** 這天的主要移動方式；只有大眾運輸要檢查末班車（沒給就不檢查） */
  transportMode?: 'transit' | 'car' | 'taxi'
}

/**
 * 營業時間衝突的短版（提醒清單一站一行用）：「19:00 關門，排到 20:13」。
 * 認不得的格式只去掉「注意：」開頭，照原文顯示。
 */
export function shortHoursConflict(text: string): string {
  const t = text.trim()
  let m = t.match(/錯過營業時段：此處\s*(\d{1,2}:\d{2})\s*剛結束，下一段\s*(\d{1,2}:\d{2})\s*才開（目前排\s*(\d{1,2}:\d{2})\s*抵達）/)
  if (m) return `${m[1]} 剛收，排 ${m[3]} 到`
  m = t.match(/尚未開門：此處\s*(\d{1,2}:\d{2})\s*才營業（目前排\s*(\d{1,2}:\d{2})\s*抵達）/)
  if (m) return `${m[1]} 才開門，排 ${m[2]} 到`
  m = t.match(/超過營業時間：此處\s*(\d{1,2}:\d{2})\s*打烊（目前排到\s*(\d{1,2}:\d{2})）/)
  if (m) return `${m[1]} 關門，排到 ${m[2]}`
  m = t.match(/當日為週(.)，此景點可能公休/)
  if (m) return `週${m[1]}可能公休`
  if (/已歇業/.test(t)) return '已歇業'
  return t.replace(/^注意：/, '')
}

/** 23:00 以後才搭大眾運輸回住宿就提醒末班車（各地末班時間不同、沒有逐線資料，所以只說「可能」） */
export const LAST_TRAIN_WARN_MIN = 23 * 60
/** 住宿在這個路程內算走得回去，不提醒 */
const WALKABLE_KM = 1.5

/**
 * 回住宿那段：從哪一站、幾點離開、要多久。
 * - 最後一站是住宿：用時間軸上那一段（尊重手動改的交通方式與分鐘）
 * - 否則（一般天骨架只有早上出發的住宿）：從最後一站估算回當天住宿的大眾運輸時間
 * 沒有住宿（當地路線）、最後一站是機場、這段改搭計程車／自駕／步行，就不算。
 */
export function returnToLodgingLeg(
  input: Pick<DaySanityInput, 'places' | 'stops' | 'day' | 'getSegment' | 'isHotelNode'>
): { fromIdx: number; departMin: number; minutes: number; km: number } | null {
  const { places, stops } = input
  const n = places.length
  if (n < 2 || stops.length !== n) return null
  const last = places[n - 1]
  if (isAirportPlace(last)) return null
  if (input.isHotelNode(last)) {
    const mode = input.day?.segmentOverrides?.[n - 2]?.mode
    if (mode && mode !== 'transit') return null
    const seg = input.getSegment(n - 2)
    if (!seg) return null
    return { fromIdx: n - 2, departMin: stops[n - 1].actualStartMin - seg.minutes, minutes: seg.minutes, km: seg.distanceKm }
  }
  const lodging = places.find((p) => input.isHotelNode(p))
  if (!lodging) return null
  const est = estimateTravelMinutes(last, lodging, 'transit')
  if (est.isCapped && est.distanceKm === 0) return null // 座標有問題，算不出來就不亂講
  return { fromIdx: n - 1, departMin: stops[n - 1].actualEndMin, minutes: est.minutes, km: est.distanceKm }
}

export function buildDaySanityAlerts(input: DaySanityInput): SanityAlert[] {
  const { places, stops, getStopDisplayName } = input
  const alerts: SanityAlert[] = []
  if (places.length === 0 || stops.length === 0) return alerts

  const dayNum = input.day?.dayNumber || 1
  const isLastDay = dayNum === input.totalDays
  const lastStop = stops[stops.length - 1]
  const lastPlace = places[places.length - 1]

  // 1. 趕不上回程班機或報到時間不足（與 airportWaitSummary 共用唯一判定與文案）
  if (isLastDay && input.departureTime) {
    const arriveAirportMin = isAirportPlace(lastPlace)
      ? lastStop.actualStartMin
      : lastStop.actualEndMin
    const summary = airportWaitSummary(arriveAirportMin, input.departureTime)
    if (summary) {
      if (summary.totalWaitMinutes <= 0) {
        alerts.push({
          id: 'flight-missed',
          level: 'error',
          title: '趕不上回程班機！',
          detail: summary.text,
          stopIdx: stops.length - 1,
        })
      } else if (summary.level === 'warn') {
        alerts.push({
          id: 'flight-tight',
          level: 'error',
          title: `機場報到緩衝不足（僅剩 ${formatDurationZh(summary.totalWaitMinutes)}）`,
          detail: summary.text,
          stopIdx: stops.length - 1,
        })
      } else if (summary.level === 'note') {
        // 還趕得上、只是比建議的 2.5 小時晚一點：中性提醒，不要跟趕不上混淆
        alerts.push({
          id: 'flight-buffer-note',
          level: 'warn',
          title: '到機場時間比建議晚一點',
          detail: summary.text,
          stopIdx: stops.length - 1,
        })
      }
    }
  }

  // 1b. 完整天過空：不是抵達／回程日，卻沒有景點或下午就結束。
  // 順路分數只看折返，空天也會給 100 分，要另外提醒，不能只看分數。
  {
    const isFullDay = dayNum > 1 && dayNum < input.totalDays
    const sightCount = places.filter(
      (p) => !isHotelPlace(p) && !isAirportPlace(p) && p.category !== '知名餐廳',
    ).length
    if (isFullDay && (sightCount === 0 || lastStop.actualEndMin < 15 * 60)) {
      alerts.push({
        id: 'day-too-empty',
        level: 'warn',
        title: '這天排得有點空',
        detail:
          sightCount === 0
            ? '完整的一天沒有排景點，下午晚上會空著，建議加 1–2 站或把別天的站挪過來。'
            : `這天 ${minutesToHhmm(lastStop.actualEndMin)} 就結束了，下午晚上會空著，建議再加一站或晚餐。`,
      })
    }
  }

  // 2a. 末班車：搭大眾運輸、23:00 後才離開最後一站回住宿，住宿又不在走路範圍
  const returnLeg = input.transportMode === 'transit' ? returnToLodgingLeg(input) : null
  const lastTrainRisk = Boolean(returnLeg && returnLeg.km > WALKABLE_KM && returnLeg.departMin >= LAST_TRAIN_WARN_MIN)

  // 2. 行程排到深夜（23:30 後）或跨午夜
  if (lastStop.actualEndMin >= 23 * 60 + 30) {
    const overMidnight = lastStop.actualEndMin >= 24 * 60
    const startsAtAirport = Boolean(places[0] && isAirportPlace(places[0]))
    const adjustHint = startsAtAirport ? '減少 1–2 站或縮短停留' : '減少 1–2 站或提早出發'
    const shortTip = startsAtAirport ? '減 1–2 站或縮短停留' : '減 1–2 站或提早出發'
    alerts.push({
      id: 'too-late',
      level: 'error',
      title: overMidnight ? '排到隔天凌晨' : '排到深夜',
      detail:
        `最後一站「${getStopDisplayName(lastPlace, places.length - 1)}」結束時間為 ${minutesToHhmm(lastStop.actualEndMin)}，建議${adjustHint}。` +
        // 已經在叫你減站了，末班車併在同一則講，不另外再跳一則
        (lastTrainRisk ? `回住宿搭車約 ${formatDurationZh(returnLeg!.minutes)}，這個時間部分路線可能已收班。` : ''),
      stopIdx: stops.length - 1,
      items: [
        { label: getStopDisplayName(lastPlace, places.length - 1), text: `${minutesToHhmm(lastStop.actualEndMin)} 才結束`, stopIdx: stops.length - 1 },
        ...(lastTrainRisk ? [{ label: '回住宿', text: `搭車約 ${formatDurationZh(returnLeg!.minutes)}，可能已收班` }] : []),
      ],
      tip: shortTip,
    })
  } else if (lastTrainRisk && returnLeg) {
    alerts.push({
      id: 'last-train',
      level: 'warn',
      title: '可能趕不上末班車',
      detail: `約 ${minutesToHhmm(returnLeg.departMin)} 離開「${getStopDisplayName(places[returnLeg.fromIdx], returnLeg.fromIdx)}」，搭大眾運輸回住宿約 ${formatDurationZh(returnLeg.minutes)}。部分路線這個時間可能已收班，出發前先查末班車；趕不上就改搭計程車，或把這站排早一點。`,
      stopIdx: returnLeg.fromIdx,
      items: [
        {
          label: getStopDisplayName(places[returnLeg.fromIdx], returnLeg.fromIdx),
          text: `${minutesToHhmm(returnLeg.departMin)} 離開，回住宿約 ${formatDurationZh(returnLeg.minutes)}`,
          stopIdx: returnLeg.fromIdx,
        },
      ],
      tip: '先查末班車或改搭計程車',
    })
  }

  // 2b. 有阿公阿嬤同行卻排了階梯／爬坡重的站（金刀比羅宮 785 階這類）
  if (input.seniors > 0) {
    const stairsIdx = places.findIndex((p) => isStairsHeavyPlace(p))
    if (stairsIdx >= 0) {
      alerts.push({
        id: 'stairs-seniors',
        level: 'warn',
        title: `階梯多，長輩量力：「${getStopDisplayName(places[stairsIdx], stairsIdx)}」`,
        detail: '這站階梯／爬坡較多，有阿公阿嬤同行建議改走平坦路線、只逛表參道，或換一站。',
        stopIdx: stairsIdx,
      })
    }
  }

  // 2c. 今天的孤立遠站：多半誤加同名地點／別的城市（判定見 utils/farStop.ts）
  const farStops = findFarStops(places, input.day).map((f) => ({
    ...f,
    name: getStopDisplayName(places[f.idx], f.idx),
  }))
  if (farStops.length > 0) {
    alerts.push({
      id: 'far-stop',
      level: 'warn',
      title:
        farStops.length === 1
          ? `「${farStops[0].name}」離今天其他站點很遠（約 ${Math.round(farStops[0].km)} 公里）`
          : `有 ${farStops.length} 站離今天其他站點很遠（超過 ${FAR_STOP_THRESHOLD_KM} 公里）`,
      detail: `${farStops
        .map((f) => `「${f.name}」約 ${Math.round(f.km)} 公里`)
        .join('、')}，可能選錯同名地點或城市；確認不是誤加再保留，不需要就移除此站。`,
      stopIdx: farStops[0].idx,
      removeStopIdx: farStops.length === 1 && !input.isReadonly ? farStops[0].idx : undefined,
    })
  }

  // 3. 營業時間衝突或當日公休（彙總直接點名）
  const hoursConflicts: Array<{ label: string; text: string; stopIdx: number }> = []
  places.forEach((p, idx) => {
    const conflict = input.getHoursConflict(p, idx)
    if (conflict) hoursConflicts.push({ label: getStopDisplayName(p, idx), text: shortHoursConflict(conflict), stopIdx: idx })
  })
  if (hoursConflicts.length > 0) {
    const tip = '調順序或縮短停留'
    alerts.push({
      id: 'open-hours',
      level: 'warn',
      title: `${hoursConflicts.length} 站營業時間對不上`,
      detail: `${hoursConflicts.map((c) => `「${c.label}」${c.text}`).join('；')}。請${tip}。`,
      stopIdx: hoursConflicts[0].stopIdx,
      items: hoursConflicts,
      tip,
    })
  }

  // 3b. 指定時間的站趕不上（巴士、火車發車、訂位）：前面的站照排會晚到超過 5 分鐘
  const startOverrides = input.day?.stopStartOverrides || {}
  for (const key of Object.keys(startOverrides).map(Number).sort((a, b) => a - b)) {
    const gap = input.gapsBefore?.[key]
    const fixed = startOverrides[key]
    if (key <= 0 || !places[key] || typeof gap !== 'number' || gap >= -5 || !fixed) continue
    const late = -gap
    const prevIdx = key - 1
    // 到達時間＝指定時間＋晚到的分鐘（時間軸顯示的開始時間可能已經順延過，不能再加一次）
    const [fh, fm] = fixed.split(':').map(Number)
    const arriveMin = fh * 60 + fm + late
    alerts.push({
      id: `fixed-start-missed-${key}`,
      level: 'error',
      title: `趕不上「${getStopDisplayName(places[key], key)}」的 ${fixed}`,
      detail: `照前面的排法 ${minutesToHhmm(arriveMin)} 才會到，晚了 ${formatDurationZh(late)}（前一站「${getStopDisplayName(places[prevIdx], prevIdx)}」排到 ${minutesToHhmm(stops[prevIdx]?.actualEndMin ?? 0)}）。把前面的站縮短、刪一站，或改搭晚一班。`,
      stopIdx: key,
    })
  }

  // 3c. 停留比這類地點的建議短很多（樂園建議 6 小時卻只排 1.5 小時）：只看建議 4 小時以上的大站
  places.forEach((p, idx) => {
    const suggested = p.stayMinutes || 0
    const s = stops[idx]
    if (!s || suggested < 240 || isAirportPlace(p) || input.isHotelNode(p)) return
    const planned = s.actualEndMin - s.actualStartMin
    if (planned >= suggested * 0.5) return
    alerts.push({
      id: `short-stay-${idx}`,
      level: 'warn',
      title: `「${getStopDisplayName(p, idx)}」只排 ${formatDurationZh(planned)}，建議停留 ${formatDurationZh(suggested)}`,
      detail: '這站通常要待比較久，排太短會玩不完或後面的行程被拖到。拉長停留，或把後面的站挪到別天。',
      stopIdx: idx,
    })
  })

  // 3d. 原文寫的時段（早上、晚上）跟排出來的時間差太多（貼上排好的行程才有）
  places.forEach((p, idx) => {
    const tag = (p.tags || []).find((t) => t.startsWith(TIME_HINT_TAG))
    const s = stops[idx]
    if (!tag || !s) return
    const label = tag.slice(TIME_HINT_TAG.length)
    const rule = Object.values(TIME_OF_DAY_RULES).find((r) => r.label === label)
    if (!rule) return
    const start = s.actualStartMin
    if (start >= rule.from && start <= rule.to) return
    alerts.push({
      id: `time-hint-${idx}`,
      level: 'warn',
      title: `「${getStopDisplayName(p, idx)}」你寫${label}，目前排到 ${minutesToHhmm(start)} 才開始`,
      detail: `${label}大約是 ${minutesToHhmm(rule.from)}–${minutesToHhmm(rule.to)}。把這站往前挪、縮短前面的站，或調整這天的出發時間。`,
      stopIdx: idx,
    })
  })

  // 4. 走得比待得久的站（原本是數站數，但站數本身不是問題：東京富士五湖那天
  //    8 站裡有 2 餐、總停留才 6.3 小時，重的是移動 6.7 小時。而且「建議拆成
  //    兩天」對換宿日是錯的建議，拆開不會少走任何一段路。改成點名不划算的站。）
  const poorValueStops: Array<{ idx: number; travel: number; stay: number }> = []
  // 從住宿出發的第一段不算：那是「怎麼到今天的區域」（東京→富士 2 小時 10 分），
  // 不是某一站的帳。算在第一站頭上就會變成叫人刪掉那站——刪了照樣要走那段路。
  const firstRealIdx = places.length > 0 && input.isHotelNode(places[0]) ? 2 : 1
  for (let i = firstRealIdx; i < places.length; i++) {
    const p = places[i]
    const st = stops[i]
    if (!p || !st) continue
    // 飯店、機場、產生器自己放在前一站座標上的卡不算：到飯店前走一段長路是正常的
    if (isAirportPlace(p) || input.isHotelNode(p) || isColocatedByDesign(p)) continue
    const seg = input.getSegment(i - 1)
    if (!seg || seg.minutes <= 0) continue
    const stay = st.actualEndMin - st.actualStartMin
    if (stay > 0 && seg.minutes > stay) poorValueStops.push({ idx: i, travel: seg.minutes, stay })
  }
  if (poorValueStops.length >= 3) {
    const worst = [...poorValueStops].sort((a, b) => b.travel - b.stay - (a.travel - a.stay)).slice(0, 2)
    const names = worst
      .map((w) => `「${getStopDisplayName(places[w.idx], w.idx)}」走 ${formatDurationZh(w.travel)}、待 ${formatDurationZh(w.stay)}`)
      .join('；')
    alerts.push({
      id: 'overpacked',
      level: 'warn',
      title: `有 ${poorValueStops.length} 站路上花的時間比待在那裡還多`,
      detail: `${names}。這類站點刪掉或換成順路的，省下的時間比縮短其他站多；真的想去就把停留拉長，別為了半小時特地跑一趟。`,
      stopIdx: worst[0]?.idx,
    })
  }
  if (Number(input.stayHours) >= 12) {
    alerts.push({
      id: 'overlong',
      level: 'warn',
      title: `本日總停留 ${input.stayHours} 小時`,
      detail: '一天待在景點超過 12 小時，實走時排隊與找路很容易一路延誤，建議把幾站挪到別天。',
    })
  }

  // 4b. 偵測舊資料裡把「交通移動」誤建成景點站點（例如「西面前往南浦」）
  const transitFakeIdx = places.findIndex((p) => isTransitPlaceholderPlace(p))
  if (transitFakeIdx >= 0) {
    const fakeName = getStopDisplayName(places[transitFakeIdx], transitFakeIdx)
    alerts.push({
      id: 'transit-as-stop',
      level: 'warn',
      title: `「${fakeName}」屬於交通移動，不需當成景點站點`,
      detail: '點右側「移除此站」即可刪掉，改用站間「調整」或在下一站指定開始時間。',
      stopIdx: transitFakeIdx,
      removeStopIdx: input.isReadonly ? undefined : transitFakeIdx,
    })
  }

  // 6. 有未定位的手動站點（座標與前一站重疊 0 km）
  //    產生器自己放在飯店座標上的卡不算：那是刻意的，叫使用者去貼 Google Maps
  //    連結等於罵他沒做好一件他從來沒做過的事。
  let unlocatedCount = 0
  let firstUnlocatedIdx: number | undefined
  for (let i = 0; i < places.length - 1; i++) {
    const seg = input.getSegment(i)
    if (isColocatedByDesign(places[i + 1])) continue
    if (seg && seg.distanceKm === 0 && seg.minutes === 0 && places[i].id !== places[i + 1].id) {
      unlocatedCount += 1
      if (firstUnlocatedIdx === undefined) firstUnlocatedIdx = i + 1
    }
  }
  if (unlocatedCount > 0) {
    alerts.push({
      id: 'unlocated',
      level: 'warn',
      title: `有 ${unlocatedCount} 段站點尚未取得真實座標`,
      detail: '手動自訂地點目前暫套前一站座標，導致移動時間顯示 0 分鐘；建議重新貼該地點的 Google Maps 分享連結以取得精準路線。',
      stopIdx: firstUnlocatedIdx,
    })
  }

  return alerts
}
