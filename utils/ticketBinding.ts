import type { ItineraryPassItem, ItineraryPassKind } from '~/types/travel'

export interface TicketStopLike {
  placeId?: string
  id?: string
  name: string
  category?: string
  tags?: string[]
  note?: string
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
    /visit busan|discover seoul|景點.*周遊|樂享周遊|attraction pass/i.test(text)
  ) {
    return 'attraction-pass'
  }
  if (/門票|快速通關/i.test(text) && !/周遊券|通行證|\bpass\b/i.test(text)) {
    return 'single-ticket'
  }
  return 'transport-pass'
}

export function shortPassName(pass: Pick<ItineraryPassItem, 'id' | 'name'>): string {
  const text = `${pass.id} ${pass.name}`
  if (/climate|氣候同行卡/i.test(text)) return '氣候同行卡'
  if (/wowpass/i.test(text)) return 'WOWPASS'
  if (/t-money/i.test(text)) return 'T-money'
  if (/美麗海水族館|churaumi|aquarium/i.test(text)) return '美麗海水族館門票'
  if (/沖繩世界|玉泉洞|okinawa-world/i.test(text)) return '沖繩世界門票'
  if (/環球影城|\busj\b/i.test(text)) return '環球影城門票'
  if (/沖繩.*周遊|樂享周遊/i.test(text)) return '沖繩周遊券'
  if (/\bjr\b|-jr|鐵路周遊券|rail/i.test(text)) return 'JR PASS'
  if (/arex/i.test(text)) return 'AREX'
  if (/rapi:t/i.test(text)) return 'Rapi:t'
  if (/skyliner/i.test(text)) return 'Skyliner'
  if (/subway/i.test(text)) return 'Tokyo Subway'
  if (/京阪/.test(text)) return '京阪電車券'
  if (/單軌|yui rail|monorail/i.test(text)) return '單軌電車券'
  if (/visit busan/i.test(text)) return 'Visit Busan Pass'
  if (/discover seoul/i.test(text)) return 'Discover Seoul Pass'
  if (/接送|transfer/i.test(text)) return '專車接送'
  if (/租車|carhire|-car\b/i.test(text)) return '租車'
  return pass.name.split(/[（(/]/)[0].trim() || pass.name
}

const ATTRACTION_COVERAGE: Array<{
  passPattern: RegExp
  placeIds: string[]
  namePattern: RegExp
}> = [
  {
    passPattern: /visit busan/i,
    placeIds: [
      'busan-songdo-cable',
      'busan-blueline-mipo',
      'busan-shinsegae',
    ],
    namePattern:
      /松島.*纜車|天空膠囊|海岸列車|X the SKY|樂天世界|Spa Land|汗蒸幕/i,
  },
  {
    passPattern: /discover seoul/i,
    placeIds: ['seoul-gyeongbokgung', 'seoul-namsan-tower'],
    namePattern: /景福宮|N\s*首爾塔|南山塔|樂天世界/i,
  },
  {
    passPattern: /沖繩.*周遊|樂享周遊|okinawa.*pass/i,
    placeIds: ['okinawa-churaumi', 'okinawa-world'],
    namePattern: /美麗海水族館|沖繩世界|玉泉洞|古宇利海洋塔/i,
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

/** 景點周遊券／單點門票是否精準涵蓋這一站；交通票與租車不綁站點。 */
export function passCoversStop(
  pass: ItineraryPassItem,
  stop: TicketStopLike,
): boolean {
  const kind = classifyPass(pass)
  if (kind !== 'attraction-pass' && kind !== 'single-ticket') return false
  const placeId = stop.placeId || stop.id || ''
  if (placeId && pass.coveredPlaceIds?.includes(placeId)) return true
  // 有明確清單時以清單為準，不再用名稱猜測擴大涵蓋範圍。
  if (pass.coveredPlaceIds?.length) return false

  const stopText = `${stop.name} ${(stop.tags || []).join(' ')}`
  for (const rule of ATTRACTION_COVERAGE) {
    if (!rule.passPattern.test(`${pass.id} ${pass.name}`)) continue
    return rule.placeIds.includes(placeId) || rule.namePattern.test(stopText)
  }

  const passCore = normalizeTicketName(pass.name)
  const stopCore = normalizeTicketName(stop.name)
  if (!passCore || !stopCore) return false
  return stopCore.includes(passCore) || passCore.includes(stopCore)
}

const PAID_ATTRACTION_RE =
  /樂園|迪士尼|環球影城|\bUSJ\b|水族館|展望台|澀谷\s*SKY|SHIBUYA SKY|晴空塔|纜車|天空膠囊|海岸列車|汗蒸幕|Spa Land|溫泉|博物館|美術館|玉泉洞|沖繩世界|文化王國|鐘乳石|大阪城|松山城|首爾塔|南山塔|海洋塔/i

export function isPaidAttractionStop(stop: TicketStopLike): boolean {
  const text = `${stop.name} ${stop.category || ''} ${(stop.tags || []).join(' ')} ${stop.note || ''}`
  // 商圈、市場、神社與免費海景不因名稱裡有景點字樣就硬標需購票。
  if (/商圈|市場|購物|百貨|神社|寺廟|海灘|大橋與蝦蝦飯/.test(text) && !/水族館|樂園|展望台|纜車|玉泉洞/.test(text)) {
    return false
  }
  return PAID_ATTRACTION_RE.test(text)
}

/** 站點票券膠囊：周遊券寫適用，單點門票／未綁票的付費景點寫需購票。 */
export function stopTicketPillLabel(
  pass: ItineraryPassItem | null | undefined,
  stop: TicketStopLike,
): string | null {
  if (pass && passCoversStop(pass, stop)) {
    return classifyPass(pass) === 'attraction-pass'
      ? `適用：${shortPassName(pass)}`
      : `需購票：${shortPassName(pass)}`
  }
  return isPaidAttractionStop(stop) ? '需購票' : null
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
      return `涵蓋上面這些移動，期間不用再逐段買票。票價 ${pass.priceText}。`
  }
}
