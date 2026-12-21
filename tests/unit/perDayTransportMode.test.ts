import { describe, expect, it } from 'vitest'
import { decodePlannerSharePayload, encodePlannerSharePayload } from '~/utils/routeMath'
import { buildTripExportModel, formatTripAsLineText } from '~/utils/tripExportModel'
import { makePlace, makeState } from './fixtures'

// 逐日移動方式（2026-12-21 使用者：「主要移動方式有可能每一天都不一樣啊」）
// 整趟預設大眾運輸、D2 改計程車：每個表面都要吃 D2 的設定，不能只在編輯頁生效。
const stopA = makePlace('custom-a', 35.1578, 129.0593, { name: '西面' })
const stopB = makePlace('custom-b', 35.0979, 129.0307, { name: '南浦洞' })

function mixedState() {
  return makeState({
    transportMode: 'transit',
    customPlaces: [stopA, stopB],
    days: [
      { dayNumber: 1, title: '第 1 天', placeIds: ['custom-a', 'custom-b'] },
      { dayNumber: 2, title: '第 2 天', placeIds: ['custom-a', 'custom-b'], transportMode: 'taxi' }
    ]
  })
}

describe('逐日移動方式', () => {
  it('分享編碼帶著逐日設定，解回來不掉', () => {
    const decoded = decodePlannerSharePayload(encodePlannerSharePayload(mixedState()), 'x')
    expect(decoded?.days[0].transportMode).toBeUndefined()
    expect(decoded?.days[1].transportMode).toBe('taxi')
  })

  it('匯出 model（手冊／圖片／Excel／LINE 文字共用）的站間段跟著當天方式', () => {
    const model = buildTripExportModel(mixedState())
    const d1 = model.days[0].stops[0].segmentToNext
    const d2 = model.days[1].stops[0].segmentToNext
    expect(d1).toBeTruthy()
    expect(d2).toBeTruthy()
    // 計程車比大眾運輸快，且標籤要是計程車，不能寫大眾運輸
    expect(d2!.minutes).toBeLessThan(d1!.minutes)
    expect(JSON.stringify(d2)).toContain('計程車')
    const text = formatTripAsLineText(model)
    expect(text).toContain('計程車')
  })
})
