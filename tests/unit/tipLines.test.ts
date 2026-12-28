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

  it('移動段含分號時整句拿掉，不留後半句斷句（東京5天公開頁實例）', () => {
    // 舊版只切到「；」，機場站下會剩「出站步行約5分鐘到三井花園飯店上野先寄行李」
    expect(noteLines('這天以中午前落地為範例，航班時間不同就整段往後推。入境、領行李抓1小時，不要一落地就排滿。移動：成田機場站上車，搭京成Skyliner，京成上野站下車，約40分鐘；出站步行約5分鐘到三井花園飯店上野先寄行李。')).toEqual([
      '這天以中午前落地為範例，航班時間不同就整段往後推',
      '入境、領行李抓1小時，不要一落地就排滿',
    ])
    // 淺草站：舊版會剩「也可以搭都營淺草線…全段約10分鐘」跟交通段重複
    expect(noteLines('下午來淺草剛剛好，記得本堂和商店多半17:00左右就收。移動：步行到東武淺草站，搭東武晴空塔線，東京晴空塔站下車；也可以搭都營淺草線，全段約10分鐘。')).toEqual([
      '下午來淺草剛剛好，記得本堂和商店多半17:00左右就收',
    ])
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
