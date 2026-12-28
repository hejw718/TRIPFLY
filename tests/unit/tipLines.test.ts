import { describe, expect, it } from 'vitest'
import { noteLines, tipLines } from '~/utils/tipLines'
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

  it('備註一句一行，重複的移動段拿掉', () => {
    expect(noteLines('這天以中午前落地為範例，航班時間不同就整段往後推。入境、領行李抓1小時，不要一落地就排滿。移動：成田機場站上車，搭京成 Skyliner，約40分鐘。')).toEqual([
      '這天以中午前落地為範例，航班時間不同就整段往後推',
      '入境、領行李抓1小時，不要一落地就排滿',
    ])
    expect(noteLines('')).toEqual([])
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
