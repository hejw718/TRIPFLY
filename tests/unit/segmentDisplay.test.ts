import { describe, expect, it } from 'vitest'
import { resolveSegmentDisplay } from '~/utils/segmentDisplay'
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
    expect(seg.stationText).toBe('澀谷站（JR 山手線）上車 → 原宿站（JR 山手線）下車')
    expect(seg.plainText).toContain('澀谷站（JR 山手線）上車 → 原宿站（JR 山手線）下車')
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
})
