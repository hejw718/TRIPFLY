import { describe, expect, it } from 'vitest'
import type { Place } from '~/types/travel'
import { buildDaySanityAlerts, shortHoursConflict, type DaySanityInput } from '~/utils/daySanityAlerts'
import { farStopInfo, findFarStops, isLocatedPlace, isTransportHubPlace } from '~/utils/farStop'
import { makePlace } from './fixtures'

// 釜山市區三站（彼此幾公里內）＋東京一站（約 900 公里外）
const busanA = makePlace('a', 35.158, 129.16, { name: '海雲台' })
const busanB = makePlace('b', 35.153, 129.118, { name: '廣安里' })
const busanC = makePlace('c', 35.098, 129.03, { name: '南浦洞' })
const tokyo = makePlace('t', 35.659, 139.7, { name: '澀谷' })

describe('farStop', () => {
  it('座標 0,0 或非數字不算已定位', () => {
    expect(isLocatedPlace(busanA)).toBe(true)
    expect(isLocatedPlace({ lat: 0, lng: 0 })).toBe(false)
    expect(isLocatedPlace({ lat: Number.NaN, lng: 1 })).toBe(false)
    expect(isLocatedPlace(null)).toBe(false)
  })

  it('機場、車站、港口、交通分類都是交通樞紐', () => {
    expect(isTransportHubPlace(makePlace('x', 0, 0, { name: '金海機場' }))).toBe(true)
    expect(isTransportHubPlace(makePlace('x', 0, 0, { name: '釜山站 station' }))).toBe(true)
    expect(isTransportHubPlace(makePlace('x', 0, 0, { category: '交通樞紐' }))).toBe(true)
    expect(isTransportHubPlace(makePlace('x', 0, 0, { tags: ['港口'] }))).toBe(true)
    expect(isTransportHubPlace(busanA)).toBe(false)
  })

  it('要加入的站離今天的群聚超過 100 公里才算孤立遠站', () => {
    const far = farStopInfo(tokyo, [busanA, busanB], undefined)
    expect(far?.nearestName).toBe('海雲台')
    expect(far!.km).toBeGreaterThan(800)
    expect(farStopInfo(busanC, [busanA, busanB], undefined)).toBeNull()
  })

  it('今天只有一站或其他站不成群聚時無從判斷，不警告', () => {
    expect(farStopInfo(tokyo, [busanA], undefined)).toBeNull()
    const osaka = makePlace('o', 34.69, 135.5, { name: '大阪' })
    expect(farStopInfo(busanA, [tokyo, osaka], undefined)).toBeNull()
  })

  it('相鄰是交通樞紐、該段標了套票或手動長移動時間，就不算誤加', () => {
    const airport = makePlace('ap', 35.17, 128.94, { name: '金海機場' })
    expect(farStopInfo(tokyo, [busanA, busanB, airport], undefined)).toBeNull()
    expect(farStopInfo(tokyo, [busanA, busanB], { segmentPasses: { 1: 'pass-jr' } })).toBeNull()
    expect(farStopInfo(tokyo, [busanA, busanB], { segmentOverrides: { 1: { minutes: 45 } } })).toBeNull()
    expect(farStopInfo(tokyo, [busanA, busanB], { segmentOverrides: { 1: { minutes: 30 } } })).not.toBeNull()
    // 插在中間時看前一段（0 → 插入站）
    expect(farStopInfo(tokyo, [busanA, busanB], { segmentPasses: { 0: 'pass-jr' } }, 1)).toBeNull()
  })

  it('已排的站：只抓孤立的那一站，前後段有長途交通就放過', () => {
    expect(findFarStops([busanA, busanB, tokyo], undefined).map((f) => f.idx)).toEqual([2])
    expect(findFarStops([busanA, tokyo, busanB], undefined).map((f) => f.idx)).toEqual([1])
    expect(findFarStops([busanA, busanB, tokyo], { segmentPasses: { 1: 'x' } })).toEqual([])
    expect(findFarStops([busanA, tokyo, busanB], { segmentOverrides: { 1: { minutes: 60 } } })).toEqual([])
    expect(findFarStops([busanA, busanB, busanC], undefined)).toEqual([])
  })

  it('多據點換住宿日：住宿離當天景點遠是移動端點，不警告', () => {
    const hotel = makePlace('hotel-placeholder-shikoku', 34.35, 134.05, {
      name: '住宿（暫以高松站出發）',
      category: '住宿區域',
    })
    const matsuyamaA = makePlace('m1', 33.842, 132.768, { name: '萬翠莊' })
    const matsuyamaB = makePlace('m2', 33.838, 132.769, { name: '五志喜' })
    expect(findFarStops([hotel, matsuyamaA, matsuyamaB], undefined)).toEqual([])
  })
})

function hhmm(t: string) {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

function input(places: Place[], times: Array<[string, string]>, overrides: Partial<DaySanityInput> = {}): DaySanityInput {
  return {
    places,
    stops: times.map(([s, e]) => ({ actualStartMin: hhmm(s), actualEndMin: hhmm(e) })),
    day: { dayNumber: 1 },
    totalDays: 3,
    seniors: 0,
    isReadonly: false,
    stayHours: '5.0',
    getStopDisplayName: (p) => p.name,
    getHoursConflict: () => null,
    getSegment: () => ({ distanceKm: 3, minutes: 15 }),
    isHotelNode: (p) => p.category.includes('住宿'),
    ...overrides,
  }
}

const ids = (alerts: ReturnType<typeof buildDaySanityAlerts>) => alerts.map((a) => a.id)

describe('buildDaySanityAlerts', () => {
  it('沒有站點就沒有警告', () => {
    expect(buildDaySanityAlerts(input([], []))).toEqual([])
  })

  it('一般的第 1 天沒有警告', () => {
    expect(buildDaySanityAlerts(input([busanA, busanB], [['09:30', '11:00'], ['11:30', '18:00']]))).toEqual([])
  })

  it('回程日：趕不上、緩衝不足、比建議晚一點分三級', () => {
    const airport = makePlace('ap', 35.17, 128.94, { name: '金海機場' })
    const last = (start: string) =>
      buildDaySanityAlerts(
        input([busanA, airport], [['09:00', '10:00'], [start, '23:00']], {
          day: { dayNumber: 3 },
          departureTime: '18:00',
        }),
      )
    expect(ids(last('18:10'))).toContain('flight-missed')
    expect(last('18:10').find((a) => a.id === 'flight-missed')?.stopIdx).toBe(1)
    expect(ids(last('17:00'))).toContain('flight-tight')
    expect(ids(last('15:00'))).toEqual([])
    // 末站不是機場時用結束時間判斷
    const notAirport = buildDaySanityAlerts(
      input([busanA], [['09:00', '17:30']], { day: { dayNumber: 3 }, departureTime: '18:00' }),
    )
    expect(ids(notAirport)).toContain('flight-tight')
  })

  it('中間的完整天沒有景點或 15:00 前就結束，提醒太空', () => {
    const hotel = makePlace('hotel-x', 35.1, 129, { category: '住宿區域' })
    const mid = { day: { dayNumber: 2 } }
    expect(ids(buildDaySanityAlerts(input([hotel], [['09:00', '20:00']], mid)))).toEqual(['day-too-empty'])
    const early = buildDaySanityAlerts(input([busanA], [['09:00', '14:00']], mid))
    expect(early[0].detail).toContain('14:00 就結束了')
    expect(ids(buildDaySanityAlerts(input([busanA], [['09:00', '18:00']], mid)))).toEqual([])
    // 第 1 天（抵達日）不提醒
    expect(ids(buildDaySanityAlerts(input([busanA], [['09:00', '14:00']])))).toEqual([])
  })

  it('排到 23:30 後或跨午夜', () => {
    const late = buildDaySanityAlerts(input([busanA], [['20:00', '23:40']]))
    expect(late[0]).toMatchObject({ id: 'too-late', title: '排到深夜' })
    const over = buildDaySanityAlerts(input([busanA], [['20:00', '24:30']]))
    expect(over[0].title).toBe('排到隔天凌晨')
  })

  it('有長輩同行才提醒階梯多的站', () => {
    const stairs = makePlace('s', 35.1, 129.0, { name: '甘川洞', summary: '石階很多' })
    const places = [busanA, stairs]
    const times: Array<[string, string]> = [['09:00', '10:00'], ['11:00', '18:00']]
    expect(ids(buildDaySanityAlerts(input(places, times)))).toEqual([])
    const withSeniors = buildDaySanityAlerts(input(places, times, { seniors: 2 }))
    expect(withSeniors[0]).toMatchObject({ id: 'stairs-seniors', stopIdx: 1 })
  })

  it('孤立遠站：只有一站時給移除按鈕，唯讀時不給', () => {
    const times: Array<[string, string]> = [['09:00', '10:00'], ['10:30', '12:00'], ['15:00', '18:00']]
    const one = buildDaySanityAlerts(input([busanA, busanB, tokyo], times))
    expect(one[0]).toMatchObject({ id: 'far-stop', stopIdx: 2, removeStopIdx: 2 })
    expect(one[0].title).toContain('「澀谷」離今天其他站點很遠')
    const ro = buildDaySanityAlerts(input([busanA, busanB, tokyo], times, { isReadonly: true }))
    expect(ro[0].removeStopIdx).toBeUndefined()
  })

  it('營業時間衝突彙總點名，指向第一站', () => {
    const alerts = buildDaySanityAlerts(
      input([busanA, busanB, busanC], [['09:00', '10:00'], ['10:30', '12:00'], ['12:30', '18:00']], {
        getHoursConflict: (_p, idx) => (idx === 0 ? null : '今天公休'),
      }),
    )
    expect(alerts).toHaveLength(1)
    expect(alerts[0]).toMatchObject({ id: 'open-hours', stopIdx: 1, title: '2 站營業時間對不上' })
    expect(alerts[0].detail).toBe('「廣安里」今天公休；「南浦洞」今天公休。請調順序或縮短停留。')
  })

  it('塞太滿：8 個景點或停留滿 12 小時；機場與飯店不算景點', () => {
    const sights = Array.from({ length: 8 }, (_, i) => makePlace(`s${i}`, 35.1 + i * 0.001, 129, { name: `景點${i}` }))
    const times = sights.map((): [string, string] => ['09:00', '18:00'])
    expect(ids(buildDaySanityAlerts(input(sights, times)))).toEqual(['overpacked'])
    const withHotel = [...sights.slice(0, 7), makePlace('h', 35.1, 129, { category: '住宿區域' })]
    expect(ids(buildDaySanityAlerts(input(withHotel, times)))).toEqual([])
    expect(ids(buildDaySanityAlerts(input([busanA], [['09:00', '18:00']], { stayHours: '12.0' })))).toEqual(['overpacked'])
  })

  it('交通移動誤建成站點會提醒並可移除', () => {
    const fake = makePlace('f', 35.12, 129.05, { name: '西面前往南浦' })
    const alerts = buildDaySanityAlerts(input([busanA, fake], [['09:00', '10:00'], ['10:30', '18:00']]))
    expect(alerts.map((a) => [a.id, a.removeStopIdx])).toEqual([['transit-as-stop', 1]])
  })

  it('0 公里 0 分鐘的路段代表站點沒有真實座標', () => {
    const alerts = buildDaySanityAlerts(
      input([busanA, busanB, busanC], [['09:00', '10:00'], ['10:30', '12:00'], ['12:30', '18:00']], {
        getSegment: (i) => (i === 1 ? { distanceKm: 0, minutes: 0 } : { distanceKm: 3, minutes: 10 }),
      }),
    )
    expect(alerts.map((a) => [a.id, a.stopIdx])).toEqual([['unlocated', 2]])
  })
})

describe('末班車', () => {
  // 住宿在西面，海雲台約 10 公里外；廣安里海邊離住宿也有幾公里
  const hotel = makePlace('h', 35.1568, 129.0558, { name: '住宿', category: '住宿區域' })
  const nearHotel = makePlace('n', 35.1572, 129.0565, { name: '樓下宵夜' })
  const transit = { transportMode: 'transit' as const }

  it('23:00 後才離開最後一站、住宿走不回去：提醒查末班車', () => {
    const alerts = buildDaySanityAlerts(input([hotel, busanB, busanA], [['09:30', '09:45'], ['19:00', '21:00'], ['21:30', '23:10']], transit))
    const a = alerts.find((x) => x.id === 'last-train')
    expect(a).toMatchObject({ level: 'warn', title: '可能趕不上末班車', stopIdx: 2 })
    expect(a!.detail).toContain('23:10 離開「海雲台」')
    expect(a!.detail).toContain('可能已收班')
    // 畫面用分項：一行一件事，建議另放
    expect(a!.items).toEqual([{ label: '海雲台', text: expect.stringMatching(/^23:10 離開，回住宿約 /), stopIdx: 2 }])
    expect(a!.tip).toBe('先查末班車或改搭計程車')
  })

  it('營業時間衝突一站一行', () => {
    const alerts = buildDaySanityAlerts(
      input([busanA, busanB], [['09:00', '10:00'], ['10:30', '11:30']], {
        getHoursConflict: (p) => (p.id === 'b' ? '尚未開門：此處 16:00 才營業（目前排 10:30 抵達）' : null),
      })
    )
    const a = alerts.find((x) => x.id === 'open-hours')!
    expect(a.items).toEqual([{ label: '廣安里', text: '16:00 才開門，排 10:30 到', stopIdx: 1 }])
    expect(a.tip).toBe('調順序或縮短停留')
  })

  it('營業時間衝突短版：認得的格式縮短，其他照原文', () => {
    expect(shortHoursConflict('超過營業時間：此處 19:00 打烊（目前排到 20:13）')).toBe('19:00 關門，排到 20:13')
    expect(shortHoursConflict('注意：當日為週三，此景點可能公休')).toBe('週三可能公休')
    expect(shortHoursConflict('注意：此地點已歇業')).toBe('已歇業')
    expect(shortHoursConflict('注意：夜景建議天黑後再去')).toBe('夜景建議天黑後再去')
  })

  it('最後一站就是住宿：用時間軸那一段的分鐘算離開時間', () => {
    const places = [hotel, busanA, hotel]
    const times: Array<[string, string]> = [['09:30', '09:45'], ['20:00', '22:50'], ['23:30', '23:45']]
    const getSegment = (idx: number) => (idx === 1 ? { distanceKm: 12, minutes: 40 } : { distanceKm: 3, minutes: 15 })
    // 23:30 到住宿、車程 40 分 → 22:50 離開，還沒到 23:00
    expect(ids(buildDaySanityAlerts(input(places, times, { ...transit, getSegment })))).not.toContain('last-train')
    const later: Array<[string, string]> = [['09:30', '09:45'], ['20:00', '23:05'], ['23:45', '23:59']]
    // 到住宿 23:45 已觸發「排到深夜」，末班車併進那則，不另外跳
    const alerts = buildDaySanityAlerts(input(places, later, { ...transit, getSegment }))
    expect(ids(alerts)).not.toContain('last-train')
    expect(alerts.find((x) => x.id === 'too-late')!.detail).toContain('可能已收班')
  })

  it('不提醒：計程車／自駕、這段改搭計程車、住宿就在附近、太早、沒有住宿', () => {
    const late: Array<[string, string]> = [['09:30', '09:45'], ['19:00', '21:00'], ['21:30', '23:10']]
    expect(ids(buildDaySanityAlerts(input([hotel, busanB, busanA], late, { transportMode: 'taxi' })))).not.toContain('last-train')
    expect(ids(buildDaySanityAlerts(input([hotel, busanB, busanA], late)))).not.toContain('last-train')
    expect(ids(buildDaySanityAlerts(input([hotel, busanB, nearHotel], late, transit)))).not.toContain('last-train')
    const early: Array<[string, string]> = [['09:30', '09:45'], ['19:00', '20:00'], ['20:30', '22:30']]
    expect(ids(buildDaySanityAlerts(input([hotel, busanB, busanA], early, transit)))).not.toContain('last-train')
    expect(ids(buildDaySanityAlerts(input([busanC, busanB, busanA], late, transit)))).not.toContain('last-train')
    const toHotel: Array<[string, string]> = [['09:30', '09:45'], ['20:00', '23:10'], ['23:20', '23:29']]
    const taxiLeg = { ...transit, day: { dayNumber: 1, segmentOverrides: { 1: { mode: 'taxi' as const } } } }
    expect(ids(buildDaySanityAlerts(input([hotel, busanA, hotel], toHotel, taxiLeg)))).not.toContain('last-train')
  })
})
