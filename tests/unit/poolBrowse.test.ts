import { describe, expect, it } from 'vitest'
import {
  allPoolPlaces,
  filterPool,
  isPoolSnack,
  parsePoolKind,
  poolCities,
  poolRegionCounts,
  poolRegionId,
  poolRegionsFor,
  resolvePoolSlug,
  stayLabel, poolKindCounts, poolBadgeLabel } from '~/utils/poolBrowse'

const ALL = allPoolPlaces()

describe('poolBrowse', () => {
  it('每個城市都有 slug、站數與餐廳數，依站數排序', () => {
    const cities = poolCities(ALL)
    expect(cities.length).toBeGreaterThan(10)
    for (const c of cities) {
      expect(c.slug, c.cityName).toMatch(/^[a-z0-9-]+$/)
      expect(c.total).toBeGreaterThan(0)
      expect(c.restaurants).toBeLessThanOrEqual(c.total)
      expect(c.checked).toBeLessThanOrEqual(c.total)
    }
    const totals = cities.map((c) => c.total)
    expect([...totals].sort((a, b) => b - a)).toEqual(totals)
    // 推薦池城市用英文 slug，不再是 ?city=橫濱
    expect(cities.find((c) => c.cityName === '橫濱')?.slug).toBe('yokohama')
    expect(cities.find((c) => c.cityName === '名古屋・犬山')?.slug).toBe('nagoya')
  })

  it('清單不出現機場車站，正餐、點心、景點三邊互斥，加起來等於總數', () => {
    // 機場是進出的點不是「想去哪」的候選，清單頁整類拿掉（資料保留給生成）
    expect(ALL.every((p) => p.category !== '交通樞紐')).toBe(true)
    const city = poolCities(ALL)[0]
    const of = (kind: 'meal' | 'snack' | 'spot') =>
      filterPool(ALL, { slug: city.slug, kind, query: '' })
    const [meals, snacks, spots] = (['meal', 'snack', 'spot'] as const).map(of)
    expect(meals.every((p) => p.category === '知名餐廳')).toBe(true)
    expect(snacks.every((p) => p.category !== '知名餐廳' && isPoolSnack(p))).toBe(true)
    expect(spots.every((p) => p.category !== '知名餐廳' && !isPoolSnack(p))).toBe(true)
    // 一個地點只會落在一邊，不重複也不漏
    expect(meals.length + snacks.length + spots.length).toBe(city.total)
    expect(meals.length).toBe(city.restaurants)
    expect(snacks.length).toBe(city.snacks)
  })

  it('膠囊上的數字跟實際篩出來的一致', () => {
    for (const city of poolCities(ALL).slice(0, 5)) {
      const counts = poolKindCounts(ALL, city.slug)
      expect(counts.all).toBe(city.total)
      for (const kind of ['spot', 'meal', 'snack'] as const) {
        expect(counts[kind]).toBe(filterPool(ALL, { slug: city.slug, kind, query: '' }).length)
      }
    }
  })

  it('搜尋比對名稱、標籤與車站，最新查證排序', () => {
    const rows = filterPool(ALL, { slug: 'busan', kind: 'all', query: '豬肉湯飯', newestFirst: true })
    expect(rows.length).toBeGreaterThan(0)
    const dates = rows.map((p) => p.checkedAt || '')
    expect([...dates].sort().reverse()).toEqual(dates)
    // 卡片上看得到的車站要搜得到（港未來站）
    const byStation = filterPool(ALL, { slug: 'yokohama', kind: 'all', query: '港未來' })
    expect(byStation.length).toBeGreaterThan(0)
    expect(byStation.every((p) => p.poolSlug === 'yokohama')).toBe(true)
  })

  it('六城地區篩選：每區計數加起來等於全城，不重複不漏', () => {
    for (const slug of ['kansai', 'tokyo', 'hokkaido', 'seoul', 'shikoku', 'okinawa']) {
      const regions = poolRegionsFor(slug)
      expect(regions.length, slug).toBeGreaterThan(1)
      const counts = poolRegionCounts(ALL, slug)
      const total = ALL.filter((p) => p.poolSlug === slug).length
      expect(counts.all, slug).toBe(total)
      expect(regions.reduce((sum, r) => sum + counts[r.id], 0), slug).toBe(total)
      for (const r of regions) {
        expect(counts[r.id], `${slug}/${r.label}`).toBeGreaterThan(0)
        expect(
          filterPool(ALL, { slug, kind: 'all', query: '', region: r.id }).length,
          `${slug}/${r.label}`
        ).toBe(counts[r.id])
      }
    }
    // 單一聚落不分區
    expect(poolRegionsFor('busan')).toEqual([])
    expect(poolRegionsFor('jeju')).toEqual([])
  })

  it('地區歸屬對得上地名，分類可疊加', () => {
    const regionOf = (id: string) => poolRegionId(ALL.find((p) => p.id === id)!)
    expect(regionOf('kansai-arima-onsen')).toBe('kobe-arima')
    expect(regionOf('kansai-nara-park')).toBe('nara')
    expect(regionOf('kansai-byodoin')).toBe('uji')
    expect(regionOf('kansai-kiyomizu')).toBe('kyoto')
    expect(regionOf('kansai-osaka-castle')).toBe('osaka')
    // 京都的正餐：地區＋分類疊加，數字跟膠囊一致
    const kyotoMeals = filterPool(ALL, { slug: 'kansai', kind: 'meal', query: '', region: 'kyoto' })
    expect(kyotoMeals.length).toBeGreaterThan(0)
    expect(kyotoMeals.every((p) => poolRegionId(p) === 'kyoto' && p.category === '知名餐廳')).toBe(true)
    expect(poolKindCounts(ALL, 'kansai', 'kyoto').meal).toBe(kyotoMeals.length)
    expect(poolRegionCounts(ALL, 'kansai', 'meal').kyoto).toBe(kyotoMeals.length)
  })

  it('舊網址 city 參數轉 slug', () => {
    expect(resolvePoolSlug(ALL, '橫濱')).toBe('yokohama')
    expect(resolvePoolSlug(ALL, 'tokyo')).toBe('tokyo')
    expect(resolvePoolSlug(ALL, '犬山')).toBe('nagoya')
    expect(resolvePoolSlug(ALL, '不存在的城市')).toBeNull()
  })
})

describe('點心與正餐分開', () => {
  const meal = { category: '知名餐廳', tags: ['午餐', '晚餐', '拉麵'] }
  const snack = { category: '景點', tags: ['淺草', '甜點', '抹茶'] }
  const street = { category: '景點', tags: ['淺草', '小吃', '排隊名店'] }
  const cafe = { category: '景點', tags: ['咖啡', '甜點', '澀谷'] }
  const spot = { category: '景點', tags: ['必訪', '寺廟'] }

  // 資料裡甜點、小吃、咖啡店本來都歸在「景點」，
  // 找景點的人被淹掉、找吃的人又掃不到。
  it('甜點／小吃／咖啡算點心，正餐和真景點都不算', () => {
    expect(isPoolSnack(snack)).toBe(true)
    expect(isPoolSnack(street)).toBe(true)
    expect(isPoolSnack(cafe)).toBe(true)
    expect(isPoolSnack(meal)).toBe(false)
    expect(isPoolSnack(spot)).toBe(false)
  })

  it('街區／真景點帶咖啡標籤不是點心店（COEX 星空圖書館曾被標成點心咖啡）', () => {
    expect(isPoolSnack({ category: '美食商圈', tags: ['購物', '咖啡', '散步'] })).toBe(false)
    expect(isPoolSnack({ category: '海景散步', tags: ['海景', '散步', '咖啡'] })).toBe(false)
    for (const id of ['seoul-starfield-library', 'seoul-ikseon', 'busan-huinnyeoul']) {
      const place = ALL.find((p) => p.id === id)!
      expect(place, id).toBeTruthy()
      expect(isPoolSnack(place), id).toBe(false)
      expect(poolBadgeLabel(place), id).not.toContain('點心咖啡')
    }
  })

  it('知名餐廳就算帶甜點標籤也算正餐，不會兩邊都出現', () => {
    expect(isPoolSnack({ category: '知名餐廳', tags: ['甜點'] })).toBe(false)
  })

  it('舊網址的 ?kind=restaurant 還是對應到正餐', () => {
    expect(parsePoolKind('restaurant')).toBe('meal')
    expect(parsePoolKind('meal')).toBe('meal')
    expect(parsePoolKind('snack')).toBe('snack')
    expect(parsePoolKind('spot')).toBe('spot')
    // 交通樞紐分類已拿掉，舊連結退回全部，不要壞掉
    expect(parsePoolKind('transit')).toBe('all')
    expect(parsePoolKind('亂寫')).toBe('all')
    expect(parsePoolKind(undefined)).toBe('all')
  })
})

describe('首爾市區子分區與資料完整性', () => {
  it('首爾市區子分區每區 5–25 個、無一區超過 30、不重複不漏', () => {
    const regions = poolRegionsFor('seoul')
    const counts = poolRegionCounts(ALL, 'seoul')
    expect(regions.length).toBeGreaterThanOrEqual(7)
    for (const r of regions) {
      expect(counts[r.id], r.label).toBeGreaterThanOrEqual(5)
      expect(counts[r.id], r.label).toBeLessThanOrEqual(25)
    }
  })

  it('首爾清單所有地點皆有最近車站，且全韓國無「水仁盆唐線」缺中點寫法', () => {
    const seoulPlaces = ALL.filter((p) => p.poolSlug === 'seoul')
    const missing = seoulPlaces.filter((p) => !p.nearestStation?.trim()).map((p) => p.name)
    expect(missing).toEqual([])
    const koreaPlaces = ALL.filter((p) => p.country === '韓國')
    const badLine = koreaPlaces
      .filter((p) => (p.nearestStation || '').includes('水仁盆唐線'))
      .map((p) => p.name)
    expect(badLine).toEqual([])
  })

  it('分類修正：勳勳糖餅與鄭智英咖啡歸點心咖啡，都市吧歸正餐，Thanks Oat 不歸咖啡，徽章無重複字', () => {
    const byId = (id: string) => ALL.find((p) => p.id === id)!
    expect(isPoolSnack(byId('seoul-hoonhoon-hotteok'))).toBe(true)
    expect(isPoolSnack(byId('seoul-suwon-jungjiyoung-coffee'))).toBe(true)
    expect(byId('seoul-dosibar').category).toBe('知名餐廳')
    expect(poolBadgeLabel(byId('seoul-thanks-oat'))).not.toContain('咖啡')
    for (const p of ALL.filter((x) => x.poolSlug === 'seoul')) {
      const badge = poolBadgeLabel(p)
      expect(badge, p.name).not.toContain('點心咖啡・咖啡')
      expect(badge, p.name).not.toContain('點心咖啡・甜點')
    }
  })
})

describe('停留時間標籤', () => {
  it('未滿一小時寫分鐘，以上與 formatDurationZh 一致（無小數小時）', () => {
    expect(stayLabel(20)).toBe('20 分鐘')
    expect(stayLabel(45)).toBe('45 分鐘')
    expect(stayLabel(60)).toBe('1小時')
    expect(stayLabel(75)).toBe('1小時15分')
    expect(stayLabel(90)).toBe('1小時30分')
    expect(stayLabel(240)).toBe('4小時')
    expect(stayLabel(450)).toBe('7小時30分')
  })

  it('沒有或不合理的值回空字串，畫面那列就不顯示', () => {
    expect(stayLabel(0)).toBe('')
    expect(stayLabel(undefined)).toBe('')
    expect(stayLabel(-30)).toBe('')
  })
})

describe('卡片上的營業時間短版', () => {
  it('一長串只留第一段時間，不截斷成半句話', async () => {
    const { poolHoursShort } = await import('~/utils/poolBrowse')
    expect(poolHoursShort('境內全天開放；本堂 06:00–17:00（查證）')).toBe('06:00–17:00')
    expect(poolHoursShort('11:30 - 13:30／16:30 - 21:00（週三公休）')).toBe('11:30–13:30')
    expect(poolHoursShort('24 小時營業')).toBe('24 小時')
    expect(poolHoursShort('全天開放')).toBe('全天開放')
    expect(poolHoursShort('各店不同')).toBe('')
    expect(poolHoursShort('')).toBe('')
    expect(poolHoursShort(undefined)).toBe('')
  })
})

describe('搜尋時膠囊數字與實際清單一致', () => {
  it('搜尋關鍵字與料理細項會同步縮減分類、細項與地區膠囊數字，不出現有數字沒店家', async () => {
    const { poolSubKindOptions } = await import('~/utils/poolBrowse')
    const q = '湯咖哩'
    const kinds = poolKindCounts(ALL, 'hokkaido', 'all', q)
    const filteredAll = filterPool(ALL, { slug: 'hokkaido', kind: 'all', query: q })
    const filteredMeal = filterPool(ALL, { slug: 'hokkaido', kind: 'meal', query: q })
    expect(kinds.all).toBe(filteredAll.length)
    expect(kinds.meal).toBe(filteredMeal.length)

    const regionWithBreakfast = poolRegionCounts(ALL, 'hokkaido', 'meal', '', 'breakfast', q)
    const filteredBreakfast = filterPool(ALL, {
      slug: 'hokkaido',
      kind: 'meal',
      subKind: 'breakfast',
      query: q
    })
    expect(regionWithBreakfast.all).toBe(filteredBreakfast.length)

    const subs = poolSubKindOptions(ALL, 'hokkaido', 'meal', 'all', q, 'breakfast')
    const breakfastOpt = subs.find((s) => s.id === 'breakfast')
    expect(breakfastOpt?.count).toBe(filteredBreakfast.length)
  })
})
