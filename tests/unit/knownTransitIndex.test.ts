import { describe, expect, it } from 'vitest'
import { findKnownTransitSegment, KNOWN_TRANSIT_SEGMENTS } from '~/data/knownTransit'
import { getPlaceById } from '~/data/places'
import { getRecommendedPlaceById } from '~/data/recommendedPlaces'
import { resolveSegmentDisplay } from '~/utils/segmentDisplay'
import { makePlace } from './fixtures'
import { estimateTravelMinutes, specificTransitLabel } from '~/utils/routeMath'

// 查表改用索引加速自動生成：結果要跟以前逐筆 find 一模一樣（雙向、同一對取第一筆）
describe('常見路段查表索引', () => {
  const linear = (a: string, b: string) =>
    KNOWN_TRANSIT_SEGMENTS.find((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a))
  it('每一段正反方向都查得到、跟逐筆搜尋同一筆', () => {
    for (const e of KNOWN_TRANSIT_SEGMENTS) {
      expect(findKnownTransitSegment(e.a, e.b)).toBe(linear(e.a, e.b))
      expect(findKnownTransitSegment(e.b, e.a)).toBe(linear(e.b, e.a))
    }
  })
  it('沒有的路段回 undefined', () => {
    expect(findKnownTransitSegment('busan-seomyeon', 'tokyo-asakusa-xx')).toBeUndefined()
  })
})

// 近郊日回程（2026-12-23 回報）：姬路站前午餐 → 難波晚餐，時間有查到表、標題卻只寫「大眾運輸」
describe('近郊路段線路名', () => {
  const p = (id: string) => getPlaceById(id)!
  it.each([
    ['kansai-himeji-yamayoshi', 'kansai-chibo', '姬路'],
    ['kansai-chibo', 'kansai-himeji-yamayoshi', '姬路'],
    ['kansai-arima-sojiro', 'kansai-chibo', '有馬溫泉'],
    ['tokyo-fuji-houtou-fudou', 'tokyo-ueno', '河口湖'],
  ])('%s ↔ %s 寫出線路名、不寫方向', (from, to, keyword) => {
    const est = estimateTravelMinutes(p(from), p(to))
    expect(est.modeLabel).toContain(keyword)
    expect(est.modeLabel).toContain('⇄')
    expect(est.isVerified).toBe(true)
  })
  it('沒設範圍的一般路段照舊：離端點超過 0.6km 不借線路名', () => {
    const e = KNOWN_TRANSIT_SEGMENTS.find((x) => x.a === 'tokyo-ueno' && x.b === 'tokyo-asakusa')!
    expect(e.nameRadiusKm).toBeUndefined()
  })
})

// 2026-12-23 回報：選大眾運輸卻看到「社區小巴 / 計程車」，等於沒講要搭什麼；
// Excel 匯出看到「計程車」三個字還會把整段標成計程車。計程車是另一種交通方式，不寫進大眾運輸線路名
describe('大眾運輸線路名不混計程車', () => {
  it('常見路段表的大眾運輸線路名都不含計程車', () => {
    const bad = KNOWN_TRANSIT_SEGMENTS.filter((e) => e.transitLine.includes('計程車')).map((e) => `${e.a}→${e.b}`)
    expect(bad).toEqual([])
  })
  it('甘川洞 → 南浦洞（大眾運輸）講出實際搭法', () => {
    const est = estimateTravelMinutes(getPlaceById('busan-gamcheon')!, getPlaceById('busan-nampo')!)
    expect(est.modeLabel).not.toContain('計程車')
    expect(est.modeLabel).toContain('社區小巴')
  })
})

// 2026-12-23 福岡攻略截圖：糸島三段全寫「大眾運輸 1小時30分」，誰知道怎麼移動。
// 福岡站點在自訂城市推薦池（kyushu-*），路段表端點要查得到座標才借得到線路名。
describe('福岡已知路線線路名', () => {
  const rec = (id: string) => {
    const seed = getRecommendedPlaceById(id)!
    return { ...seed, cityId: 'busan' as const, country: '日本' }
  }
  it('博多住宿 → 櫻井神社（自訂站）寫出博多巴士總站直達巴士', () => {
    const hotel = makePlace('custom-toyoko-hakata', 33.5895, 130.4205, { name: '住宿：東橫INN 博多口站前' })
    const shrine = makePlace('custom-sakurai-shrine', 33.6282, 130.192, { name: '櫻井神社' })
    const est = estimateTravelMinutes(hotel, shrine)
    expect(est.modeLabel).toContain('直達巴士')
    expect(est.modeLabel).toContain('博多巴士總站')
    expect(est.modeLabel).not.toBe('大眾運輸')
  })
  it('牡蠣小屋 → 二見浦寫出昭和巴士轉乘，上下車站是巴士站', () => {
    const seg = resolveSegmentDisplay({
      from: rec('kyushu-itoshima-oyster'),
      to: rec('kyushu-futamigaura'),
      dayTransportMode: 'transit'
    })
    expect(seg.modeLabel).toContain('昭和巴士')
    expect(seg.stationText).toContain('岐志巴士站上車')
    expect(seg.stationText).toContain('二見浦・月與太陽糸島茶房前巴士站下車')
  })
  it('博多 → 太宰府寫出旅人直達巴士與乘車處', () => {
    const est = estimateTravelMinutes(rec('kyushu-canal-city'), rec('kyushu-dazaifu'))
    expect(est.modeLabel).toContain('旅人')
    expect(est.modeLabel).toContain('博多巴士總站')
    expect(est.isVerified).toBe(true)
  })
  it('沒有已知路線的路段才退回大眾運輸泛稱', () => {
    const a = makePlace('custom-nowhere-a', 33.59, 130.42, { name: '某處' })
    const b = makePlace('custom-nowhere-b', 33.65, 130.3, { name: '另一處' })
    expect(estimateTravelMinutes(a, b).modeLabel).toBe('大眾運輸')
  })
})

describe('公開快照泛稱標籤補具體搭法', () => {
  it('存的是大眾運輸、有已知路線就換具體線路名', () => {
    const hotel = makePlace('custom-toyoko-hakata2', 33.5895, 130.4205, { name: '住宿：東橫INN 博多口站前' })
    const shrine = makePlace('custom-sakurai-shrine2', 33.6282, 130.192, { name: '櫻井神社' })
    expect(specificTransitLabel(hotel, shrine, '大眾運輸')).toContain('直達巴士')
  })
  it('存的已是具體線路名就不動；沒已知路線保留泛稱', () => {
    const a = makePlace('custom-nowhere-c', 33.59, 130.42, { name: '某處' })
    const b = makePlace('custom-nowhere-d', 33.65, 130.3, { name: '另一處' })
    expect(specificTransitLabel(a, b, '昭和巴士')).toBe('昭和巴士')
    expect(specificTransitLabel(a, b, '大眾運輸')).toBe('大眾運輸')
  })
})


// 2026-12-23 福岡 Day3 首尾段仍泛稱：住宿站座標 0,0 未定位、晚餐是博多餐廳自訂站。
// 用公開快照實際座標驗：首段靠名稱認博多端點，尾段借博多端點反向也要寫具體搭法。
describe('福岡 Day3 首尾段（公開快照實際站）', () => {
  const rec = (id: string) => {
    const seed = getRecommendedPlaceById(id)!
    return { ...seed, cityId: 'busan' as const, country: '日本' }
  }
  it('未定位住宿 東橫INN 博多口站前（0,0）→ 櫻井神社寫直達巴士', () => {
    const hotel = makePlace('stop-hotel-unlocated', 0, 0, { name: '住宿：東橫INN 博多口站前' })
    const shrine = makePlace('stop-sakurai-shrine', 33.6282, 130.192, { name: '櫻井神社' })
    expect(specificTransitLabel(hotel, shrine, '大眾運輸')).toBe('博多巴士總站⇄糸島直達巴士')
    expect(estimateTravelMinutes(hotel, shrine).isVerified).toBe(true)
  })
  it('櫻井二見浦 → 博多もつ鍋（餐廳自訂站）寫直達巴士', () => {
    const dinner = makePlace('meal-dinner-free-d3', 33.5928, 130.4055, { name: '晚餐：博多もつ鍋' })
    expect(specificTransitLabel(rec('kyushu-futamigaura'), dinner, '大眾運輸')).toBe('博多巴士總站⇄糸島直達巴士')
  })
  it('櫻井神社 → 牡蠣小屋寫昭和巴士轉乘（短標籤）', () => {
    const shrine = makePlace('stop-sakurai-shrine2', 33.6282, 130.192, { name: '櫻井神社' })
    expect(specificTransitLabel(shrine, rec('kyushu-itoshima-oyster'), '大眾運輸')).toBe('昭和巴士經筑前前原轉乘')
  })
  it('福岡標籤都夠短，手機膠囊不截斷', () => {
    const fukuokaIds = new Set(['kyushu-canal-city', 'kyushu-nakasu-yatai', 'kyushu-sakurai-shrine', 'kyushu-futamigaura', 'kyushu-itoshima-oyster', 'kyushu-dazaifu', 'kyushu-yanagawa', 'kyushu-uminonakamichi', 'kyushu-miyajidake', 'kyushu-fukuoka-tower', 'kyushu-ohori-park', 'kyushu-fukuoka-airport', 'kyushu-kushida-shrine', 'kyushu-tenjin', 'kyushu-tenjin-lunch', 'kyushu-dazaifu-approach', 'kyushu-kyushu-national-museum', 'kyushu-kawabata'])
    const fukuoka = KNOWN_TRANSIT_SEGMENTS.filter((e) => fukuokaIds.has(e.a) && fukuokaIds.has(e.b))
    expect(fukuoka.length).toBeGreaterThan(10)
    for (const e of fukuoka) expect(e.transitLine.length).toBeLessThanOrEqual(16)
  })
})

// 2026-12-23 福岡攻略再看一次：市區還有 9 段泛稱「大眾運輸」。
// 用公開快照實際站名／座標驗：機場段寫空港線、短段寫步行、天神與川端通寫空港線。
describe('福岡攻略市區 9 段泛稱補具體搭法', () => {
  const rec = (id: string) => {
    const seed = getRecommendedPlaceById(id)!
    return { ...seed, cityId: 'busan' as const, country: '日本' }
  }
  const label = (from: ReturnType<typeof makePlace>, to: ReturnType<typeof makePlace>) =>
    specificTransitLabel(from, to, '大眾運輸')

  it('福岡機場 → 未定位博多住宿寫地鐵空港線', () => {
    const airport = makePlace('stop-airport-fuk', 33.5859, 130.4507, { name: '福岡機場（FUK）' })
    const hotel = makePlace('stop-hotel-unlocated2', 0, 0, { name: '住宿：東橫INN 博多口站前' })
    expect(label(airport, hotel)).toBe('機場⇄博多地鐵空港線')
  })
  it('博多もつ鍋 → 櫛田神社寫步行', () => {
    const lunch = makePlace('meal-lunch-motsunabe', 33.5928, 130.4055, { name: '午餐：博多もつ鍋' })
    expect(label(lunch, rec('kyushu-kushida-shrine'))).toBe('步行')
  })
  it('櫛田神社 → 博多運河城寫步行', () => {
    expect(label(rec('kyushu-kushida-shrine'), rec('kyushu-canal-city'))).toBe('步行')
  })
  it('博多運河城 → 一蘭本社總本店（中洲）寫步行', () => {
    const ichiran = makePlace('meal-dinner-ichiran', 33.593, 130.404, { name: '晚餐：一蘭本社總本店（中洲）' })
    expect(label(rec('kyushu-canal-city'), ichiran)).toBe('步行')
  })
  it('天神地下街 → 天神一帶午餐寫步行', () => {
    const underground = makePlace('stop-tenjin-underground', 33.5903, 130.3987, { name: '天神地下街' })
    const lunch = makePlace('meal-lunch-tenjin', 33.5908, 130.4, { name: '午餐：天神一帶' })
    expect(label(underground, lunch)).toBe('步行')
  })
  it('太宰府天滿宮 → 太宰府參道午餐寫步行', () => {
    const lunch = makePlace('meal-lunch-dazaifu-approach', 33.5218, 130.5315, { name: '午餐：太宰府參道' })
    expect(label(rec('kyushu-dazaifu'), lunch)).toBe('步行')
  })
  it('太宰府參道 → 九州國立博物館寫步行', () => {
    const lunch = makePlace('meal-lunch-dazaifu-approach2', 33.5218, 130.5315, { name: '午餐：太宰府參道' })
    const museum = makePlace('stop-kyushu-national-museum', 33.5186, 130.5385, { name: '九州國立博物館' })
    expect(label(lunch, museum)).toBe('步行')
  })
  it('天神地下街 → 川端通商店街寫地鐵空港線', () => {
    const underground = makePlace('stop-tenjin-underground2', 33.5903, 130.3987, { name: '天神地下街' })
    expect(label(underground, rec('kyushu-kawabata'))).toBe('天神⇄川端通地鐵空港線')
  })
  it('川端通商店街 → 福岡機場寫地鐵空港線', () => {
    const airport = makePlace('stop-airport-fuk2', 33.5859, 130.4507, { name: '福岡機場站（FUK）' })
    expect(label(rec('kyushu-kawabata'), airport)).toBe('川端通⇄機場地鐵空港線')
  })
})

// 竹下通（原宿）→新宿曾顯示泛稱「大眾運輸」
describe('原宿到新宿線路名', () => {
  it('寫 JR 山手線原宿→新宿約 8 分', () => {
    const est = estimateTravelMinutes(getPlaceById('tokyo-meiji-harajuku')!, getPlaceById('tokyo-shinjuku')!)
    expect(est.modeLabel).toContain('JR 山手線原宿→新宿')
    expect(est.minutes).toBe(8)
  })
})
