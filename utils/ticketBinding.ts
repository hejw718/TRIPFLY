import type { ItineraryPassItem, ItineraryPassKind } from '~/types/travel'

export interface TicketStopLike {
  placeId?: string
  id?: string
  name: string
  category?: string
  tags?: string[]
  note?: string
  /** 資料庫地點的花費估計；0 代表入場免費（自訂站的 0 是未知，不算） */
  estimatedCostTwd?: number
}

// 票券先分類，再決定綁站點還是路段、用哪套文案。
// 不用 emoji：時間軸只放「適用：…／需購票…」文字膠囊。
export function classifyPass(
  pass: Pick<ItineraryPassItem, 'id' | 'name' | 'tag' | 'kind'>,
): ItineraryPassKind {
  if (pass.kind) return pass.kind
  const text = `${pass.id} ${pass.name} ${pass.tag || ''}`
  if (/租車|carhire|car hire/i.test(text)) return 'rental-car'
  if (/專車接送|機場.*接送|airport transfer/i.test(text)) return 'airport-transfer'
  if (
    /visit busan|discover seoul|大阪周遊|amazing pass|景點.*周遊|樂享周遊|attraction pass|museum pass|城市卡|city card/i.test(text)
  ) {
    return 'attraction-pass'
  }
  if (/門票|快速通關/i.test(text) && !/周遊券|通行證|\bpass\b/i.test(text)) {
    return 'single-ticket'
  }
  return 'transport-pass'
}

// 「已買」按鈕文字：租車不是買票，寫「已訂好」。第 3 步票券抽屜與第 4 步票券卡共用，兩邊才會一致。
export function passOwnedWord(kind: ItineraryPassKind): string {
  return kind === 'rental-car' ? '已訂好' : '已買'
}

export function passOwnedLabel(kind: ItineraryPassKind, owned: boolean): string {
  return owned ? `✓ ${passOwnedWord(kind)}` : passOwnedWord(kind)
}

export function shortPassName(pass: Pick<ItineraryPassItem, 'id' | 'name'>): string {
  // 先看實際顯示名稱再看 id：id 可能留著舊產品名，先比 id 會讓時間軸跟票券卡寫不一樣。
  const patterns: Array<[RegExp, string]> = [
    [/climate|氣候同行卡/i, '氣候同行卡'],
    [/wowpass/i, 'WOWPASS'],
    [/t-money/i, 'T-money'],
    [/美麗海水族館|churaumi|aquarium/i, '美麗海水族館門票'],
    [/沖繩世界|玉泉洞|okinawa-world/i, '沖繩世界門票'],
    [/環球影城|\busj\b/i, '環球影城門票'],
    [/沖繩.*周遊|樂享周遊/i, '沖繩周遊券'],
    [/山陽新幹線/, '山陽新幹線'],
    [/jr\s*九州/i, 'JR九州券'],
    [/jr\s*北海道/i, 'JR北海道券'],
    [/jr\s*西日本/i, 'JR西日本券'],
    [/jr\s*東日本/i, 'JR東日本券'],
    [/jr\s*全國/i, 'JR全國券'],
    // 單軌與 KORAIL 必須排在 JR 之前：rail 是子字串，會吃掉 Yui Rail 與 KORAIL
    [/單軌|yui rail|monorail/i, '單軌電車券'],
    [/korail/i, 'KORAIL PASS'],
    [/\bjr\b|-jr|鐵路周遊券|rail/i, 'JR PASS'],
    [/arex/i, 'AREX'],
    [/rapi:t/i, 'Rapi:t'],
    [/skyliner/i, 'Skyliner'],
    [/subway/i, 'Tokyo Subway'],
    [/京阪/, '京阪電車券'],
    [/visit busan/i, 'Visit Busan Pass'],
    [/discover seoul/i, 'Discover Seoul Pass'],
    [/大阪周遊|amazing pass/i, '大阪周遊卡'],
    [/sunq/i, 'SUNQ巴士券'],
    [/福岡地鐵/, '福岡地鐵券'],
    [/太宰府/, '太宰府套票'],
    [/熊本市電/, '熊本市電券'],
    [/長崎路面電車/, '長崎電車券'],
    [/豪斯登堡/, '豪斯登堡門票'],
    [/札幌地鐵/, '札幌地鐵券'],
    [/函館市電/, '函館市電券'],
    [/名古屋地鐵/, '名古屋地鐵券'],
    [/名鐵特急/, '名鐵特急'],
    [/廣島電鐵/, '廣島電車券'],
    [/岡山路面電車/, '岡山電車券'],
    [/仙台地鐵/, '仙台地鐵券'],
    [/江之電/, '江之電券'],
    [/橫濱地鐵/, '橫濱地鐵券'],
    [/icoca/i, 'ICOCA'],
    [/suica/i, 'Suica'],
    [/at hop/i, 'AT HOP'],
    [/snapper/i, 'Snapper'],
    [/metrocard/i, 'Metrocard'],
    [/bee card/i, 'Bee Card'],
    [/intercity/i, 'InterCity通票'],
    [/哈比人村.*懷托摩|懷托摩.*哈比人村/, '哈比村懷托摩套票'],
    [/\bbts\b/i, 'BTS一日券'],
    [/rabbit/i, 'Rabbit卡'],
    [/機場快線|arl/i, '機場快線'],
    [/巴拿山/, '巴拿山門票'],
    [/胡志明地鐵/, '胡志明地鐵卡'],
    [/museum pass/i, 'Museum Pass'],
    [/navigo/i, 'Navigo'],
    [/rer/i, 'RER機場票'],
    [/flybus/i, 'Flybus'],
    [/city card|城市卡/i, 'City Card'],
    [/台灣高鐵|高鐵周遊/, '高鐵周遊券'],
    [/台北捷運/, '台北捷運券'],
    [/高雄捷運/, '高雄捷運券'],
    [/台南公車/, '台南公車券'],
    [/悠遊卡/, '悠遊卡'],
    [/接送|transfer/i, '專車接送'],
    [/租車|carhire|-car\b/i, '租車'],
  ]
  for (const text of [pass.name, pass.id]) {
    for (const [pattern, label] of patterns) {
      if (pattern.test(text)) return label
    }
  }
  return pass.name.split(/[（(/]/)[0].trim() || pass.name
}

/** 儲值卡（逐段扣款）判斷的唯一一份；也看 reason（胡志明地鐵卡名稱沒寫儲值卡） */
export function isStoredValueCard(
  pass: Pick<ItineraryPassItem, 'name'> & { reason?: string },
): boolean {
  if (
    /wowpass|t-money|儲值卡|icoca|suica|pasmo|at hop|snapper|metrocard|bee card|rabbit|navigo|悠遊卡/i.test(
      pass.name,
    )
  ) {
    return true
  }
  return /先儲值|逐段扣款/.test(pass.reason || '')
}

const ATTRACTION_COVERAGE: Array<{
  passPattern: RegExp
  placeIds: string[]
  namePattern: RegExp
}> = [
  {
    passPattern: /visit busan/i,
    // 2026-12-22 依官方紫藍清單補齊（鑽石灣遊艇 2027/1/1 起不再免費，不列）
    placeIds: [
      'busan-songdo-cable',
      'busan-shinsegae',
      'busan-arte-museum',
      'busan-cheongsapo-beach-train',
      'busan-club-d-oasis',
      'busan-lotte-world',
      'busan-running-man',
      'busan-samjeong-laser-arena',
      'busan-skyline-luge',
      'busan-songdo-laser-arena',
      'busan-x-the-sky',
      'busan-spa-land',
      'busan-ibgogage',
      'busan-flipbook-studio',
    ],
    namePattern:
      /松島.*纜車|龍宮雲橋|海岸列車|X the SKY|樂天世界|Spa Land|汗蒸幕|ARTE|Running Man|Skyline Luge|斜坡滑車|雷射|ibgogage|韓服體驗|Flipbook|手翻書/i,
  },
  {
    passPattern: /discover seoul/i,
    placeIds: ['seoul-gyeongbokgung', 'seoul-namsan-tower'],
    namePattern: /景福宮|N\s*首爾塔|南山塔|樂天世界/i,
  },
  {
    passPattern: /大阪周遊|amazing pass/i,
    placeIds: ['kansai-osaka-castle', 'kansai-umeda'],
    namePattern: /大阪城|梅田藍天|空中庭園|通天閣/i,
  },
  {
    passPattern: /沖繩.*周遊|樂享周遊|okinawa.*pass/i,
    placeIds: ['okinawa-churaumi', 'okinawa-world'],
    namePattern: /美麗海水族館|沖繩世界|玉泉洞|古宇利海洋塔/i,
  },
  {
    passPattern: /豪斯登堡|huis-ten-bosch/i,
    placeIds: ['kyushu-huis-ten-bosch'],
    namePattern: /豪斯登堡|huis ten bosch/i,
  },
  {
    passPattern: /哈比人村.*懷托摩|hobbiton-waitomo/i,
    placeIds: ['nz-hobbiton', 'nz-waitomo'],
    namePattern: /哈比人村|哈比村|hobbiton|懷托摩|waitomo/i,
  },
  {
    passPattern: /巴拿山|banahills/i,
    placeIds: [],
    namePattern: /巴拿山|ba na hills|黃金橋/i,
  },
  {
    passPattern: /museum pass|paris-museum/i,
    placeIds: [],
    namePattern: /羅浮宮|louvre|奧賽|orsay|凡爾賽|versailles|橘園|orangerie|凱旋門|arc de triomphe|先賢祠|panthéon|pantheon/i,
  },
  {
    passPattern: /city card|reykjavik-citycard/i,
    placeIds: [],
    namePattern: /雷克雅維克.*博物館|冰島國家博物館|national museum of iceland|哈爾格林姆|hallgrímskirkja|hallgrimskirkja|harpa|laugardalslaug/i,
  },
]

function normalizeTicketName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[（(].*?[）)]/g, '')
    .replace(/電子|門票|快速通關|入場券|票券|周遊券|通行證/g, '')
    .replace(/[\s・·+\-_/]/g, '')
    .trim()
}

/**
 * 同一景點去重：換票站＋入場站（placeId 不同、站名只差換票/入場字樣）
 * 只算一處。公開頁彙整與票券試算共用，避免「涵蓋 6 處」明細列 10 項。
 */
export function coveredPlaceKey(stop: { placeId?: string; id?: string; name: string }): string {
  const nameKey = normalizeTicketName(stop.name)
    .replace(/換票|兌換|取票|入場|進場|售票處|櫃檯/g, '')
    .replace(/釜山/g, '')
  return nameKey || stop.placeId || stop.id || stop.name
}

export function dedupeCoveredStops<T extends { placeId?: string; id?: string; name: string }>(stops: T[]): T[] {
  const seen = new Set<string>()
  return stops.filter((stop) => {
    const key = coveredPlaceKey(stop)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** 景點周遊券／單點門票是否精準涵蓋這一站；交通票與租車不綁站點。 */
export function passCoversStop(
  pass: ItineraryPassItem,
  stop: TicketStopLike,
): boolean {
  const kind = classifyPass(pass)
  if (kind !== 'attraction-pass' && kind !== 'single-ticket') return false
  const placeId = stop.placeId || stop.id || ''
  if (placeId && pass.coveredPlaceIds?.includes(placeId)) return true

  const stopText = `${stop.name} ${(stop.tags || []).join(' ')}`
  for (const rule of ATTRACTION_COVERAGE) {
    if (!rule.passPattern.test(`${pass.id} ${pass.name}`)) continue
    // 自訂站（PDF／試算表匯入）id 不在地點庫時，用精準景點名比對；
    // 名單以外的站點不擴大涵蓋，免費景點與餐廳不會被打包。
    return rule.placeIds.includes(placeId) || rule.namePattern.test(stopText)
  }
  // 有明確清單且無名稱規則時以清單為準，不用名稱猜測擴大涵蓋範圍。
  if (pass.coveredPlaceIds?.length) return false

  const passCore = normalizeTicketName(pass.name)
  const stopCore = normalizeTicketName(stop.name)
  if (!passCore || !stopCore) return false
  return stopCore.includes(passCore) || passCore.includes(stopCore)
}

const PAID_ATTRACTION_RE =
  /樂園|迪士尼|環球影城|\bUSJ\b|水族館|展望台|觀景台|澀谷\s*SKY|SHIBUYA SKY|晴空塔|X the SKY|纜車|天空膠囊|海岸列車|汗蒸幕|Spa Land|溫泉|博物館|美術館|ARTE|光影展|玉泉洞|沖繩世界|文化王國|鐘乳石|大阪城|松山城|首爾塔|南山塔|海洋塔|熊本城|小倉城|名古屋城|豪斯登堡|哈比人村|哈比村|螢火蟲洞|蒂普亞|Te Puia|巴拿山|大皇宮|羅浮宮|凡爾賽宮|奧賽|天空塔|Sky Tower|哥拉巴園|地獄巡禮|仙巖園|斜坡滑車|Skyline Luge|Running Man|雷射槍|Laser Arena|觀光列車/i

/**
 * 入場免費的明確訊號。展望台、溫泉、博物館不必然收費（高松 Symbol Tower
 * 展望空間、銀山溫泉街、國立中央博物館常設展都免費），關鍵字只能猜，
 * 資料裡寫明的免費要贏過猜測，不然卡片會一邊寫（免費）一邊標需購票。
 */
export function hasFreeAdmissionSignal(stop: TicketStopLike): boolean {
  if ((stop.tags || []).some((tag) => tag === '免費' || tag === '免費景點')) return true
  if (/免費|無料/.test(stop.name)) return true
  const id = stop.placeId || stop.id || ''
  return stop.estimatedCostTwd === 0 && Boolean(id) && !id.startsWith('custom-')
}

export function isPaidAttractionStop(stop: TicketStopLike): boolean {
  // 餐廳站不標需購票；備註提到附近景點也不算這一站要買票，只看站名／類別／標籤。
  if (/餐廳|美食|咖啡|甜點|小吃|燒肉|拉麵|湯飯/.test(`${stop.category || ''} ${(stop.tags || []).join(' ')}`)) return false
  if (hasFreeAdmissionSignal(stop)) return false
  const text = `${stop.name} ${stop.category || ''} ${(stop.tags || []).join(' ')}`
  // 商圈、市場、神社與免費海景不因名稱裡有景點字樣就硬標需購票。
  if (/商圈|市場|購物|百貨|神社|寺廟|海灘|大橋與蝦蝦飯/.test(text) && !/水族館|樂園|展望台|纜車|玉泉洞/.test(text)) {
    return false
  }
  return PAID_ATTRACTION_RE.test(text)
}

/**
 * 這一站的購票狀態。規劃器、行程指南、公開攻略共用這一支——以前三邊各挑各的，
 * 同一個行程會一邊寫「適用：大阪周遊卡」一邊寫「需購票」。
 *
 * 語意：
 * - 「需購票」是主狀態，代表入場要錢。沒把卡算進行程以前，它不會被取代。
 * - 「適用：某某卡」是補充提示，代表有工具可以折抵，不是「你已經免費了」。
 * - 真的把卡算進行程了才蓋掉主狀態，寫「已含於某某卡」，免得使用者重複買票。
 *
 * 做不到的一件事：資料分不出「這張卡免費入場」還是「只有折扣」
 * （coveredPlaceIds 只說涵蓋，沒說涵蓋方式），所以沒有「某某卡折抵」那一種。
 * 要做的話資料要先多一個欄位。
 */
export interface StopTicketStatus {
  /** 主標籤；免費景點是 null */
  label: string | null
  /** 補充提示，接在主標籤後面顯示 */
  hint?: string
  /** 命中的那張票，呼叫端要拿去開票券面板 */
  pass?: ItineraryPassItem
  /** 使用者是不是真的把這張算進行程了 */
  active: boolean
}

export function getStopTicketStatus(
  stop: TicketStopLike,
  candidates: ItineraryPassItem[] = [],
  activePassIds: string[] = [],
): StopTicketStatus {
  const covering = candidates.filter((candidate) => passCoversStop(candidate, stop))
  const active = covering.find((candidate) => activePassIds.includes(candidate.id))
  if (active) {
    return {
      label:
        classifyPass(active) === 'attraction-pass'
          ? `已含於${shortPassName(active)}`
          : `需購票：${shortPassName(active)}`,
      pass: active,
      active: true,
    }
  }
  // 有周遊券涵蓋的站本身就是付費景點（滑車、ARTE、雷射槍這類名稱
  // 關鍵字猜不到的也不能漏標）；明確免費的站不因被涵蓋就變需購票。
  const candidate = covering[0]
  const paid =
    isPaidAttractionStop(stop) || (Boolean(candidate) && !hasFreeAdmissionSignal(stop))
  if (!paid) return { label: null, pass: candidate, active: false }
  return {
    label: '需購票',
    hint: candidate ? `適用：${shortPassName(candidate)}` : undefined,
    pass: candidate,
    active: false,
  }
}

/** 底部票券卡依類型講清楚涵蓋範圍，不共用同一套交通券文案。 */
export function passCoverageNote(pass: ItineraryPassItem): string {
  switch (classifyPass(pass)) {
    case 'attraction-pass':
      return '涵蓋上面這些付費景點，入場時出示這張票；免費景點與餐廳不算在內。'
    case 'single-ticket':
      return '只限上面這個景點入場，其他站點不包含。'
    case 'rental-car':
      return '租車涵蓋上面這些自駕移動，油錢、過路費與停車費另計。'
    case 'airport-transfer':
      return '只涵蓋上面這些機場往返接送，其他移動不包含。'
    default:
      // 儲值卡不是周遊券：逐段扣款，不能套「期間不用再逐段買票」。
      if (isStoredValueCard(pass)) {
        return '先儲值再逐段扣款，搭幾段扣幾段；餘額不足再儲值就好，不用先買周遊券。'
      }
      return `涵蓋上面這些移動，期間不用再逐段買票。票價 ${pass.priceText}。`
  }
}
