import { describe, expect, it } from 'vitest'
import { getPlaceById } from '~/data/places'

describe('東京迪士尼資料 2026-12-23', () => {
  const disney = getPlaceById('tokyo-disney')!

  it('DPA 美女與野獸優先、入園後 App 買、官方價 ¥2,500', () => {
    expect(disney.tips).toContain('先搶美女與野獸的 DPA')
    expect(disney.tips).toContain('入園後在官方 App 買')
    expect(disney.tips).toContain('¥2,500／人')
    expect(disney.tips).toContain('數量有限')
    expect(disney.checkedAt).toBe('2026-12-23')
  })

  it('舞濱交通分陸地步行與海洋轉度假區線', () => {
    expect(disney.nearestStation).toBe('舞濱站（JR 京葉線）')
    expect(disney.summary).toContain('陸地走路約 7 分鐘')
    expect(disney.summary).toContain('海洋再轉迪士尼度假區線')
  })
})
