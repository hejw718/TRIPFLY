import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { stopStickerUrl } from '../../utils/stopSticker'

describe('stopStickerUrl 貼紙手帳配圖', () => {
  it('機場／住宿優先', () => {
    expect(stopStickerUrl({ displayName: '金海國際機場', isAirport: true })).toBe('/illustrations/stickers/airplane.webp?v=2')
    expect(stopStickerUrl({ displayName: '某飯店', isHotel: true })).toBe('/illustrations/stickers/hotel.webp?v=2')
  })
  it('依名稱關鍵字配圖', () => {
    expect(stopStickerUrl({ displayName: '釜山樂天世界' })).toContain('theme-park')
    expect(stopStickerUrl({ displayName: '本錢豬肉湯飯' })).toContain('pork-soup')
    expect(stopStickerUrl({ displayName: '海雲台草梁小愛冷麵' })).toContain('cold-noodle')
    expect(stopStickerUrl({ displayName: '西面商圈與地下街' })).toContain('shopping')
    expect(stopStickerUrl({ displayName: '一蘭拉麵' })).toContain('ramen')
    expect(stopStickerUrl({ displayName: '松島纜車' })).toContain('cable-car')
  })
  it('COEX 星空圖書館不是咖啡店，不配咖啡貼紙', () => {
    const url = stopStickerUrl({
      displayName: 'COEX 星空圖書館',
      place: { name: 'COEX 星空圖書館', category: '景點', tags: ['地標', '雨天室內'] },
    })
    expect(url || '').not.toContain('coffee')
  })
  it('餐廳配不到種類用市場圖，其他配不到不顯示', () => {
    expect(stopStickerUrl({ displayName: '某食堂', place: { category: '知名餐廳' } })).toContain('market')
    expect(stopStickerUrl({ displayName: '不知名小地方' })).toBeNull()
  })
  it('配到的貼圖檔案都存在', () => {
    const names = ['金海國際機場', '釜山樂天世界', '本錢豬肉湯飯', '西面商圈', '一蘭拉麵', '松島纜車', '廣藏市場', '某咖啡', '大阪城', '道後溫泉', '美麗海水族館', '伏見稻荷大社']
    for (const n of names) {
      const url = stopStickerUrl({ displayName: n })
      expect(url, n).toBeTruthy()
      expect(existsSync(join(process.cwd(), 'public', url!.split('?')[0])), url!).toBe(true)
    }
    expect(stopStickerUrl({ displayName: '壽司大（豐洲市場）' })).toContain('sushi')
  })
})
