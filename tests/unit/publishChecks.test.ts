import { describe, expect, it } from 'vitest'
import { checkTripBeforePublish } from '~/utils/publishChecks'
import type { Place, PlannerState } from '~/types/travel'

function place(partial: Partial<Place> & { id: string; name: string }): Place {
  return {
    cityId: 'hokkaido',
    cityName: '北海道',
    country: '日本',
    category: '景點',
    lat: 43.06,
    lng: 141.35,
    stayMinutes: 60,
    openHours: '09:00 - 18:00',
    summary: '',
    estimatedCostTwd: 0,
    tags: [],
    ...partial,
  } as Place
}

function run(days: PlannerState['days'], places: Place[], extra: Partial<PlannerState> = {}) {
  const byId = new Map(places.map((p) => [p.id, p]))
  return checkTripBeforePublish({
    state: {
      title: '測試行程',
      days,
      startDate: '2027-01-15',
      transportMode: 'transit',
      ...extra,
    } as PlannerState,
    resolvePlace: (id) => byId.get(id) || null,
  })
}

const lunch = place({ id: 'lunch', name: '根室花まる', category: '知名餐廳', openHours: '11:00 - 22:00' })
const dinner = place({ id: 'dinner', name: '成吉思汗烤肉だるま', category: '知名餐廳', openHours: '17:00 - 23:00' })

describe('publishChecks 發布前自動檢查', () => {
  it('北海道案例：夜景排上午、朝市排下午、神宮關門後到都被列出', () => {
    const night = place({ id: 'night', name: '函館山夜景', openHours: '10:00 - 21:00', bestTime: 'evening' })
    const market = place({ id: 'market', name: '函館朝市', openHours: '06:00 - 14:00', bestTime: 'morning' })
    const shrine = place({ id: 'shrine', name: '北海道神宮', openHours: '09:00 - 17:00（冬季至 16:00）' })
    const issues = run(
      [
        { dayNumber: 1, title: '', placeIds: ['night'] },
        { dayNumber: 2, title: '', placeIds: ['lunch', 'market', 'dinner'], startTime: '11:30' },
        { dayNumber: 3, title: '', placeIds: ['shrine'], startTime: '16:12' },
      ],
      [night, market, shrine, lunch, dinner],
    )
    const text = issues.map((i) => i.message).join('\n')
    expect(text).toContain('函館山夜景')
    expect(text).toContain('函館朝市')
    expect(text).toContain('北海道神宮')
    expect(issues.some((i) => i.level === 'error' && i.message.includes('北海道神宮'))).toBe(true)
  })

  it('福岡案例：餐食沒店名擋下、移動段泛稱提醒', () => {
    const generic = place({ id: 'generic', name: '午餐就近找吃的', category: '知名餐廳', lat: 34.59, lng: 129.19 })
    const far = place({ id: 'far', name: '遠方神社', lat: 34.5, lng: 129.0 })
    const near = place({ id: 'near', name: '市區神社', lat: 34.6, lng: 129.2 })
    const issues = run(
      [
        { dayNumber: 1, title: '', placeIds: ['near'] },
        { dayNumber: 2, title: '', placeIds: ['near', 'generic', 'far', 'dinner'] },
        { dayNumber: 3, title: '', placeIds: ['near'] },
      ],
      [generic, far, near, dinner],
    )
    expect(issues.some((i) => i.level === 'error' && i.message.includes('沒有店名'))).toBe(true)
    expect(issues.some((i) => i.message.includes('只寫大眾運輸'))).toBe(true)
  })

  it('東京案例：必去沒排入的提醒在發布前再點一次', () => {
    const issues = run(
      [{ dayNumber: 1, title: '', placeIds: ['lunch'] }],
      [lunch],
      { generationNotes: ['鎌倉沒排進去：天數不夠'] },
    )
    expect(issues.some((i) => i.message.includes('鎌倉沒排進去'))).toBe(true)
  })

  it('空白天、重複站、公休、禁用詞擋下', () => {
    const closed = place({ id: 'closed', name: '某美術館', openHours: '09:00 - 17:00，週五公休' })
    const issues = run(
      [
        { dayNumber: 1, title: '', placeIds: ['closed', 'closed'] },
        { dayNumber: 2, title: '', placeIds: [] },
        { dayNumber: 3, title: '', placeIds: ['lunch'] },
      ],
      [closed, lunch],
      { title: '推薦住宿清單' },
    )
    const text = issues.map((i) => i.message).join('\n')
    expect(text).toContain('重複排了')
    expect(text).toContain('空白天')
    expect(text).toContain('禁用詞「推薦住宿」')
    // 2027-01-15 是週五
    expect(text).toContain('公休')
  })

  it('正常行程不擋', () => {
    const sight = place({ id: 'sight', name: '大通公園', openHours: '全天開放' })
    const issues = run(
      [
        { dayNumber: 1, title: '', placeIds: ['sight', 'dinner'] },
        { dayNumber: 2, title: '', placeIds: ['sight', 'lunch', 'dinner'], startTime: '10:00' },
        { dayNumber: 3, title: '', placeIds: ['sight'] },
      ],
      [sight, lunch, dinner],
    )
    expect(issues.filter((i) => i.level === 'error')).toEqual([])
  })
})
