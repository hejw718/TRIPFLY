import { describe, expect, it } from 'vitest'
import { applyOwnTripToPlan, buildOwnTripFromText, defaultStartDateNote, resolveImportedStartDate, rideMinutes, type OwnTripSelection } from '~/utils/ownTripImport'
import { sanitizeRouteTextExtract, type RouteTextExtract, type StopLocation } from '~/utils/routeTextImport'
import { buildDaySanityAlerts } from '~/utils/daySanityAlerts'
import { computeDayTimeline } from '~/utils/routeMath'
import { makeState } from './fixtures'
import { customDestinationAirportPlace } from '~/utils/autoGenerateTrip'
import type { Place, PlannerState } from '~/types/travel'

// 名古屋 6 天（Threads 海巡案例的結構）：AI 整理後的假回應，不打真的 AI
const aiRaw = {
  title: '名古屋高山 6 日',
  destination: '名古屋',
  flight: {
    arrivalTime: '12:25',
    departureTime: '21:00',
    outboundFlightNo: null,
    returnFlightNo: null,
    arrivalAirport: { name: '中部國際機場', localName: '中部国際空港', lat: 34.8584, lng: 136.8124 },
  },
  days: [
    {
      title: '名古屋 → 高山',
      stops: [
        { kind: 'transit', name: '名鐵巴士中心', startTime: '14:30', endTime: '17:10', lineName: '濃飛巴士 名古屋 → 高山', transitMode: 'bus', to: { name: '高山濃飛巴士中心', lat: 36.1408, lng: 137.2513 }, lat: 35.1696, lng: 136.8845, category: 'sight', optional: false },
      ],
      tips: [],
      hotel: { name: '高山的住宿', lat: 36.1461, lng: 137.2522 },
    },
    {
      title: '新穗高、高山老街',
      stops: [
        { kind: 'place', name: '新穗高纜車', lat: 36.2873, lng: 137.5747, category: 'nature', optional: false },
        { kind: 'place', name: '高山老街', lat: 36.1405, lng: 137.2595, category: 'culture', optional: false },
      ],
      tips: [],
      hotel: { name: '高山的住宿', lat: 36.1461, lng: 137.2522 },
    },
    {
      title: '白川鄉 → 名古屋',
      stops: [
        { kind: 'transit', name: '高山濃飛巴士中心', startTime: '07:20', endTime: '08:10', lineName: '白川鄉巴士', transitMode: 'bus', to: { name: '白川鄉巴士站' }, category: 'sight', optional: false },
        { kind: 'place', name: '合掌村', lat: 36.2577, lng: 136.9063, category: 'culture', optional: false },
        { kind: 'transit', name: '白川鄉巴士站', startTime: '16:30', endTime: '19:16', lineName: '岐阜巴士 白川鄉 → 名古屋', transitMode: 'bus', to: { name: '名鐵巴士中心' }, category: 'sight', optional: false },
      ],
      tips: [],
      hotel: { name: '相鐵 FRESA INN 名古屋站', lat: 35.1688, lng: 136.8838 },
    },
    { title: '名古屋市區', stops: [{ kind: 'place', name: '名古屋城', lat: 35.1856, lng: 136.8991, category: 'culture', optional: false }], tips: [], hotel: { name: '相鐵 FRESA INN 名古屋站' } },
    { title: '吉卜力公園', stops: [{ kind: 'place', name: '吉卜力公園', lat: 35.1726, lng: 137.0884, category: 'sight', optional: false }], tips: [], hotel: { name: '相鐵 FRESA INN 名古屋站' } },
    { title: '名古屋市區＋回程', stops: [{ kind: 'place', name: '大須商店街', lat: 35.1593, lng: 136.9035, category: 'shopping', optional: false }], tips: [], hotel: null },
  ],
}

const loc = (lat: number, lng: number): StopLocation => ({ lat, lng, displayAddress: 'x' })

/** 模擬前端定位：有 approx 就當找到（精準） */
function selectionFrom(ex: RouteTextExtract): OwnTripSelection {
  return {
    title: ex.title,
    days: ex.days.map((d) => ({
      title: d.title,
      stops: d.stops.map((stop) => ({
        stop,
        location: stop.approx ? loc(stop.approx.lat, stop.approx.lng) : null,
        toLocation: stop.to?.approx ? loc(stop.to.approx.lat, stop.to.approx.lng) : null,
      })),
      ...(d.hotel ? { hotel: { spot: d.hotel, location: d.hotel.approx ? loc(d.hotel.approx.lat, d.hotel.approx.lng) : null } } : {}),
    })),
    ...(ex.flight ? { flight: { flight: ex.flight, arrivalAirport: ex.flight.arrivalAirport?.approx ? loc(ex.flight.arrivalAirport.approx.lat, ex.flight.arrivalAirport.approx.lng) : null } } : {}),
  }
}

// 規劃器傳進來的：名古屋目的地資料查證過的中部機場（含名鐵到市區的時間）
const ctx = { cityId: 'busan' as const, cityLabel: '名古屋', country: '日本', fallback: { lat: 35.17, lng: 136.88 }, knownAirport: customDestinationAirportPlace('名古屋', 'busan'), now: 1_000_000 }

function build() {
  const ex = sanitizeRouteTextExtract(aiRaw, 'own')!
  return { ex, result: buildOwnTripFromText(selectionFrom(ex), ctx) }
}

describe('貼上自己排好的行程：AI 回傳驗證', () => {
  it('own 模式保留住宿、航班、交通段；6 天分天正確', () => {
    const ex = sanitizeRouteTextExtract(aiRaw, 'own')!
    expect(ex.days).toHaveLength(6)
    expect(ex.flight?.arrivalTime).toBe('12:25')
    expect(ex.days[0].hotel?.name).toBe('高山的住宿')
    const transit = ex.days.flatMap((d) => d.stops).filter((s) => s.kind === 'transit')
    expect(transit.map((t) => t.startTime)).toEqual(['14:30', '07:20', '16:30'])
    expect(transit[0].to?.name).toBe('高山濃飛巴士中心')
  })

  it('攻略模式（預設）照舊：住宿、航班、交通段都不收', () => {
    const ex = sanitizeRouteTextExtract(aiRaw)!
    expect(ex.flight).toBeUndefined()
    expect(ex.days.every((d) => !d.hotel)).toBe(true)
    expect(ex.days.flatMap((d) => d.stops).some((s) => s.kind === 'transit')).toBe(false)
    // 第 1 天只有巴士，攻略模式整天沒站就不收
    expect(ex.days).toHaveLength(5)
  })

  it('沒有發車時間的交通段不收（沒辦法檢查接不接得上）', () => {
    const ex = sanitizeRouteTextExtract({ days: [{ stops: [{ kind: 'transit', name: '名古屋站', category: 'sight' }, { name: '名古屋城', category: 'culture' }] }] }, 'own')!
    expect(ex.days[0].stops.map((s) => s.name)).toEqual(['名古屋城'])
  })
})

describe('貼上自己排好的行程：建成整份行程', () => {
  it('兩間住宿進住宿欄位，連住合併、天數對得上', () => {
    const { result } = build()
    expect(result.hotels.map((h) => [h.place.name, h.checkInDay, h.checkOutDay])).toEqual([
      ['高山的住宿', 1, 3],
      ['相鐵 FRESA INN 名古屋站', 3, 6],
    ])
  })

  it('12:25 落地進航班，第一天從機場開始、固定 12:25', () => {
    const { result } = build()
    expect(result.flight?.arrivalTime).toBe('12:25')
    const d1 = result.days[0]
    const first = result.places.find((p) => p.id === d1.placeIds[0])!
    expect(first.name).toContain('中部')
    expect(first.cityTransferMinutes).toBeGreaterThan(0)
    expect(d1.stopStartOverrides?.[0]).toBe('12:25')
  })

  it('三段巴士變成上車＋下車兩站，時間固定、車程照原文', () => {
    const { result } = build()
    const d1 = result.days[0]
    const names = d1.placeIds.map((id) => result.places.find((p) => p.id === id)!.name)
    expect(names.slice(1)).toEqual(['名鐵巴士中心（搭濃飛巴士 名古屋 → 高山）', '高山濃飛巴士中心（下車）', '高山的住宿'])
    expect(d1.stopStartOverrides).toMatchObject({ 1: '14:30', 2: '17:10' })
    expect(d1.segmentOverrides?.[1]).toEqual({ minutes: 160, mode: 'transit' })
    const d3 = result.days[2]
    expect(Object.values(d3.stopStartOverrides || {})).toEqual(['07:20', '08:10', '16:30', '19:16'])
    // 一早 07:20 的巴士：從住宿出發時間往前推，不用預設 09:30
    expect(d3.startTime).toBe('06:05')
  })

  it('每天頭尾接住宿；最後一天排到回程機場', () => {
    const { result } = build()
    const nameOf = (id: string) => result.places.find((p) => p.id === id)!.name
    expect(nameOf(result.days[1].placeIds[0])).toBe('高山的住宿')
    expect(nameOf(result.days[2].placeIds.at(-1)!)).toBe('相鐵 FRESA INN 名古屋站')
    const last = result.days[5].placeIds.map(nameOf)
    expect(last[0]).toBe('相鐵 FRESA INN 名古屋站')
    expect(last.at(-1)).toContain('中部')
  })

  it('定位狀態誠實標示：沒定位到的站摘要寫尚未定位', () => {
    const { result } = build()
    const alight = result.places.find((p) => p.name === '白川鄉巴士站（下車）')!
    expect(alight.summary).toContain('尚未定位')
  })

  it('站名不能被當成「交通誤建成景點」（不含 前往／移動至）', () => {
    const raw = structuredClone(aiRaw)
    ;(raw.days[0].stops[0] as Record<string, unknown>).lineName = '巴士前往高山'
    const ex = sanitizeRouteTextExtract(raw, 'own')!
    const { places } = buildOwnTripFromText(selectionFrom(ex), ctx)
    expect(places.some((p) => /前往/.test(p.name))).toBe(false)
  })

  it('跨午夜的車程', () => {
    expect(rideMinutes('23:30', '01:10')).toBe(100)
    expect(rideMinutes('14:30', '17:10')).toBe(160)
  })

  it('重複匯入同一段：整份取代，不會變兩份', () => {
    const plan = makeState({ days: [{ dayNumber: 1, title: '', placeIds: [] }] })
    applyOwnTripToPlan(plan, build().result)
    const once = { days: plan.days.length, places: plan.customPlaces!.length, hotels: plan.hotels!.length }
    applyOwnTripToPlan(plan, buildOwnTripFromText(selectionFrom(sanitizeRouteTextExtract(aiRaw, 'own')!), { ...ctx, now: 2_000_000 }))
    expect({ days: plan.days.length, places: plan.customPlaces!.length, hotels: plan.hotels!.length }).toEqual(once)
    expect(once.days).toBe(6)
  })

  it('原文沒寫航班就不動原本的航班', () => {
    const plan = makeState({ flight: { arrivalTime: '10:00', departureTime: '18:00' } })
    const raw = { ...aiRaw, flight: null }
    applyOwnTripToPlan(plan, buildOwnTripFromText(selectionFrom(sanitizeRouteTextExtract(raw, 'own')!), ctx))
    expect(plan.flight?.arrivalTime).toBe('10:00')
  })
})

describe('趕不上指定時間（巴士、訂位）', () => {
  function alertsFor(plan: PlannerState, dayIdx: number) {
    const byId = new Map((plan.customPlaces || []).map((p) => [p.id, p] as [string, Place]))
    const day = plan.days[dayIdx]
    const places = day.placeIds.map((id) => byId.get(id)!)
    const tl = computeDayTimeline(places, day.dayNumber, 'transit', plan.flight, day.stayOverrides, day.startTime, day.stopStartOverrides, day.segmentOverrides)
    const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
    const stops = tl.map((t) => ({ actualStartMin: toMin(t.arrivalTime), actualEndMin: toMin(t.departTime) }))
    return buildDaySanityAlerts({
      places,
      stops,
      day,
      totalDays: plan.days.length,
      seniors: 0,
      isReadonly: false,
      stayHours: '0',
      getStopDisplayName: (p) => p.name,
      getHoursConflict: () => null,
      getSegment: () => ({ distanceKm: 1, minutes: 10 }),
      isHotelNode: (p) => p.category === '住宿區域',
      gapsBefore: tl.map((t) => t.gapMinutesBefore || 0),
    })
  }

  it('照原文排：D1 落地後接得上 14:30 的巴士', () => {
    const plan = makeState({})
    applyOwnTripToPlan(plan, build().result)
    expect(alertsFor(plan, 0).filter((a) => a.id.startsWith('fixed-start-missed'))).toEqual([])
  })

  it('前面的站拖太久：提醒趕不上那班巴士，點名時間', () => {
    const plan = makeState({})
    applyOwnTripToPlan(plan, build().result)
    // 合掌村停 9 小時 → 16:30 的巴士趕不上
    const d3 = plan.days[2]
    const village = d3.placeIds.findIndex((id) => plan.customPlaces!.find((p) => p.id === id)?.name === '合掌村')
    d3.stayOverrides = { ...(d3.stayOverrides || {}), [village]: 540 }
    const missed = alertsFor(plan, 2).filter((a) => a.id.startsWith('fixed-start-missed'))
    expect(missed).toHaveLength(1)
    expect(missed[0].title).toContain('16:30')
    expect(missed[0].level).toBe('error')
    // 巴士時間沒被重算：還是 16:30
    expect(d3.stopStartOverrides?.[village + 1]).toBe('16:30')
  })
})

describe('QA 回報：檢查要抓到的問題', () => {
  function qaRaw() {
    const raw = structuredClone(aiRaw) as Record<string, any>
    // 吉卜力：原文寫只待 1.5 小時，這類樂園一般建議 6 小時
    raw.days[4].stops[0] = { ...raw.days[4].stops[0], stayMinutes: 90, suggestedStayMinutes: 360 }
    // 新穗高：原文寫「早上」
    raw.days[1].stops[0] = { ...raw.days[1].stops[0], timeOfDay: 'morning' }
    return raw
  }
  function alerts(plan: PlannerState, dayIdx: number) {
    const byId = new Map((plan.customPlaces || []).map((p) => [p.id, p] as [string, Place]))
    const day = plan.days[dayIdx]
    const places = day.placeIds.map((id) => byId.get(id)!)
    const tl = computeDayTimeline(places, day.dayNumber, 'transit', plan.flight, day.stayOverrides, day.startTime, day.stopStartOverrides, day.segmentOverrides)
    const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
    return buildDaySanityAlerts({
      places,
      stops: tl.map((t) => ({ actualStartMin: toMin(t.arrivalTime), actualEndMin: toMin(t.departTime) })),
      day,
      totalDays: plan.days.length,
      seniors: 0,
      isReadonly: false,
      stayHours: '0',
      getStopDisplayName: (p) => p.name,
      getHoursConflict: () => null,
      getSegment: () => ({ distanceKm: 1, minutes: 10 }),
      isHotelNode: (p) => p.category === '住宿區域',
      gapsBefore: tl.map((t) => t.gapMinutesBefore || 0),
    })
  }
  function planFrom(raw: unknown) {
    const plan = makeState({})
    applyOwnTripToPlan(plan, buildOwnTripFromText(selectionFrom(sanitizeRouteTextExtract(raw, 'own')!), ctx))
    return plan
  }

  it('AI 給的建議停留與原文時段會留下來（攻略模式不收）', () => {
    const own = sanitizeRouteTextExtract(qaRaw(), 'own')!
    expect(own.days[4].stops[0].suggestedStayMinutes).toBe(360)
    expect(own.days[1].stops[0].timeOfDay).toBe('morning')
    const guide = sanitizeRouteTextExtract({ ...qaRaw(), days: [{ stops: [{ name: '新穗高纜車', category: 'nature', timeOfDay: 'nope', suggestedStayMinutes: 120 }] }] }, 'own')!
    expect(guide.days[0].stops[0].timeOfDay).toBeUndefined()
  })

  it('原文寫的出發日期才收，格式不對就丟掉', () => {
    expect(sanitizeRouteTextExtract({ ...aiRaw, startDate: '2027-03-14' }, 'own')!.startDate).toBe('2027-03-14')
    expect(sanitizeRouteTextExtract({ ...aiRaw, startDate: '3/14' }, 'own')!.startDate).toBeUndefined()
    expect(sanitizeRouteTextExtract(aiRaw, 'own')!.startDate).toBeUndefined()
  })

  it('樂園只排 1.5 小時：點名提醒建議停留 6 小時', () => {
    const plan = planFrom(qaRaw())
    const short = alerts(plan, 4).filter((a) => a.id.startsWith('short-stay'))
    expect(short).toHaveLength(1)
    expect(short[0].title).toContain('吉卜力公園')
    expect(short[0].title).toContain('6小時')
  })

  it('原文沒寫停留：直接用建議停留，不用提醒', () => {
    const raw = qaRaw()
    delete raw.days[4].stops[0].stayMinutes
    const plan = planFrom(raw)
    expect(alerts(plan, 4).filter((a) => a.id.startsWith('short-stay'))).toEqual([])
  })

  it('原文寫「早上」卻排到中午才開始：提醒時段對不上（QA 案例：預設排到 11:4x）', () => {
    const plan = planFrom(qaRaw())
    const hint = alerts(plan, 1).filter((a) => a.id.startsWith('time-hint'))
    expect(hint).toHaveLength(1)
    expect(hint[0].title).toContain('新穗高纜車')
    expect(hint[0].title).toMatch(/早上，目前排到 11:\d\d/)
  })

  it('把這天提早出發、早上就到：不提醒', () => {
    const plan = planFrom(qaRaw())
    plan.days[1].startTime = '07:00'
    expect(alerts(plan, 1).filter((a) => a.id.startsWith('time-hint'))).toEqual([])
  })

  it('趕不上的說明：到達時間＝指定時間＋晚了幾分鐘，跟時間軸一致', () => {
    const plan = planFrom(aiRaw)
    const d3 = plan.days[2]
    const village = d3.placeIds.findIndex((id) => plan.customPlaces!.find((p) => p.id === id)?.name === '合掌村')
    d3.stayOverrides = { ...(d3.stayOverrides || {}), [village]: 540 }
    const missed = alerts(plan, 2).find((a) => a.id.startsWith('fixed-start-missed'))!
    const m = missed.detail!.match(/(\d{2}):(\d{2}) 才會到，晚了 (?:(\d+) 小時)? ?(?:(\d+) 分鐘)?/)!
    expect(m).toBeTruthy()
    const arrive = Number(m[1]) * 60 + Number(m[2])
    const late = Number(m[3] || 0) * 60 + Number(m[4] || 0)
    expect(arrive - late).toBe(16 * 60 + 30)
  })
})


describe('匯入出發日期來源：原文有寫才不是預設', () => {
  it('原文有寫日期：用原文的，不標預設', () => {
    expect(resolveImportedStartDate('2027-01-15', '2027-01-05')).toEqual({
      startDate: '2027-01-15',
      startDateIsDefault: false,
    })
  })

  it('原文沒寫：沿用目前日期，但標成預設要提醒改', () => {
    expect(resolveImportedStartDate(undefined, '2027-01-05')).toEqual({
      startDate: '2027-01-05',
      startDateIsDefault: true,
    })
  })
})

describe('檢查結果的預設日期提醒：依目前狀態即時算', () => {
  it('還是預設日期：提醒寫目前的預設日期', () => {
    expect(defaultStartDateNote({ startDate: '2027-01-05', startDateIsDefault: true }))
      .toContain('2027-01-05')
  })

  it('使用者改掉日期（startDateIsDefault 清掉）：提醒消失，不留舊日期', () => {
    expect(defaultStartDateNote({ startDate: '2027-02-14', startDateIsDefault: false })).toBeNull()
    expect(defaultStartDateNote({ startDate: '2027-02-14', startDateIsDefault: undefined })).toBeNull()
  })
})
