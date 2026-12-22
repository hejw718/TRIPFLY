import { describe, expect, it } from 'vitest'
import { resolveSegmentDisplay } from '~/utils/segmentDisplay'
import { getPlaceById } from '~/data/places'
import { buildPlaceholderHotel } from '~/data/sampleHotels'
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
    expect(back.stationText).toContain('押上（晴空塔前）站（東京地鐵半藏門線）上車')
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

  it('段標籤已寫至某站時，下車站以標籤為準不疊另一個最近車站', () => {
    const skytree = getPlaceById('tokyo-skytree')!
    const meiji = getPlaceById('tokyo-meiji-harajuku')!
    const seg = resolveSegmentDisplay({ from: skytree, to: meiji, dayTransportMode: 'transit' })
    expect(seg.modeLabel).toContain('至明治神宮前')
    expect(seg.stationText).not.toContain('原宿站')
    expect(seg.stationText).toContain('押上（晴空塔前）站上車')
  })
})
