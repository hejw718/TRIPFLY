import { describe, expect, it } from 'vitest'
import { decodePlannerSharePayload, encodePlannerSharePayload } from '~/utils/routeMath'
import { buildCommunityItinerary, type PublishPayload } from '~/utils/publishItinerary'
import { makePlace, makeState } from './fixtures'

// 每日小標：planner 可自訂（PlannerDayHeader 輸入框），存 PlannerDayData.title，
// 分享編碼與公開快照都要帶；沒自訂的舊行程維持原標題不變。
describe('每日小標 day title', () => {
  const plan = () =>
    makeState({
      title: '釜山親子',
      customPlaces: [makePlace('a', 35.15, 129.11, { name: '海雲台' })],
      days: [
        { dayNumber: 1, title: '第 1 天（17:55 落地入境）', placeIds: ['a'] },
        { dayNumber: 2, title: '海雲台看海，膠囊列車慢慢晃', placeIds: ['a'] },
        { dayNumber: 3, title: '松島纜車和甘川洞彩色房子', placeIds: ['a'] },
      ],
    })

  it('分享編碼往返保留自訂小標', () => {
    const decoded = decodePlannerSharePayload(encodePlannerSharePayload(plan()))
    expect(decoded?.days.map((d) => d.title)).toEqual([
      '第 1 天（17:55 落地入境）',
      '海雲台看海，膠囊列車慢慢晃',
      '松島纜車和甘川洞彩色房子',
    ])
  })

  it('公開快照用自訂小標當每日大標題，兩天不重複', () => {
    const body = {
      title: '釜山親子', authorName: '旅人', cityId: 'busan', transportMode: 'transit',
      days: plan().days,
      customPlaces: plan().customPlaces,
    } as unknown as PublishPayload
    const out = buildCommunityItinerary(body, new Date('2026-12-23T00:00:00Z'))
    expect(out.days[1].title).toBe('海雲台看海，膠囊列車慢慢晃')
    expect(out.days[2].title).toBe('松島纜車和甘川洞彩色房子')
    expect(out.days[1].title).not.toBe(out.days[2].title)
  })

  it('小標清空時公開頁退回「第 N 天」，不破壞舊行程', () => {
    const body = {
      title: '釜山', authorName: '旅人', cityId: 'busan', transportMode: 'transit',
      days: [{ dayNumber: 2, title: '  ', placeIds: ['a'] }],
      customPlaces: [makePlace('a', 35.15, 129.11)],
    } as unknown as PublishPayload
    const out = buildCommunityItinerary(body, new Date('2026-12-23T00:00:00Z'))
    // 發布時天數依序重編（只剩一天就是第 1 天）
    expect(out.days[0].title).toBe('第 1 天')
  })
})
