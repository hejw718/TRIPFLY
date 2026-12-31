import { describe, expect, it } from 'vitest'
import { buildNaverAndroidIntentUrl, buildNaverAppUrl, buildNaverPlaceUrl, buildPlaceMapLink } from '../../utils/placeMapLink'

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
  it('手機 App 圖釘：nmap://place 帶座標與 appname，名稱優先韓文', () => {
    const url = buildNaverAppUrl({ ...biff, localName: '비프광장' })
    expect(url).toContain('nmap://place?')
    expect(url).toContain('lat=35.09876')
    expect(url).toContain('lng=129.02898')
    expect(url).toContain(`name=${encodeURIComponent('비프광장')}`)
    expect(url).toContain(`appname=${encodeURIComponent('https://tripfly.pages.dev')}`)
    const link = buildPlaceMapLink(biff)
    expect(link?.appUrl).toContain('nmap://place?')
    expect(link?.url).toContain('https://map.naver.com/')
  })

  it('Android intent 帶網頁版 fallback', () => {
    const url = buildNaverAndroidIntentUrl(biff)
    expect(url).toContain('intent://place?')
    expect(url).toContain('#Intent;scheme=nmap;package=com.nhn.android.nmap;')
    expect(url).toContain(`S.browser_fallback_url=${encodeURIComponent('https://map.naver.com/p/?c=129.02898,35.09876,17,0,0,0,dh')}`)
  })

  it('日本站有當地名＋地址：用當地名＋地址查，不用中文括號名＋座標', () => {
    // 使用者 2026-12-28 實測：橋立大丸本店（海鮮丼）、志野松門（大原野菜午餐）舊連結查不到
    const daimaru = buildPlaceMapLink({
      name: '橋立大丸本店（海鮮丼）', country: '日本', lat: 35.5575, lng: 135.1838,
      localName: '橋立大丸本店', localAddress: '京都府宮津市文珠475',
    })
    expect(daimaru?.url).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('橋立大丸本店 京都府宮津市文珠475')}`,
    )
    const shoumon = buildPlaceMapLink({
      name: '志野松門（大原野菜午餐）', country: '日本', lat: 35.120513, lng: 135.830499,
      localName: '志野松門', localAddress: '京都府京都市左京区大原勝林院町109',
    })
    expect(shoumon?.url).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('志野松門 京都府京都市左京区大原勝林院町109')}`,
    )
  })

  it('日本站沒當地地址：去掉括號註記再加座標', () => {
    const link = buildPlaceMapLink({ name: '某拉麵（醬油）', country: '日本', lat: 35.0, lng: 135.7 })
    expect(link?.url).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('某拉麵 35,135.7')}`,
    )
    const noCoords = buildPlaceMapLink({ name: '某咖啡 (手沖)', country: '日本' })
    expect(noCoords?.url).toContain(encodeURIComponent('某咖啡'))
    expect(noCoords?.url).not.toContain(encodeURIComponent('手沖'))
  })

  it('日本站有當地名沒地址：用當地名＋座標查，不用中文名', () => {
    // 使用者 2026-12-31 實測：「小雞布丁 Piyorin 35.1702,136.883」Google Maps 找不到
    const link = buildPlaceMapLink({
      name: '小雞布丁 Piyorin', country: '日本', lat: 35.1702, lng: 136.883,
      localName: 'ぴよりんshop',
    })
    expect(link?.url).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('ぴよりんshop 35.1702,136.883')}`,
    )
    const withAddress = buildPlaceMapLink({
      name: '小雞布丁 Piyorin', country: '日本', lat: 35.1702, lng: 136.883,
      localName: 'ぴよりんshop',
      localAddress: '愛知県名古屋市中村区名駅1-1-4 JR名古屋駅 名古屋うまいもん通り広小路口',
    })
    expect(withAddress?.url).toContain(encodeURIComponent('ぴよりんshop 愛知県名古屋市中村区名駅1-1-4'))
  })

  it('沒座標不給 App 連結，退回網頁搜尋', () => {
    expect(buildNaverAppUrl({ name: '南浦參雞湯', country: '韓國' })).toBeNull()
    expect(buildNaverAndroidIntentUrl({ name: '南浦參雞湯', country: '韓國' })).toBeNull()
    expect(buildPlaceMapLink({ name: '南浦參雞湯', country: '韓國' })?.appUrl).toBeUndefined()
  })
})
