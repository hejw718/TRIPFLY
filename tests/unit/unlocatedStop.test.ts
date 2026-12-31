import { describe, expect, it } from 'vitest'
import { makePlace } from './fixtures'
import { firstUnlocatedStopIndex, isUnlocatedStopAt } from '~/utils/unlocatedStop'
import { buildPlaceSearchLink } from '~/utils/placeMapLink'
import { estimateTravelMinutes } from '~/utils/routeMath'
import { isUnlocatedSegmentLabel, segmentDurationText, UNLOCATED_SEGMENT_LABEL } from '~/utils/segmentDisplay'
import { collectPendingLiveSegments } from '~/utils/liveTransit'

describe('還沒定位的站', () => {
  const shuri = makePlace('shuri', 26.217, 127.7195, { name: '首里城', summary: '' })
  // 匯入時沒找到位置：座標暫借前一站
  const noodle = makePlace('noodle', 26.217, 127.7195, { name: '巷弄裡的沖繩麵', summary: '' })
  const marked = makePlace('m', 26.3, 127.8, { name: '某店', summary: '尚未定位，補貼 Google Maps 連結就能算準路線。' })
  const real = makePlace('kokusai', 26.2153, 127.6854, { name: '國際通', summary: '' })

  it('跟前一站座標重疊（暫借座標）算沒定位', () => {
    expect(isUnlocatedStopAt([shuri, noodle], 1)).toBe(true)
    expect(isUnlocatedStopAt([shuri, noodle], 0)).toBe(false)
  })
  it('簡介標記沒定位就算', () => {
    expect(isUnlocatedStopAt([real, marked], 1)).toBe(true)
  })
  it('同一站出發又回來（同 id）不算', () => {
    expect(isUnlocatedStopAt([shuri, shuri], 1)).toBe(false)
  })
  it('有自己的座標就不算', () => {
    expect(isUnlocatedStopAt([shuri, real], 1)).toBe(false)
  })

  it('找店連結只用站名＋城市，不帶暫借的座標', () => {
    const link = buildPlaceSearchLink('巷弄裡的沖繩麵', '沖繩', '日本')!
    expect(link.label).toBe('Google Maps')
    const q = new URL(link.url).searchParams.get('query')
    expect(q).toBe('巷弄裡的沖繩麵 沖繩')
    expect(q).not.toMatch(/\d+\.\d+/)
  })
  it('站名開頭就是城市就不重複加（站名中間有城市字樣照加）', () => {
    const q = new URL(buildPlaceSearchLink('沖繩美麗海水族館', '沖繩')!.url).searchParams.get('query')
    expect(q).toBe('沖繩美麗海水族館')
  })
  it('韓國站用 Naver 名稱搜尋', () => {
    expect(buildPlaceSearchLink('某炸雞店', '釜山', '韓國')!.label).toBe('Naver Map')
  })
})

describe('第一個沒定位的站', () => {
  const hotel = makePlace('hotel-placeholder-x', 26.2146, 127.6792, { name: '住宿（暫定）' })
  const a = makePlace('a', 26.217, 127.7195, { name: 'A' })
  const b = makePlace('b', 26.217, 127.7195, { name: 'B' })
  it('找到第一個；佔位飯店不算', () => {
    const isPh = (p: { id: string }) => p.id.startsWith('hotel-placeholder')
    expect(firstUnlocatedStopIndex([hotel, a, b], isPh)).toBe(2)
    expect(firstUnlocatedStopIndex([hotel, a], isPh)).toBe(-1)
  })
})

describe('沒定位的站：進站、出站兩段都不編路程', () => {
  const shuri = makePlace('shuri', 26.217, 127.7195, { name: '首里城', summary: '' })
  const noodle = makePlace('noodle', 26.217, 127.7195, {
    name: '巷弄裡的沖繩麵',
    summary: '從貼上的行程匯入（尚未定位，可補貼 Google Maps 連結取得精準路線）。',
  })
  const hotel = makePlace('hotel', 26.2146, 127.6792, { name: '沖繩飯店', summary: '' })

  it('從沒定位的站出發那段也是 0 分、路程待確認（以前會拿借來的座標算出 15 分）', () => {
    const out = estimateTravelMinutes(noodle, hotel, 'car')
    expect(out.minutes).toBe(0)
    expect(out.distanceKm).toBe(0)
    expect(isUnlocatedSegmentLabel(out.modeLabel)).toBe(true)
    expect(isUnlocatedSegmentLabel(estimateTravelMinutes(shuri, noodle, 'car').modeLabel)).toBe(true)
    expect(isUnlocatedSegmentLabel(estimateTravelMinutes(shuri, hotel, 'car').modeLabel)).toBe(false)
  })

  it('即時路況不拿借來的座標去查', () => {
    const pending = collectPendingLiveSegments([shuri, noodle, hotel], undefined, 'car', {})
    expect(pending.car).toHaveLength(0)
    expect(collectPendingLiveSegments([shuri, hotel], undefined, 'car', {}).car).toHaveLength(1)
  })
})

describe('匯出文字：沒定位的段落不寫「約 0分」', () => {
  it('沒定位只寫路程待確認', () => {
    expect(segmentDurationText({ modeShort: UNLOCATED_SEGMENT_LABEL, unlocated: true, isVerified: false, minutes: 0 })).toBe('路程待確認')
  })
  it('一般段落：估算加「約」，查過的不加', () => {
    expect(segmentDurationText({ modeShort: '自駕', unlocated: false, isVerified: false, minutes: 13 })).toBe('自駕 約 13分')
    expect(segmentDurationText({ modeShort: '步行', unlocated: false, isVerified: true, minutes: 13 })).toBe('步行 13分')
  })
})
