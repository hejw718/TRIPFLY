import { describe, expect, it } from 'vitest'
import { buildNaverPlaceUrl, buildPlaceMapLink } from '../../utils/placeMapLink'

// 釜山真實站點座標（2026-12-17 實走行程）
const biff = { name: 'BIFF 廣場', country: '韓國', lat: 35.09876, lng: 129.02898 }

describe('韓國站點 Naver 連結（座標定位，不用中文名搜尋）', () => {
  it('有座標沒韓文名：開座標中心，不搜中文名', () => {
    const link = buildPlaceMapLink(biff)
    expect(link?.label).toBe('Naver Map')
    expect(link?.url).toBe('https://map.naver.com/p/?c=129.02898,35.09876,17,0,0,0,dh')
    expect(link?.url).not.toContain(encodeURIComponent('BIFF 廣場'))
  })

  it('有座標＋韓文名：搜韓文名並釘座標中心', () => {
    const url = buildNaverPlaceUrl({ ...biff, localName: '비프광장' })
    expect(url).toBe(
      `https://map.naver.com/p/search/${encodeURIComponent('비프광장')}?c=129.02898,35.09876,17,0,0,0,dh`,
    )
  })

  it('沒座標有韓文名：搜韓文名', () => {
    const url = buildNaverPlaceUrl({ name: '樂天免稅店', country: '韓國', localName: '롯데면세점 부산점' })
    expect(url).toBe(`https://map.naver.com/p/search/${encodeURIComponent('롯데면세점 부산점')}`)
  })

  it('沒座標沒韓文名：退回名稱搜尋', () => {
    const url = buildNaverPlaceUrl({ name: '南浦參雞湯', country: '韓國' })
    expect(url).toBe(`https://map.naver.com/p/search/${encodeURIComponent('南浦參雞湯')}`)
  })

  it('國家欄位缺失但座標在韓國：仍用 Naver 座標連結', () => {
    const link = buildPlaceMapLink({ name: '樂天超市光復店', lat: 35.09769, lng: 129.03617 })
    expect(link?.url).toBe('https://map.naver.com/p/?c=129.03617,35.09769,17,0,0,0,dh')
  })

  it('非韓國不變：Google Maps 搜尋', () => {
    const link = buildPlaceMapLink({ name: '大阪城', country: '日本', lat: 34.6873, lng: 135.5262 })
    expect(link?.label).toBe('Google Maps')
    expect(link?.url).toContain('google.com/maps/search')
  })

  it('佔位站名不給連結', () => {
    expect(buildPlaceMapLink({ name: '自訂站點', country: '韓國', lat: 35.1, lng: 129.03 })).toBeNull()
  })
})
