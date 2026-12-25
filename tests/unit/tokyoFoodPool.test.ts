import { describe, expect, it } from 'vitest'
import { getPlacesByCity } from '~/data/places'

const NEW_IDS = [
  // 早餐
  'tokyo-pelican-cafe', 'tokyo-february-cafe', 'tokyo-ginza-brazil',
  'tokyo-cafe-aaliya', 'tokyo-misojyu', 'tokyo-katsuo-shokudo',
  // 天婦羅・炸豬排・壽喜燒・烏龍麵
  'tokyo-funabashiya', 'tokyo-tempura-abe', 'tokyo-kogane-meguro',
  'tokyo-tonkatsu-jp', 'tokyo-tarekatsu', 'tokyo-marugo',
  'tokyo-yonekyu', 'tokyo-hachinoki', 'tokyo-imahan-honten',
  'tokyo-shabutatsu', 'tokyo-shinbori-udon', 'tokyo-yamacho-udon',
  // 甜點咖啡
  'tokyo-chavaty', 'tokyo-neel', 'tokyo-sucre-rie', 'tokyo-vinefru-ginza',
  'tokyo-le-cafe-v', 'tokyo-le-coin-vert', 'tokyo-kura-coffee',
  'tokyo-hatou', 'tokyo-mariage-freres'
]

describe('東京美食補池 2026-12-25', () => {
  const pool = getPlacesByCity('tokyo')

  it('27 家都在東京池、座標在東京範圍、已查證、都有最近車站', () => {
    expect(NEW_IDS).toHaveLength(27)
    for (const id of NEW_IDS) {
      const p = pool.find((x) => x.id === id)
      expect(p, id).toBeTruthy()
      expect(p!.lat, id).toBeGreaterThan(35.5)
      expect(p!.lat, id).toBeLessThan(35.85)
      expect(p!.lng, id).toBeGreaterThan(139.6)
      expect(p!.lng, id).toBeLessThan(139.85)
      expect(p!.checkedAt, id).toBe('2026-12-25')
      expect(p!.nearestStation, id).toBeTruthy()
      expect(p!.localAddress, id).toBeTruthy()
    }
  })

  it('早餐 6 家都標早餐且 10:30 前開門（生成器早餐守門）', () => {
    const breakfast = NEW_IDS.slice(0, 6)
    for (const id of breakfast) {
      const p = pool.find((x) => x.id === id)!
      expect(p.tags, id).toContain('早餐')
      expect(p.category, id).toBe('知名餐廳')
      const open = p.openHours.match(/(\d{2}):(\d{2})/)!
      expect(Number(open[1]) * 60 + Number(open[2]), id).toBeLessThanOrEqual(10 * 60 + 30)
    }
  })

  it('甜點咖啡歸景點、不掛正餐標籤', () => {
    for (const id of NEW_IDS.slice(18)) {
      const p = pool.find((x) => x.id === id)!
      expect(p.category, id).toBe('景點')
      expect(p.tags, id).not.toContain('午餐')
      expect(p.tags, id).not.toContain('晚餐')
    }
  })

  it('已歇業與停供早餐的不入池', () => {
    const names = pool.map((p) => p.name).join(' ')
    for (const gone of ['Dream Coffee', 'ドリームコーヒー', 'BOTTA', '茶珈堂', 'PATH']) {
      expect(names).not.toContain(gone)
    }
  })

  it('今半三家分開標明不混淆', () => {
    const honten = pool.find((x) => x.id === 'tokyo-imahan-honten')!
    expect(honten.summary).toContain('不同公司')
    expect(pool.find((x) => x.id === 'tokyo-asakusa-imahan')).toBeTruthy()
  })
})

describe('東京免預約 12 家補池 2026-12-25', () => {
  const pool = getPlacesByCity('tokyo')
  const mains = ['tokyo-roast-beef-ohno', 'tokyo-menchirashi', 'tokyo-asakusa-ushimitsu', 'tokyo-center-beef', 'tokyo-masuya-ikebukuro']
  const sweets = ['tokyo-sidewalk-stand', 'tokyo-shirotae', 'tokyo-jiichiro-kitte', 'tokyo-long-track-foods']

  it('新增 9 家都在池、已查證、有車站與地址', () => {
    for (const id of [...mains, ...sweets]) {
      const p = pool.find((x) => x.id === id)
      expect(p, id).toBeTruthy()
      expect(p!.checkedAt, id).toBe('2026-12-25')
      expect(p!.nearestStation, id).toBeTruthy()
      expect(p!.localAddress, id).toBeTruthy()
    }
  })

  it('正餐歸知名餐廳、甜點咖啡歸景點不掛正餐標籤', () => {
    for (const id of mains) expect(pool.find((x) => x.id === id)!.category, id).toBe('知名餐廳')
    for (const id of sweets) {
      const p = pool.find((x) => x.id === id)!
      expect(p.category, id).toBe('景點')
      expect(p.tags, id).not.toContain('午餐')
      expect(p.tags, id).not.toContain('晚餐')
    }
  })

  it('ます家只掛晚餐、鎌倉冰淇淋三明治有季節守門', () => {
    const masuya = pool.find((x) => x.id === 'tokyo-masuya-ikebukuro')!
    expect(masuya.tags).toContain('晚餐')
    expect(masuya.tags).not.toContain('午餐')
    expect(pool.find((x) => x.id === 'tokyo-long-track-foods')!.openMonths).toEqual([5, 6, 7, 8, 9, 10])
  })
})
