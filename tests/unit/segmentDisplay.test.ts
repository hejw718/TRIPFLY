import { describe, expect, it } from 'vitest'
import { resolveSegmentDisplay } from '~/utils/segmentDisplay'
import { getPlaceById } from '~/data/places'
import { buildPlaceholderHotel } from '~/data/sampleHotels'
import { decodePlannerSharePayload, encodePlannerSharePayload } from '~/utils/routeMath'
import type { PlannerState } from '~/types/travel'
import { makePlace } from './fixtures'

// 澀谷 → 原宿（約 1.5 公里）
const shibuya = makePlace('t-shibuya', 35.658, 139.7016, {
  name: '澀谷 SKY',
  nearestStation: '澀谷站（JR 山手線）'
})
const harajuku = makePlace('t-harajuku', 35.6764, 139.6993, {
  name: '明治神宮',
  nearestStation: '原宿站（JR 山手線）'
})
const noStation = makePlace('t-none', 35.67, 139.71, { name: '無車站資料的點' })

describe('交通段上下車站', () => {
  it('估算大眾運輸段：兩端都有最近車站就寫上車 → 下車', () => {
    const seg = resolveSegmentDisplay({ from: shibuya, to: harajuku, dayTransportMode: 'transit' })
    // 段標籤已寫 JR 山手線，車站只寫站名不重複括號線路
    expect(seg.modeLabel).toContain('山手線')
    expect(seg.stationText).toBe('澀谷站上車 → 原宿站下車')
    expect(seg.plainText).toContain('澀谷站上車 → 原宿站下車')
  })

  it('只有一端有車站資料就只寫那端', () => {
    const seg = resolveSegmentDisplay({ from: shibuya, to: noStation, dayTransportMode: 'transit' })
    expect(seg.stationText).toBe('澀谷站（JR 山手線）上車')
    const seg2 = resolveSegmentDisplay({ from: noStation, to: harajuku, dayTransportMode: 'transit' })
    expect(seg2.stationText).toBe('原宿站（JR 山手線）下車')
  })

  // 2026-12-23 福岡截圖：住宿出發顯示「西面站上車→西新站」，西面是釜山站。
  // 自訂城市 cityId 是預設 busan，顯示層不能用 cityId 猜樞紐跨城市污染。
  it('自訂城市佔位住宿不用預設 cityId 樞紐（福岡不寫西面站）', () => {
    const momochi = makePlace('kyushu-momochi', 33.595, 130.3525, {
      name: '百道海濱公園',
      nearestStation: '西新站（福岡地鐵空港線）'
    })
    const legacy = makePlace('hotel-placeholder-busan', 33.59, 130.42, {
      name: '住宿（暫以福岡市中心出發）',
      cityId: 'busan',
      nearestStation: '西面站'
    })
    const seg = resolveSegmentDisplay({ from: legacy, to: momochi, dayTransportMode: 'transit' })
    expect(seg.stationText).not.toContain('西面')
    expect(seg.stationText).toContain('西新站')
    const hakata = makePlace('hotel-placeholder-custom', 33.5902, 130.4207, {
      name: '住宿（暫以博多站出發）',
      cityId: 'busan',
      nearestStation: '西面站'
    })
    expect(
      resolveSegmentDisplay({ from: hakata, to: momochi, dayTransportMode: 'transit' }).stationText
    ).toContain('博多站上車')
  })

  it('兩端都沒車站資料就不寫，不猜', () => {
    const seg = resolveSegmentDisplay({ from: noStation, to: makePlace('t-none2', 35.68, 139.72), dayTransportMode: 'transit' })
    expect(seg.stationText).toBe('')
  })

  it('步行段不顯示車站', () => {
    const seg = resolveSegmentDisplay({
      from: shibuya,
      to: harajuku,
      dayTransportMode: 'transit',
      override: { mode: 'walk' }
    })
    expect(seg.displayMode).toBe('walk')
    expect(seg.stationText).toBe('')
  })

  it('計程車／自駕段不顯示車站', () => {
    const seg = resolveSegmentDisplay({ from: shibuya, to: harajuku, dayTransportMode: 'taxi' })
    expect(seg.stationText).toBe('')
  })

  it('即時路線已寫明上下車就不重複', () => {
    const seg = resolveSegmentDisplay({
      from: shibuya,
      to: harajuku,
      dayTransportMode: 'transit',
      live: { summaryLabel: 'JR 山手線 澀谷 → 原宿下車', minutes: 5, distanceKm: 1.5 }
    })
    expect(seg.stationText).toBe('')
  })

  it('兩端同一個車站不寫（步行就到）', () => {
    const same = makePlace('t-same', 35.659, 139.702, { nearestStation: '澀谷站（JR 山手線）' })
    const seg = resolveSegmentDisplay({ from: shibuya, to: same, dayTransportMode: 'transit' })
    expect(seg.stationText).toBe('')
  })

  // 2026-12-22 東京 4 日實證：住宿出發只有下車站、Skyliner 無站名、
  // 借鄰近配對的線路名跟下車站打架、回住宿方向寫反
  it('住宿佔位卡帶樞紐站：出發段有上車站，回程方向不反', () => {
    const hotel = buildPlaceholderHotel('tokyo')!
    const skytree = getPlaceById('tokyo-skytree')!
    const out = resolveSegmentDisplay({ from: hotel, to: skytree, dayTransportMode: 'transit' })
    expect(out.stationText).toContain('上野站上車')
    expect(out.stationText).toContain('押上（晴空塔前）站（東京地鐵半藏門線）下車')
    // 借到上野→淺草的分鐘數也不能套「銀座線直達」線路名（銀座線不到押上）
    expect(out.modeLabel).not.toContain('銀座線')
    const back = resolveSegmentDisplay({ from: skytree, to: hotel, dayTransportMode: 'transit' })
    // 2026-12-25 補查證段：押上淺草線到淺草換銀座線至上野，標籤寫明換乘、站名不重複線名
    expect(back.modeLabel).toContain('淺草線')
    expect(back.modeLabel).toContain('銀座線')
    expect(back.stationText).toContain('押上（晴空塔前）站上車')
    expect(back.stationText).toContain('上野站下車')
  })

  it('Skyliner 機場段寫成田機場站 ↔ 京成上野站，雙向正確', () => {
    const airport = getPlaceById('tokyo-narita-airport')!
    const hotel = buildPlaceholderHotel('tokyo')!
    const into = resolveSegmentDisplay({ from: airport, to: hotel, dayTransportMode: 'transit' })
    expect(into.modeLabel).toContain('Skyliner')
    expect(into.stationText).toBe('成田機場站上車 → 京成上野站下車')
    const out = resolveSegmentDisplay({ from: hotel, to: airport, dayTransportMode: 'transit' })
    expect(out.stationText).toBe('京成上野站上車 → 成田機場站下車')
  })

  it('段標籤已寫至某站時，下車站以標籤為準且雙端顯示', () => {
    const skytree = getPlaceById('tokyo-skytree')!
    const meiji = getPlaceById('tokyo-meiji-harajuku')!
    const seg = resolveSegmentDisplay({ from: skytree, to: meiji, dayTransportMode: 'transit' })
    expect(seg.modeLabel).toContain('至明治神宮前')
    expect(seg.stationText).not.toContain('原宿站')
    expect(seg.stationText).toBe('押上（晴空塔前）站上車 → 明治神宮前站下車')
  })

  // 2026-12-22 東京 6 日指定迪士尼＋大石公園線上驗證：建立流程編碼把
  // 住宿 nearestStation 弄丟，住宿出發與 Skyliner 只剩單端；舊行程也要補回。
  it('編碼後住宿出發與 Skyliner 雙向都雙端，標題不反方向', () => {
    const hotel = buildPlaceholderHotel('tokyo')!
    const airport = getPlaceById('tokyo-narita-airport')!
    const disney = getPlaceById('tokyo-disney')!
    const meiji = getPlaceById('tokyo-meiji-harajuku')!
    const state = {
      id: 'trip-test',
      title: '東京 6 日',
      cityId: 'tokyo',
      transportMode: 'transit',
      hotel,
      hotels: [
        {
          id: 'stay-1',
          checkInDay: 1,
          checkOutDay: 6,
          place: { ...hotel, id: 'hotel-stay-tokyo' }
        }
      ],
      customPlaces: [hotel],
      days: [
        {
          dayNumber: 1,
          title: '第 1 天',
          placeIds: [airport.id, hotel.id],
          passIds: [],
          segmentPasses: {},
          stayOverrides: {},
          meals: {}
        }
      ]
    } as unknown as PlannerState

    const decoded = decodePlannerSharePayload(encodePlannerSharePayload(state), 'trip-test')!
    expect(decoded.hotel?.nearestStation).toBe('上野站')
    expect(decoded.hotels?.[0].place.nearestStation).toBe('上野站')
    expect(decoded.customPlaces?.[0].nearestStation).toBe('上野站')

    const decodedHotel = decoded.customPlaces![0]
    const toDisney = resolveSegmentDisplay({ from: decodedHotel, to: disney, dayTransportMode: 'transit' })
    expect(toDisney.modeLabel).toContain('直達舞濱')
    expect(toDisney.stationText).toBe('上野站上車 → 舞濱站下車')

    const into = resolveSegmentDisplay({ from: airport, to: decodedHotel, dayTransportMode: 'transit' })
    expect(into.stationText).toBe('成田機場站上車 → 京成上野站下車')
    const out = resolveSegmentDisplay({ from: decodedHotel, to: airport, dayTransportMode: 'transit' })
    expect(out.stationText).toBe('京成上野站上車 → 成田機場站下車')

    const toMeiji = resolveSegmentDisplay({ from: decodedHotel, to: meiji, dayTransportMode: 'transit' })
    expect(toMeiji.modeLabel).not.toContain('直達上野')
    expect(toMeiji.stationText).toContain('上野站上車')
    expect(toMeiji.stationText).toContain('下車')

    // 舊行程欄位已遺失：佔位住宿依名稱裡的樞紐站補回，不只剩單端
    const legacyHotel = { ...decodedHotel, nearestStation: undefined }
    expect(
      resolveSegmentDisplay({ from: legacyHotel, to: disney, dayTransportMode: 'transit' }).stationText
    ).toBe('上野站上車 → 舞濱站下車')
    expect(
      resolveSegmentDisplay({ from: airport, to: legacyHotel, dayTransportMode: 'transit' }).stationText
    ).toBe('成田機場站上車 → 京成上野站下車')
    expect(
      resolveSegmentDisplay({ from: legacyHotel, to: airport, dayTransportMode: 'transit' }).stationText
    ).toBe('京成上野站上車 → 成田機場站下車')
  })

  it('已知路線反向使用時，直達目的地照實際方向', () => {
    const ueno = getPlaceById('tokyo-ueno')!
    const shibuya = getPlaceById('tokyo-shibuya')!
    const seg = resolveSegmentDisplay({ from: ueno, to: shibuya, dayTransportMode: 'transit' })
    expect(seg.modeLabel).toContain('直達澀谷')
    expect(seg.modeLabel).not.toContain('直達上野')
    expect(seg.stationText).toBe('上野站上車 → 澀谷站下車')

    const hotel = buildPlaceholderHotel('tokyo')!
    const disney = getPlaceById('tokyo-disney')!
    const back = resolveSegmentDisplay({ from: disney, to: hotel, dayTransportMode: 'transit' })
    expect(back.modeLabel).not.toContain('直達舞濱')
    expect(back.stationText).toBe('舞濱站（JR 京葉線）上車 → 上野站下車')
  })
})

// 近郊段標籤結尾括號（下車步行、替代班次）原本被主線截掉、畫面看不到（2026-12-23 回報）
describe('路線補充說明', () => {
  const p = (id: string) => getPlaceById(id)!
  it('姬路站前 → 難波：主線寫線路，括號裡的步行說明另外給', () => {
    const seg = resolveSegmentDisplay({ from: p('kansai-himeji-yamayoshi'), to: p('kansai-chibo'), dayTransportMode: 'transit' })
    expect(seg.modeShort).toBe('難波⇄姬路：御堂筋線＋梅田換 JR 新快速')
    expect(seg.routeNote).toBe('姬路站到姬路城步行約 20 分')
  })
  it('江之島：步行過橋放在補充說明', () => {
    const seg = resolveSegmentDisplay({ from: p('tokyo-enoshima'), to: p('tokyo-ueno'), dayTransportMode: 'transit' })
    expect(seg.modeShort).toContain('上野⇄江之島')
    expect(seg.routeNote).toContain('步行過橋')
  })
  it('標籤沒有括號就沒有補充說明', () => {
    const seg = resolveSegmentDisplay({ from: shibuya, to: harajuku, dayTransportMode: 'transit' })
    expect(seg.routeNote).toBeUndefined()
  })
})
