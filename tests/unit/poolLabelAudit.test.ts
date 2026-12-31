import { describe, expect, it } from 'vitest'
import { allPoolPlaces, isPoolSnack, poolBadgeLabel } from '~/utils/poolBrowse'
import { stopStickerUrl } from '~/utils/stopSticker'
import { PLACE_PHOTOS } from '~/data/placePhotos'
import { PLACES } from '~/data/places'
import { getRecommendedPoolPlaces } from '~/data/recommendedPlaces'

const ALL = allPoolPlaces()
const byId = (id: string) => ALL.find((p) => p.id === id)!

describe('清單卡分類標籤全站盤點（2026-12-27）', () => {
  it('景點被 tags 誤標點心咖啡的案例都回到景點', () => {
    // 星空圖書館、海灘、寺廟、市場、商圈：tags 有咖啡／小吃，但不是一家店
    for (const id of [
      'seoul-starfield-library',
      'busan-gwangalli',
      'tokyo-asakusa',
      'kansai-kuromon',
      'seoul-seongsu',
      'okinawa-senagajima',
      'jeju-woljeong',
      'busan-huinnyeoul',
      'seoul-ikseon',
      'kansai-nankinmachi',
      'hokkaido-shiroi-koibito',
      'yokohama-motomachi'
    ]) {
      const p = byId(id)
      expect(isPoolSnack(p), `${id} ${p.name}`).toBe(false)
      expect(poolBadgeLabel(p), `${id} ${p.name}`).not.toContain('點心咖啡')
    }
  })

  it('真的甜點／咖啡小店還是點心咖啡', () => {
    for (const id of ['tokyo-suzukien', 'kansai-arabica-arashiyama', 'tokyo-asakusa-menchi', 'okinawa-blueseal-av']) {
      const p = byId(id)
      expect(isPoolSnack(p), `${id} ${p.name}`).toBe(true)
      expect(poolBadgeLabel(p)).toMatch(/^(點心咖啡|點心・|咖啡|甜點|小吃)/)
    }
  })

  it('全站點心判定只出現在 category=景點 的店家', () => {
    for (const p of ALL.filter(isPoolSnack)) {
      expect(p.category, `${p.id} ${p.name}`).toBe('景點')
    }
  })

  it('徽章細項不用場景標籤與地名充數', () => {
    for (const p of ALL) {
      const badge = poolBadgeLabel(p)
      expect(badge, `${p.id} ${p.name}`).not.toMatch(/・(雨天室內|一人友善|長輩好走|推車友善|必訪)$/)
    }
    // 咖啡／甜點／小吃本身已清楚，不重複冠上「點心咖啡・」
    expect(poolBadgeLabel(byId('tokyo-suzukien'))).toBe('甜點')
  })

  it('貼紙不被 tags 的咖啡誤配', () => {
    const library = byId('seoul-starfield-library')
    expect(stopStickerUrl({ displayName: library.name, place: library }) || '').not.toContain('coffee')
    const cafe = byId('kansai-arabica-arashiyama')
    expect(stopStickerUrl({ displayName: cafe.name, place: cafe })).toContain('coffee')
  })

  it('照片 id 都對得到地點，覆蓋率不倒退', () => {
    // 照片 id 對全部地點資料（機場已不進清單，但照片對照留著無害）
    const ids = new Set([...PLACES, ...getRecommendedPoolPlaces()].map((p) => p.id))
    for (const id of Object.keys(PLACE_PHOTOS)) expect(ids.has(id), id).toBe(true)
    const nonRestaurant = ALL.filter((p) => p.category !== '知名餐廳')
    const covered = nonRestaurant.filter((p) => PLACE_PHOTOS[p.id]).length
    // 2026-12-27 補圖前 231/468；補圖後只准往上
    expect(covered).toBeGreaterThan(300)
  })
})
