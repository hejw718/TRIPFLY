import { describe, expect, it } from 'vitest'
import { retitleForDestination } from '~/utils/tripTitle'

describe('retitleForDestination：改目的地時自動標題跟著換地名', () => {
  it('自動產生的標題換成新地名', () => {
    expect(retitleForDestination('12 月希臘 10 日行程', '希臘', '羅馬')).toBe('12 月羅馬 10 日行程')
    expect(retitleForDestination('4 月釜山 3 日客製路線', '釜山', '首爾')).toBe('4 月首爾 3 日客製路線')
  })

  it('使用者自己取的標題不動', () => {
    expect(retitleForDestination('爸媽的希臘蜜月', '希臘', '羅馬')).toBe('爸媽的希臘蜜月')
    expect(retitleForDestination('我的新行程', '釜山', '羅馬')).toBe('我的新行程')
  })

  it('標題裡的地名和舊目的地對不上時不動（使用者改過）', () => {
    expect(retitleForDestination('12 月雅典 10 日行程', '希臘', '羅馬')).toBe('12 月雅典 10 日行程')
  })

  it('新地名空白時不動', () => {
    expect(retitleForDestination('12 月希臘 10 日行程', '希臘', ' ')).toBe('12 月希臘 10 日行程')
  })
})
