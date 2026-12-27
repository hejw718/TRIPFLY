import { describe, expect, it } from 'vitest'
import { tipLines } from '~/utils/tipLines'
import { PLACES } from '~/data/places'
import { getRecommendedPoolPlaces } from '~/data/recommendedPlaces'

describe('tipLines', () => {
  it('分號與句號拆行，去掉空白段', () => {
    expect(tipLines('末班 18:21 很擠；只收現金。別押末班')).toEqual([
      '末班 18:21 很擠',
      '只收現金',
      '別押末班',
    ])
    expect(tipLines('')).toEqual([])
    expect(tipLines(undefined)).toEqual([])
  })

  it('池子 tips 不再一坨：資訊可以多，但一行只講一件事', () => {
    const all = [...PLACES, ...getRecommendedPoolPlaces()]
    for (const p of all) {
      if (!p.tips) continue
      for (const line of tipLines(p.tips)) {
        expect(line.length, `${p.name} 單行太長：${line}`).toBeLessThanOrEqual(45)
      }
    }
  })
})
