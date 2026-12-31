import { describe, expect, it } from 'vitest'
import { insertRouteDay } from '~/utils/routeDayInsert'
import {
  APPROX_SUMMARY,
  ROUTE_TEXT_LIMITS,
  UNLOCATED_SUMMARY,
  agreesWithApprox,
  buildRouteDaysFromText,
  defaultRouteTextTargets,
  importDistanceKm,
  keepPlausibleLocations,
  sanitizeRouteTextExtract,
  stopGeocodeQueries,
} from '~/utils/routeTextImport'
import { makePlace, makeState } from './fixtures'

// 模擬 AI 對使用者貼的「釜山 Pass 24H／48H」文章的回傳（含 48H 才有的段落、雜訊欄位）
const BUSAN_AI = {
  title: '2027 釜山 Pass 24H／48H 行程',
  destination: '釜山',
  days: [
    {
      title: '松島 → 影島 → 青沙浦 → 海雲台',
      stops: [
        { name: 'Moving Photo 松島時報', address: '부산 서구 등대로 9', note: 'Pass 免費兌換 10:30–17:30', stayMinutes: 30, startTime: '10:30', optional: false, category: 'sight' },
        { name: '松島海上纜車', localName: '송도해상케이블카', address: '부산 서구 송도해변로 171', note: '步行 30 秒', stayMinutes: null, startTime: null, optional: false, group: null, category: 'sight' },
        { name: 'ARTE MUSEUM 釜山', address: '부산 영도구 해양로247번길 29', optional: false, category: 'culture' },
        { name: '青沙浦小鎌倉＆海岸列車', address: '부산 해운대구 청사포로 116', optional: false, category: 'sight' },
        { name: 'BUSAN X the SKY', address: '부산 해운대구 달맞이길 30', optional: false, category: 'sight' },
        { name: 'CLUB D OASIS 海景汗蒸幕', address: '부산 해운대구 달맞이길 30', note: '建議 18:00 前入場', optional: false, category: 'sight' },
      ],
      tips: [],
    },
    {
      title: '機張 → 西面 → 龍湖灣',
      stops: [
        { name: '釜山樂天世界', address: '부산 기장군 기장읍 동부산관광로 42', optional: false, category: 'sight' },
        { name: 'Skyline Luge 斜坡滑車', address: '부산 기장군 기장읍 기장해안로 205', optional: false, category: 'sight' },
        { name: 'Running Man 體驗館', address: '부산 부산진구 중앙대로 672', optional: true, group: '48H Pass 加碼', category: 'sight' },
        { name: '雷射槍對戰體驗', address: '부산 부산진구 중앙대로 672', optional: true, group: '48H Pass 加碼', category: 'sight' },
        { name: 'Diamond Bay 鑽石灣遊艇', address: '부산 남구 분포로 101', optional: true, group: '', category: 'boat' },
      ],
      tips: ['記得在 Pass 到期前完成兌換'],
    },
  ],
}

// 廣島 4 天 3 夜：可選站、美食建議放 tips
const HIROSHIMA_AI = {
  title: '廣島 4 天 3 夜',
  destination: '廣島',
  days: [
    { title: '廣島市區', stops: [
      { name: '原爆圓頂館', localName: '原爆ドーム', stayMinutes: 150, optional: false, category: 'culture' },
      { name: '廣島和平紀念資料館', localName: '広島平和記念資料館', optional: false, category: 'culture' },
      { name: '縮景園', localName: '縮景園', stayMinutes: 75, optional: false, category: 'nature' },
      { name: '廣島城', localName: '広島城', optional: true, group: '可選', category: 'culture' },
    ], tips: ['必吃：廣島御好燒、牡蠣料理', '本通商店街／百貨買伴手禮'] },
    { title: '宮島一日遊', stops: [
      { name: '嚴島神社', localName: '厳島神社', stayMinutes: 105, optional: false, category: 'culture' },
      { name: '宮島表參道商店街', optional: false, category: 'shopping' },
      { name: '五重塔', optional: false, category: 'culture' },
      { name: '千疊閣', optional: false, category: 'culture' },
      { name: '彌山', localName: '弥山', optional: true, group: '可選', category: 'nature' },
    ], tips: ['必吃：宮島燒、烤牡蠣、紅葉饅頭'] },
  ],
}

describe('sanitizeRouteTextExtract', () => {
  it('釜山 Pass：分兩天、48H 段落標可選、欄位清乾淨', () => {
    const ex = sanitizeRouteTextExtract(BUSAN_AI)!
    expect(ex.destination).toBe('釜山')
    expect(ex.days.map((d) => d.stops.length)).toEqual([6, 5])
    const [first, cable] = ex.days[0].stops
    expect(first).toMatchObject({ name: 'Moving Photo 松島時報', address: '부산 서구 등대로 9', stayMinutes: 30, startTime: '10:30', optional: false })
    expect(cable.localName).toBe('송도해상케이블카')
    expect(cable.stayMinutes).toBeUndefined()
    expect(cable.startTime).toBeUndefined()
    expect(cable.group).toBeUndefined()
    const d2 = ex.days[1].stops
    expect(d2.filter((s) => s.optional).map((s) => s.group)).toEqual(['48H Pass 加碼', '48H Pass 加碼', '可選'])
    // 不認得的分類當景點
    expect(d2[4].category).toBe('sight')
    expect(ex.days[1].tips).toEqual(['記得在 Pass 到期前完成兌換'])
  })

  it('同一天同名同地址的重複站只留一個；同地址不同名的都留（同一棟樓的兩個體驗）', () => {
    const ex = sanitizeRouteTextExtract({ days: [{ title: '', stops: [
      { name: 'A', address: 'x' }, { name: 'A', address: 'x' }, { name: 'B', address: 'x' },
    ] }] })!
    expect(ex.days[0].stops.map((s) => s.name)).toEqual(['A', 'B'])
  })

  it('格式不對的丟掉：沒名字的站、錯的時間、負的停留；沒有站的天整天拿掉；全空回 null', () => {
    const ex = sanitizeRouteTextExtract({ days: [
      { title: '空的', stops: [{ name: '' }, null, 'x'] },
      { title: 'ok', stops: [{ name: 'A', startTime: '25:00', stayMinutes: -5 }, { name: 'B', stayMinutes: '100' }] },
    ] })!
    expect(ex.days).toHaveLength(1)
    expect(ex.days[0].stops[0]).toEqual({ name: 'A', optional: false, category: 'sight' })
    expect(ex.days[0].stops[1].stayMinutes).toBe(105)
    expect(sanitizeRouteTextExtract({ days: [] })).toBeNull()
    expect(sanitizeRouteTextExtract('nope')).toBeNull()
    expect(sanitizeRouteTextExtract(null)).toBeNull()
  })

  it('樂園整天停留 750 分不被夾到 600', () => {
    const ex = sanitizeRouteTextExtract({ days: [{ title: 'D', stops: [{ name: '迪士尼', stayMinutes: 750 }] }] })!
    expect(ex.days[0].stops[0].stayMinutes).toBe(750)
  })

  it('天數與站數有上限', () => {
    const many = { days: Array.from({ length: 14 }, (_, d) => ({ title: `D${d}`, stops: Array.from({ length: 20 }, (_, i) => ({ name: `s${d}-${i}` })) })) }
    const ex = sanitizeRouteTextExtract(many)!
    expect(ex.days.length).toBeLessThanOrEqual(ROUTE_TEXT_LIMITS.maxDays)
    expect(ex.days.every((d) => d.stops.length <= ROUTE_TEXT_LIMITS.maxStopsPerDay)).toBe(true)
    expect(ex.days.reduce((n, d) => n + d.stops.length, 0)).toBe(ROUTE_TEXT_LIMITS.maxStops)
  })

  it('廣島：可選站預設群組「可選」，沒有具體店家的建議留在 tips', () => {
    const ex = sanitizeRouteTextExtract(HIROSHIMA_AI)!
    expect(ex.days[0].stops.find((s) => s.name === '廣島城')).toMatchObject({ optional: true, group: '可選' })
    expect(ex.days[0].tips).toHaveLength(2)
    expect(ex.days[1].stops.map((s) => s.name)).toContain('千疊閣')
  })
})

describe('定位', () => {
  it('查法順序：地址 → 當地名稱 → 中文名稱，重複的不查兩次', () => {
    expect(stopGeocodeQueries({ name: '松島海上纜車', localName: '송도해상케이블카', address: '부산 서구 송도해변로 171' }))
      .toEqual(['부산 서구 송도해변로 171', '송도해상케이블카', '松島海上纜車'])
    expect(stopGeocodeQueries({ name: '縮景園', localName: '縮景園' })).toEqual(['縮景園'])
  })

  it('同名地點定位到別的城市：離其他站太遠的當沒找到；少於 3 個不判斷', () => {
    const hiroshima = { lat: 34.39, lng: 132.45 }
    const miyajima = { lat: 34.296, lng: 132.32 }
    const shukkeien = { lat: 34.4, lng: 132.467 }
    const wrongTokyo = { lat: 35.68, lng: 139.76 }
    expect(keepPlausibleLocations([hiroshima, null, miyajima, wrongTokyo, shukkeien])).toEqual([true, false, true, false, true])
    expect(keepPlausibleLocations([hiroshima, wrongTokyo])).toEqual([true, true])
  })

  it('跟行程原本的站距離（判斷是不是貼錯城市）', () => {
    const kansai = [makePlace('k', 34.67, 135.5)]
    const hieizan = [{ lat: 35.07, lng: 135.84 }]
    const hiroshima = [{ lat: 34.39, lng: 132.45 }]
    expect(importDistanceKm(hieizan, kansai)!).toBeLessThan(80)
    expect(importDistanceKm(hiroshima, kansai)!).toBeGreaterThan(200)
    expect(importDistanceKm(hiroshima, [])).toBeNull()
  })
})

describe('AI 推估座標', () => {
  it('收合理的座標；0,0、超出範圍、字串都不收', () => {
    const ex = sanitizeRouteTextExtract({ days: [{ title: '', stops: [
      { name: '嚴島神社', lat: 34.295912, lng: 132.319817 },
      { name: 'A', lat: 0, lng: 0 },
      { name: 'B', lat: 95, lng: 10 },
      { name: 'C', lat: '34.3', lng: '132.3' },
    ] }] })!
    expect(ex.days[0].stops.map((s) => s.approx)).toEqual([{ lat: 34.29591, lng: 132.31982 }, undefined, undefined, undefined])
  })

  it('地圖搜尋結果離推估位置太遠＝同名的別處（厳島神社 找到橫濱）；沒推估就照信', () => {
    const miyajima = { lat: 34.2959, lng: 132.3198 }
    expect(agreesWithApprox({ lat: 35.4434, lng: 139.6337 }, miyajima)).toBe(false)
    expect(agreesWithApprox({ lat: 34.296, lng: 132.32 }, miyajima)).toBe(true)
    expect(agreesWithApprox({ lat: 35.4434, lng: 139.6337 }, undefined)).toBe(true)
  })

  it('用推估位置的站：摘要寫推估、提醒確認', () => {
    const [rd] = buildRouteDaysFromText(
      [{ title: 'x', stops: [{ stop: { name: '宮島表參道商店街', optional: false, category: 'shopping' }, location: { lat: 34.2985, lng: 132.322, approximate: true } }] }],
      { cityId: 'busan', cityLabel: '釜山', country: '韓國', sourceTitle: 't', fallback: { lat: 0, lng: 0 }, now: 1 },
    )
    expect(rd.places[0]).toMatchObject({ lat: 34.2985, summary: APPROX_SUMMARY, category: '美食商圈' })
  })
})

describe('預設放哪', () => {
  const p = (id: string) => makePlace(id, 35.1, 129)
  const trip = (filled: boolean[]) =>
    makeState({
      customPlaces: [p('a'), makePlace('h', 35.1, 129, { category: '住宿區域' })],
      days: filled.map((f, i) => ({ dayNumber: i + 1, title: '', placeIds: f ? ['h', 'a', 'h'] : ['h'] })),
    })

  it('從第一個空的天開始，依序放進後面空著的天，用完就新增', () => {
    expect(defaultRouteTextTargets(trip([true, false, true, false]), 3)).toEqual([
      { mode: 'replace', dayIndex: 1 },
      { mode: 'replace', dayIndex: 3 },
      { mode: 'new-end' },
    ])
  })
  it('都排滿了就全部新增在最後', () => {
    expect(defaultRouteTextTargets(trip([true, true]), 2)).toEqual([{ mode: 'new-end' }, { mode: 'new-end' }])
  })
})

describe('組成路線加進行程', () => {
  const ctx = { cityId: 'busan' as const, cityLabel: '釜山', country: '韓國', sourceTitle: '釜山 Pass', fallback: { lat: 35.1, lng: 129.0 }, now: 1000 }

  it('勾選的站變成獨立站；停留、指定時間、備註帶過去；沒定位的暫放前一站並標「尚未定位」', () => {
    const ex = sanitizeRouteTextExtract(BUSAN_AI)!
    const d1 = ex.days[0]
    const locs = [{ lat: 35.07, lng: 129.02, displayAddress: '부산 서구 등대로 9' }, null, { lat: 35.09, lng: 129.07 }]
    const days = buildRouteDaysFromText(
      [{ title: d1.title, stops: d1.stops.slice(0, 3).map((stop, i) => ({ stop, location: locs[i] })) }],
      ctx,
    )
    const [rd] = days
    expect(rd.title).toBe('松島 → 影島 → 青沙浦 → 海雲台')
    expect(rd.places[0]).toMatchObject({ name: 'Moving Photo 松島時報', lat: 35.07, localAddress: '부산 서구 등대로 9', aiUnverified: true })
    expect(rd.places[1]).toMatchObject({ lat: 35.07, lng: 129.02, summary: UNLOCATED_SUMMARY, localName: '송도해상케이블카' })
    expect(rd.places[2].category).toBe('文化古蹟')
    expect(rd.stops[0]).toEqual({ placeId: rd.places[0].id, stay: 30, startOverride: '10:30', note: 'Pass 免費兌換 10:30–17:30' })

    const plan = makeState({ days: [{ dayNumber: 1, title: 'D1', placeIds: [] }] })
    const res = insertRouteDay(plan, rd, { mode: 'replace', dayIndex: 0 })
    expect(res).toEqual({ dayIndex: 0, added: 3 })
    const names = plan.days[0].placeIds.map((id) => plan.customPlaces!.find((x) => x.id === id)!.name)
    expect(names).toEqual(['Moving Photo 松島時報', '松島海上纜車', 'ARTE MUSEUM 釜山'])
    expect(plan.days[0].stopNotes).toEqual({ 0: 'Pass 免費兌換 10:30–17:30', 1: '步行 30 秒' })
    expect(plan.days[0].title).toBe('松島 → 影島 → 青沙浦 → 海雲台')
  })

  it('整批都沒定位：放在行程原本的站附近（fallback）', () => {
    const ex = sanitizeRouteTextExtract(HIROSHIMA_AI)!
    const [rd] = buildRouteDaysFromText([{ title: 'x', stops: ex.days[0].stops.slice(0, 1).map((stop) => ({ stop, location: null })) }], ctx)
    expect(rd.places[0]).toMatchObject({ lat: 35.1, lng: 129.0, summary: UNLOCATED_SUMMARY })
  })

  it('多天：第一天放進空的 D2、第二天新增，ID 不重複', () => {
    const ex = sanitizeRouteTextExtract(BUSAN_AI)!
    const loc = { lat: 35.1, lng: 129.1 }
    const days = buildRouteDaysFromText(
      ex.days.map((d) => ({ title: d.title, stops: d.stops.filter((s) => !s.optional).map((stop) => ({ stop, location: loc })) })),
      ctx,
    )
    const ids = days.flatMap((d) => d.places.map((p) => p.id))
    expect(new Set(ids).size).toBe(ids.length)
    const plan = makeState({
      customPlaces: [makePlace('a', 35.1, 129)],
      days: [{ dayNumber: 1, title: 'D1', placeIds: ['a'] }, { dayNumber: 2, title: 'D2', placeIds: [] }],
    })
    const targets = defaultRouteTextTargets(plan, 2)
    days.forEach((rd, i) => insertRouteDay(plan, rd, targets[i] as { mode: 'replace' | 'new-end'; dayIndex?: number }))
    expect(plan.days.map((d) => d.placeIds.length)).toEqual([1, 6, 2])
    expect(plan.days[2].title).toBe('機張 → 西面 → 龍湖灣')
  })
})

describe('原文寫租車／自駕：移動方式判自駕', () => {
  it('租車、取車還車、自駕都判 car；只寫計程車或開車不判', async () => {
    const { detectImportedTransportMode } = await import('~/utils/routeTextImport')
    expect(detectImportedTransportMode('第二天 租車→玉泉洞→Costco')).toBe('car')
    expect(detectImportedTransportMode('第五天 17:00 還車 → 飛機')).toBe('car')
    expect(detectImportedTransportMode('沖繩自駕五天')).toBe('car')
    expect(detectImportedTransportMode('第一天計程車到飯店，之後搭單軌')).toBeUndefined()
    expect(detectImportedTransportMode('朋友開車載我們去')).toBeUndefined()
  })
  it('own 模式保留整趟與每天的移動方式；攻略模式不收', () => {
    const raw = {
      title: '沖繩五天', destination: '沖繩', transportMode: 'car',
      days: [
        { title: '抵達', transportMode: 'taxi', stops: [{ name: '國際通', category: 'shopping', optional: false }], tips: [] },
        { title: '南部', transportMode: 'car', stops: [{ name: '玉泉洞', category: 'sight', optional: false }], tips: [] },
      ],
    }
    const own = sanitizeRouteTextExtract(raw, 'own')!
    expect(own.transportMode).toBe('car')
    expect(own.days[0].transportMode).toBe('taxi')
    expect(own.days[1].transportMode).toBe('car')
    const guide = sanitizeRouteTextExtract(raw, 'guide')!
    expect(guide.transportMode).toBeUndefined()
    expect(guide.days[0].transportMode).toBeUndefined()
  })
})

describe('清單已知地點先比對，不去地圖搜同名地標', () => {
  it('沖繩「美國村」命中清單的北谷美國村，不是大宜味村顕彰碑', async () => {
    const { matchPoolPlaceLocation } = await import('~/utils/routeTextImport')
    const { allPoolPlaces } = await import('~/utils/poolBrowse')
    const pool = allPoolPlaces().filter((p) => p.poolSlug === 'okinawa')
    const hit = matchPoolPlaceLocation({ name: '美國村', localName: 'アメリカ村' }, pool)
    expect(hit).not.toBeNull()
    expect(hit!.lat).toBeCloseTo(26.3163, 3)
    expect(hit!.lng).toBeCloseTo(127.7577, 3)
  })
  it('清單沒有的泛稱不誤中；太短的名稱不做包含比對', async () => {
    const { matchPoolPlaceLocation } = await import('~/utils/routeTextImport')
    const { allPoolPlaces } = await import('~/utils/poolBrowse')
    const pool = allPoolPlaces().filter((p) => p.poolSlug === 'okinawa')
    expect(matchPoolPlaceLocation({ name: '早餐' }, pool)).toBeNull()
    // 潛水員牛排清單裡有（名護 Flipper），命中是對的
    expect(matchPoolPlaceLocation({ name: '潛水員牛排' }, pool)?.lat).toBeCloseTo(26.594768, 5)
    expect(matchPoolPlaceLocation({ name: '思夢樂豐見店' }, pool)).toBeNull()
  })
})
