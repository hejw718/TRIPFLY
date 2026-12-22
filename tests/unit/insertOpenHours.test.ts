import { describe, expect, it } from 'vitest'
import type { Place } from '~/types/travel'
import { openHoursClash } from '~/utils/openHours'
import { computeDayTimeline } from '~/utils/routeMath'
import { bestInsertIndex } from '~/utils/stopPlacement'
import { makePlace } from './fixtures'

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
// 跟規劃器一樣：整天重算時間，數有幾站跟營業時間衝突
const realConflicts = (trial: Place[]) => {
  const tl = computeDayTimeline(trial, 4, 'transit')
  return trial.filter((p, i) => tl[i] && openHoursClash(p.openHours, toMin(tl[i].arrivalTime), toMin(tl[i].departTime))).length
}

describe('openHoursClash：跟時間軸警告同一套判定', () => {
  it('太早到、超過打烊、正常', () => {
    expect(openHoursClash('09:30-17:00', 9 * 60, 10 * 60)?.kind).toBe('early')
    expect(openHoursClash('09:30–17:00', 16 * 60, 17 * 60 + 30)?.kind).toBe('late')
    expect(openHoursClash('09:30-17:00', 10 * 60, 12 * 60)).toBeNull()
  })
  it('分段營業逐段判定：晚餐時段不誤判打烊、午休時段算衝突', () => {
    const split = '平日 11:00 - 15:00／17:00 - 22:00、週末 11:00 - 22:00'
    expect(openHoursClash(split, 18 * 60 + 25, 19 * 60 + 55)).toBeNull()
    expect(openHoursClash('11:30 - 14:30／17:00 - 23:00', 12 * 60, 13 * 60)).toBeNull()
    expect(openHoursClash('11:30 - 14:30／17:00 - 23:00', 15 * 60, 16 * 60)?.kind).toBe('early')
    expect(openHoursClash('11:30 - 14:30／17:00 - 23:00', 22 * 60, 23 * 60 + 30)?.kind).toBe('late')
  })
  it('沒資料、24 小時、跨午夜都不算衝突', () => {
    expect(openHoursClash('', 0, 100)).toBeNull()
    expect(openHoursClash('24 小時', 0, 100)).toBeNull()
    expect(openHoursClash('18:00-02:00', 17 * 60, 23 * 60)).toBeNull()
  })
})

describe('加景點挑位置：避開打烊', () => {
  // 名古屋 D4：住宿 → 德川園 → 大須商店街（3 小時）→ 大須觀音 → 綠洲 21 → 住宿
  const hotel = makePlace('hotel', 35.17, 136.88, { name: '住宿', category: '住宿區域', stayMinutes: 15 })
  const tokugawa = makePlace('tokugawa', 35.185, 136.933, { name: '德川園', openHours: '09:30-17:30', stayMinutes: 90 })
  const osuStreet = makePlace('osu-st', 35.159, 136.904, { name: '大須商店街', openHours: '10:00-20:00', stayMinutes: 180 })
  const osuKannon = makePlace('osu-kannon', 35.159, 136.9, { name: '大須觀音', openHours: '06:00-19:00', stayMinutes: 60 })
  const oasis = makePlace('oasis', 35.171, 136.909, { name: '綠洲 21', openHours: '10:00-21:00', stayMinutes: 60 })
  const day = [hotel, tokugawa, osuStreet, osuKannon, oasis, hotel]
  const science = makePlace('science', 35.1652, 136.8995, { name: '名古屋市科學館', openHours: '09:30-17:00', stayMinutes: 120 })

  it('只看距離會排到大須觀音後面（傍晚，已經關門）', () => {
    const at = bestInsertIndex(day, science)
    const trial = [...day.slice(0, at), science, ...day.slice(at)]
    expect(realConflicts(trial)).toBeGreaterThan(realConflicts(day))
  })

  it('加上營業時間判定：排在還開著的時段，不新增任何衝突', () => {
    const at = bestInsertIndex(day, science, undefined, (trial) => realConflicts(trial))
    const trial = [...day.slice(0, at), science, ...day.slice(at)]
    expect(realConflicts(trial)).toBe(realConflicts(day))
    const tl = computeDayTimeline(trial, 4, 'transit')
    expect(toMin(tl[at].departTime)).toBeLessThanOrEqual(17 * 60)
  })

  it('不會為了新站把後面的站擠到打烊後', () => {
    // 新站本身沒營業時間資料，但排在中間會把綠洲 21 推過 21:00
    const late = makePlace('late', 35.16, 136.9, { name: '某展覽', stayMinutes: 240 })
    const at = bestInsertIndex(day, late, undefined, (trial) => realConflicts(trial))
    const trial = [...day.slice(0, at), late, ...day.slice(at)]
    expect(realConflicts(trial)).toBe(realConflicts(day))
  })

  it('晚餐變晚：只有晚餐那家店打烊了才算衝突；沒營業時間的晚餐空位不算', () => {
    const dinnerWith = (openHours: string) =>
      makePlace('dinner', 35.17, 136.905, { name: '晚餐店', category: '知名餐廳', openHours, stayMinutes: 90 })
    const conflictsAfterInsert = (openHours: string) => {
      const d = [...day.slice(0, 5), dinnerWith(openHours)]
      const at = bestInsertIndex(d, science, () => null, (trial) => realConflicts(trial))
      return realConflicts([...d.slice(0, at), science, ...d.slice(at)]) - realConflicts(d)
    }
    expect(conflictsAfterInsert('16:00-23:30')).toBe(0) // 晚餐被推到 21 點多，店還開著
    expect(conflictsAfterInsert('11:00-21:00')).toBe(1) // 店 21:00 關了：算衝突（會提示今天排滿）
    expect(conflictsAfterInsert('')).toBe(0)
  })

  it('每個位置都會衝突：挑衝突最少的；同樣多就挑最順路', () => {
    const counts = [9, 2, 1, 1, 3, 9]
    const at = bestInsertIndex(day, science, undefined, (_t, k) => counts[k])
    expect([2, 3]).toContain(at)
  })

  it('沒定位的新站：排最後，最後會撞營業時間才往前', () => {
    const unlocated = makePlace('manual-1', 0, 0, { name: '某家咖啡' })
    expect(bestInsertIndex(day, unlocated)).toBe(5)
    expect(bestInsertIndex(day, unlocated, undefined, (_t, k) => (k >= 4 ? 1 : 0))).toBe(3)
  })
})
