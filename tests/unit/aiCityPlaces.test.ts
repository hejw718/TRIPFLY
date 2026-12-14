import { describe, expect, it } from 'vitest'
import { aiPlaceIdPrefix, aiPlacesFor, mergeAiPlaces } from '~/utils/aiCityPlaces'
import type { Place } from '~/types/travel'

const p = (id: string, name = id) => ({ id, name } as Place)

describe('aiPlaceIdPrefix：和伺服器產生的 id 對得上', () => {
  it('去空白、小寫、去分隔符號', () => {
    expect(aiPlaceIdPrefix('希臘')).toBe('ai-希臘-')
    expect(aiPlaceIdPrefix(' New York ')).toBe('ai-newyork-')
    expect(aiPlaceIdPrefix('法國・巴黎')).toBe('ai-法國巴黎-')
  })
})

describe('aiPlacesFor：目前目的地的 AI 景點', () => {
  const places = [p('ai-希臘-1'), p('ai-希臘-2'), p('ai-羅馬-1'), p('geo-busan-x'), p('hotel-1')]

  it('只取這個目的地的', () => {
    expect(aiPlacesFor(places, '希臘').map((x) => x.id)).toEqual(['ai-希臘-1', 'ai-希臘-2'])
    expect(aiPlacesFor(places, '羅馬').map((x) => x.id)).toEqual(['ai-羅馬-1'])
  })

  it('沒有目的地或沒有資料回空陣列', () => {
    expect(aiPlacesFor(places, '')).toEqual([])
    expect(aiPlacesFor(undefined, '希臘')).toEqual([])
    expect(aiPlacesFor(places, '冰島')).toEqual([])
  })
})

describe('mergeAiPlaces：換目的地後合併新抓到的 AI 景點', () => {
  it('舊目的地沒排進行程的 AI 景點拿掉，有排進的保留，非 AI 地點一律保留', () => {
    const before = [p('ai-希臘-1'), p('ai-希臘-2'), p('geo-x'), p('hotel-1')]
    const merged = mergeAiPlaces(before, '羅馬', [p('ai-羅馬-1'), p('ai-羅馬-2')], new Set(['ai-希臘-2']))
    expect(merged.map((x) => x.id)).toEqual(['ai-希臘-2', 'geo-x', 'hotel-1', 'ai-羅馬-1', 'ai-羅馬-2'])
  })

  it('同目的地已有的不重複加入', () => {
    const merged = mergeAiPlaces([p('ai-羅馬-1')], '羅馬', [p('ai-羅馬-1'), p('ai-羅馬-2')], new Set())
    expect(merged.map((x) => x.id)).toEqual(['ai-羅馬-1', 'ai-羅馬-2'])
  })

  it('原本沒有 customPlaces 也可以', () => {
    expect(mergeAiPlaces(undefined, '羅馬', [p('ai-羅馬-1')], new Set()).map((x) => x.id)).toEqual(['ai-羅馬-1'])
  })
})
