import { describe, expect, it } from 'vitest'
import { arriveEarlyMinOf, earlyArrivalGraceMin, isThemeParkPlace, PARK_QUEUE_EARLY_MIN } from '~/utils/routeMath'
import { openHoursClash } from '~/utils/openHours'
import { shortHoursConflict } from '~/utils/daySanityAlerts'
import { PLACES } from '~/data/places'
import { makePlace } from './fixtures'

const park = makePlace('p1', 35, 139, { name: '某某樂園', category: '景點', stayMinutes: 420, tags: ['主題樂園'] })
const shop = makePlace('p2', 35, 139, { name: '某拉麵名店', category: '知名餐廳', stayMinutes: 45 })

describe('arriveEarlyMinOf：該開門前幾分鐘到', () => {
  it('上稿的數字優先', () => {
    expect(arriveEarlyMinOf({ ...shop, arriveEarlyMin: 20 })).toBe(20)
  })
  it('沒上稿的主題樂園沿用 30 分（＝產生器原本寫死的值）', () => {
    expect(isThemeParkPlace(park)).toBe(true)
    expect(arriveEarlyMinOf(park)).toBe(30)
  })
  it('一般地點是 0，不會叫人早到', () => {
    expect(arriveEarlyMinOf(shop)).toBe(0)
  })
  it('負數當 0 處理', () => {
    expect(arriveEarlyMinOf({ ...shop, arriveEarlyMin: -10 })).toBe(0)
  })
})

describe('earlyArrivalGraceMin：早到幾分鐘以內不跳黃字', () => {
  it('比目標值寬：樂園維持原本的 60 分容許值，估算誤差不會讓黃字忽亮忽暗', () => {
    expect(arriveEarlyMinOf(park)).toBe(30)
    expect(earlyArrivalGraceMin(park)).toBe(PARK_QUEUE_EARLY_MIN)
  })
  it('上稿的樂園就算停留時數被改短、不再被判成樂園，仍然豁免到上稿的分鐘數', () => {
    const shortened = { ...park, stayMinutes: 90, tags: [], name: '某某園', arriveEarlyMin: 30 }
    expect(isThemeParkPlace(shortened)).toBe(false)
    expect(earlyArrivalGraceMin(shortened)).toBe(30)
  })
  it('一般地點 0：早到一分鐘就該提醒', () => {
    expect(earlyArrivalGraceMin(shop)).toBe(0)
  })
})

describe('資料：七個主題樂園都上稿了，不靠停留時數硬撐', () => {
  it.each(['蠶室樂天世界與石村湖', '愛寶樂園（Everland）', '日本環球影城（USJ）', '東京迪士尼度假區（陸地／海洋）',
    '釜山樂天世界（Lotte World Adventure Busan）', 'JUNGLIA 沖繩主題樂園', '富士急樂園（Fuji-Q Highland）'])('%s', (name) => {
    const p = PLACES.find((x) => x.name === name)
    expect(p?.arriveEarlyMin).toBe(30)
  })
})

describe('分段營業卡在中間：要說「剛結束」而不是「尚未開門」', () => {
  // 自由軒（旭川）「11:30 - 14:00／17:00 - 20:30」，動物園待到 13:30、車程 45 分 → 14:15 到
  const hours = '11:30 - 14:00／17:00 - 20:30（週日公休）'
  it('午餐時段剛收：回報剛結束的那一段', () => {
    const c = openHoursClash(hours, 14 * 60 + 15, 15 * 60 + 15, 3)
    expect(c).toMatchObject({ kind: 'early', openMin: 17 * 60, prevCloseMin: 14 * 60 })
  })
  it('真的還沒開門（10:00 到）就沒有「剛結束」可講', () => {
    const c = openHoursClash(hours, 10 * 60, 11 * 60, 3)
    expect(c?.kind).toBe('early')
    expect(c?.prevCloseMin).toBeUndefined()
  })
  it('營業時間內不算衝突', () => {
    expect(openHoursClash(hours, 12 * 60, 13 * 60, 3)).toBeNull()
  })
  it('提醒清單的短版認得新文案', () => {
    expect(shortHoursConflict('錯過營業時段：此處 14:00 剛結束，下一段 17:00 才開（目前排 14:15 抵達）'))
      .toBe('14:00 剛收，排 14:15 到')
  })
  it('舊文案的短版沒被改壞', () => {
    expect(shortHoursConflict('尚未開門：此處 10:00 才營業（目前排 09:35 抵達）')).toBe('10:00 才開門，排 09:35 到')
  })
})
