import { describe, expect, it } from 'vitest'
import { getRecommendedPlacesForDestination } from '~/data/recommendedPlaces'

const NEW_IDS = [
  'kyushu-nakasu-yatai', 'kyushu-kawabata', 'kyushu-fukuoka-art-museum',
  'kyushu-momochi', 'kyushu-hakozaki', 'kyushu-uminonakamichi',
  'kyushu-yanagawa', 'kyushu-itoshima-oyster', 'kyushu-futamigaura',
  'kyushu-miyajidake'
]

describe('福岡補池 2026-12-23', () => {
  const pool = getRecommendedPlacesForDestination('kansai', '福岡')
  it('新站都在福岡池、座標合理、已查證', () => {
    for (const id of NEW_IDS) {
      const p = pool.find((x) => x.id === id)
      expect(p, id).toBeTruthy()
      expect(p!.lat).toBeGreaterThan(33)
      expect(p!.lat).toBeLessThan(34)
      expect(p!.lng).toBeGreaterThan(130)
      expect(p!.lng).toBeLessThan(131)
      expect(p!.checkedAt).toBe('2026-12-23')
      expect(p!.openHours).not.toBe('依官方公告')
    }
  })
  it('既有五站不重複', () => {
    const ids = pool.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ['kyushu-dazaifu', 'kyushu-ohori-park', 'kyushu-canal-city', 'kyushu-fukuoka-tower', 'kyushu-kushida-shrine']) {
      expect(ids.filter((x) => x === id)).toHaveLength(1)
    }
  })
  it('2026-12-27 美食紀錄 7 家入池、點心不當正餐', () => {
    const ids = ['kyushu-saigonoitteki', 'kyushu-komeraku-hakata', 'kyushu-nikuichi-hakata', 'kyushu-im-donut-tenjin', 'kyushu-hachibei-hakata', 'kyushu-tyson-hakata', 'kyushu-teradaya-dazaifu']
    for (const id of ids) {
      const p = pool.find((x) => x.id === id)
      expect(p, id).toBeTruthy()
      expect(p!.checkedAt).toBe('2026-12-27')
      expect(p!.nearestStation).toBeTruthy()
      expect(p!.openHours).not.toBe('依官方公告')
    }
    expect(pool.find((p) => p.id === 'kyushu-im-donut-tenjin')!.category).toBe('景點')
    expect(pool.find((p) => p.id === 'kyushu-teradaya-dazaifu')!.category).toBe('景點')
    expect(pool.find((p) => p.id === 'kyushu-nikuichi-hakata')!.tips).toContain('TableCheck')
  })
  it('2026-12-27 追加美食入池、點心歸景點、由布院不混市區', () => {
    const ids = ['kyushu-itookashi','kyushu-sushikin','kyushu-kanetora-tenjin','kyushu-torimabushi','kyushu-tsuboya-nakasu','kyushu-bread-espresso-hakata','kyushu-sansui-coffee','kyushu-mignon-hakata','kyushu-little-stand-daimyo','kyushu-and-locals-ohori','kyushu-fuk-coffee','kyushu-jiichiro-hakata','kyushu-umeyama-teppei','kyushu-genki-ippai','kyushu-daitoen-gion','kyushu-tenzan-dazaifu','kyushu-oigen-dazaifu','kyushu-kawaya-gion','kyushu-menya-ishii','kyushu-shinshin-tenjin','kyushu-dacomecca','kyushu-shokudo-owan','kyushu-kisuimaru-nakasu','kyushu-bikkuritei-akasaka','kyushu-yamaya-zen']
    for (const id of ids) {
      const p = pool.find((x) => x.id === id)
      expect(p, id).toBeTruthy()
      expect(p!.checkedAt).toBe('2026-12-27')
      expect(p!.nearestStation).toBeTruthy()
      expect(p!.tips).toContain('\n')
    }
    for (const id of ['kyushu-mignon-hakata','kyushu-fuk-coffee','kyushu-dacomecca','kyushu-tenzan-dazaifu']) {
      expect(pool.find((p) => p.id === id)!.category).toBe('景點')
    }
    expect(pool.find((p) => p.id === 'kyushu-fuk-coffee')!.tips).toContain('CHAI LATTE不要點')
    expect(pool.some((p) => p.id === 'kyushu-cucuchi-yufuin')).toBe(false)
    const yufuin = getRecommendedPlacesForDestination('kansai', '由布院')
    expect(yufuin.some((p) => p.id === 'kyushu-cucuchi-yufuin')).toBe(true)
    expect(yufuin.some((p) => p.id === 'kyushu-telato-yufuin')).toBe(true)
  })
  it('2026-12-28 第二批入池、心得併入、由布院不混市區', () => {
    const ids = ['kyushu-espresso-hakata','kyushu-tateru-hakata','kyushu-nikuichi-yakuin','kyushu-fullfull-tenjin','kyushu-dondon-haruyoshi','kyushu-hanamidori-hakata']
    for (const id of ids) {
      const p = pool.find((x) => x.id === id)
      expect(p, id).toBeTruthy()
      expect(p!.checkedAt).toBe('2026-12-28')
      expect(p!.nearestStation).toBeTruthy()
      expect(p!.tips).toContain('\n')
      expect(p!.summary).not.toMatch(/我想|我都|我會/)
    }
    expect(pool.find((p) => p.id === 'kyushu-fullfull-tenjin')!.category).toBe('景點')
    expect(pool.find((p) => p.id === 'kyushu-kanetora-tenjin')!.tips).toContain('下午四點')
    expect(pool.find((p) => p.id === 'kyushu-menya-ishii')!.tips).toContain('炸蝦才是本體')
    expect(pool.find((p) => p.id === 'kyushu-itookashi')!.tips).toContain('生魚片')
    expect(pool.some((p) => p.id === 'kyushu-mabushi-shin-yufuin')).toBe(false)
    const yufuin = getRecommendedPlacesForDestination('kansai', '由布院')
    expect(yufuin.some((p) => p.id === 'kyushu-kichigo-yufuin')).toBe(true)
    expect(yufuin.some((p) => p.id === 'kyushu-mabushi-shin-yufuin')).toBe(true)
  })
  it('牡蠣小屋只在冬季月份、屋台傍晚', () => {
    expect(pool.find((p) => p.id === 'kyushu-itoshima-oyster')!.openMonths).toEqual([10, 11, 12, 1, 2, 3, 4])
    expect(pool.find((p) => p.id === 'kyushu-nakasu-yatai')!.bestTime).toBe('evening')
  })
})
