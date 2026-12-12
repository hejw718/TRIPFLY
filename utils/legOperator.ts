import type { TransportOperator } from '~/types/travel'

// 路段營運商分類：票券試算的根基。先認明確路線與站名，再看 modeLabel
// 關鍵字，最後才用距離與城市範圍推測。認不出來就回 UNKNOWN，
// 試算不把 UNKNOWN 算進任何營運商限定的票券，寧可少算也不要跨公司混算。

export interface LegLike {
  fromName: string
  toName: string
  modeLabel: string
  distanceKm?: number | null
  fromCity?: string
  toCity?: string
  fromLat?: number
  fromLng?: number
  toLat?: number
  toLng?: number
}

export interface LegClassification {
  operator: TransportOperator
  /**
   * 同一段路的替代搭法（例如跨城段可搭 JR 也可搭高速巴士）。
   * 票券比對時 operator 與 alternativeOperators 都算合格，
   * 靠互斥群組保證只推薦一張，不會兩張同時宣布回本。
   */
  alternativeOperators: TransportOperator[]
  routeKey?: string
}

const KYUSHU_CONTEXT =
  /福岡|博多|天神|太宰府|熊本|長崎|佐世保|豪斯登堡|小倉|門司|別府|由布|大分|鹿兒島|宮崎|佐賀|阿蘇|南藏院|柳川|唐津|糸島|北九州|九州/

// JR 九州線上的明確站點／景點：出現就優先判 JR_KYUSHU，
// 不能被福岡地鐵或西鐵的城市範圍吃掉。
// 南藏院走 JR 篠栗線（城戶南藏院前站），不是地鐵也不是西鐵。
const JR_KYUSHU_PLACES =
  /南藏院|城戶南藏院前|門司港|別府|由布院|湯布院|阿蘇|佐世保|豪斯登堡|鹿兒島|宮崎|大分|佐賀|唐津|篠栗|香椎|折尾|若松|行橋|中津|宇佐|日田|久留米|鳥栖|新鳥栖|武雄|嬉野|諫早|大村|新大村|島原|人吉|八代|新八代|水俣|出水|川內|霧島|指宿|延岡|日向|都城|飯塚|直方|田川|後藤寺|桂川|原田|基山|二日市|水城|大野城|春日|南福岡|竹下|笹原|吉塚|箱崎|千早|香椎神宮|舞松原|土井|柚須|原町|長者原|酒殿|門松|篠栗|筑前山手|筑前大分|城戶|九郎原|筑前內野|筑前山家|筑前高原|篠栗線/

const FUKUOKA_AREA =
  /福岡|博多|天神|大濠|運河城|櫛田|中洲|百道|福岡塔|姪浜|西新|藤崎|室見|七隈|藥院|渡邊通|祇園|吳服町|千代|馬出|箱崎宮前|貝塚|福岡機場|赤坂|大名|今泉|警固|六本松|別府站|茶山|金山|梅林|野芥|賀茂|次郎丸|橋本|福大前|七隈|金山|茶山|別府|六本松|櫻坂|藥院大通|渡邊通|天神南|櫛田神社前|祇園|博多|東比惠|福岡空港|國內線/
const NAGASAKI_AREA =
  /長崎|哥拉巴|和平公園|稻佐山|出島|大浦|眼鏡橋|諏訪|浦上|原爆|松山町|大橋|岩屋橋|長崎大學|昭和町|千歲町|住吉|赤迫|道之尾|西浦上|原爆資料館|大學醫院|茂里町|浦上車庫|寶町|八千代町|五島町|長崎站|櫻町|市役所|公會堂前|水族館|新地中華街|觀光通|思案橋|正覺寺下|諏訪神社|螢茶屋|新中川町|市民會館|新大工町|片淵|上長崎|山里|浦上天主堂|本原|平和公園|松山|大橋|千歲|昭和|住吉|赤迫/
const KUMAMOTO_AREA =
  /熊本|水前寺|櫻之馬場|城彩苑|通町筋|辛島町|花畑町|慶德校前|吳服町|河原町|段山町|祇園橋|二本木口|熊本站前|春竹|南熊本|九品寺|味噌天神|新水前寺|國府|水前寺公園|競輪場前|神水交差點|八丁馬場|神水・市民病院前|健軍校前|健軍交番前|健軍町|東町|畫圖橋|新外|健軍|田崎橋|二本木|本山|段山|祇園|河原|吳服|慶德|花畑|辛島|通町|熊本城|市役所前|洗馬橋|蔚山町|上熊本|池田|打越|北熊本|龜井|堀川|新須屋|須屋|三軒屋|御代志|再春莊前|野野島|黑石|熊本高專前|原口|上熊本駅前/
const OKINAWA_MONORAIL_AREA = /那霸|國際通|首里|縣廳前|牧志|美榮橋|旭橋|壺川|奧武山|小祿|赤嶺|那霸機場|儀保|市立醫院前|古島|安里|Omoromachi|新都心|歌町|銘苅|經塚|浦添前田|石嶺|汀良|前田|浦添/

function bothMatch(area: RegExp, from: string, to: string): boolean {
  return area.test(from) && area.test(to)
}

// 市區範圍座標框：自訂站點 cityName 常常只有大地區名（例如「北九州」），
// 站名也未必含城市名，用座標判斷兩端是否在同一市區最可靠。
const CITY_BOXES: Array<{
  operator: TransportOperator
  lat: [number, number]
  lng: [number, number]
}> = [
  { operator: 'NAGASAKI_TRAM', lat: [32.7, 32.82], lng: [129.8, 129.95] },
  { operator: 'KUMAMOTO_TRAM', lat: [32.75, 32.88], lng: [130.62, 130.78] },
  { operator: 'FUKUOKA_SUBWAY', lat: [33.54, 33.68], lng: [130.32, 130.5] },
]

function cityBoxOperator(leg: LegLike): TransportOperator | null {
  const { fromLat, fromLng, toLat, toLng } = leg
  if (!fromLat || !fromLng || !toLat || !toLng) return null
  for (const box of CITY_BOXES) {
    const inBox = (lat: number, lng: number) =>
      lat >= box.lat[0] && lat <= box.lat[1] && lng >= box.lng[0] && lng <= box.lng[1]
    if (inBox(fromLat, fromLng) && inBox(toLat, toLng)) return box.operator
  }
  return null
}

export function classifyLeg(leg: LegLike): LegClassification {
  const { fromName, toName } = leg
  const modeLabel = leg.modeLabel || ''
  const names = `${fromName} ${toName}`
  const cityText = `${leg.fromCity || ''} ${leg.toCity || ''}`
  const km = leg.distanceKm || 0
  const isKyushu = KYUSHU_CONTEXT.test(`${names} ${cityText}`)

  const hasTransitKeyword = /地鐵|公車|巴士|線|JR|電車|特急|纜車|單軌|捷運/.test(modeLabel)
  if (/步行/.test(modeLabel) && !hasTransitKeyword) {
    return { operator: 'WALK', alternativeOperators: [] }
  }
  if (/計程車|taxi/i.test(modeLabel) && !hasTransitKeyword) {
    return { operator: 'TAXI', alternativeOperators: [] }
  }
  if (/自駕|開車/.test(modeLabel) && !hasTransitKeyword) {
    return { operator: 'RENTAL_CAR', alternativeOperators: [] }
  }

  // ── 明確路線（優先於一切範圍推測）──
  // 博多↔小倉是 JR 西日本山陽新幹線，JR 九州券不涵蓋。
  if (/博多/.test(names) && /小倉/.test(names)) {
    return {
      operator: 'JR_WEST_SHINKANSEN',
      alternativeOperators: [],
      routeKey: 'HAKATA_KOKURA_SHINKANSEN',
    }
  }
  if (/山陽新幹線/.test(modeLabel)) {
    return { operator: 'JR_WEST_SHINKANSEN', alternativeOperators: [] }
  }
  // 南藏院（城戶南藏院前站）是 JR 篠栗線，先於福岡／西鐵範圍判斷。
  if (/南藏院|城戶南藏院前/.test(names)) {
    return { operator: 'JR_KYUSHU', alternativeOperators: [], routeKey: 'SASAGURI_LINE_NANZOIN' }
  }
  // 太宰府往返福岡／天神／博多是西鐵電車，不是 JR、不是福岡地鐵。
  if (/太宰府/.test(names) && /天神|博多|福岡|二日市|藥院|大橋|春日原|下大利/.test(names)) {
    return { operator: 'NISHITETSU', alternativeOperators: [], routeKey: 'NISHITETSU_DAZAIFU' }
  }
  if (/西鐵/.test(modeLabel) || /西鐵/.test(names)) {
    return { operator: 'NISHITETSU', alternativeOperators: [] }
  }
  if (/福岡地鐵|機場線|箱崎線|七隈線/.test(modeLabel)) {
    return { operator: 'FUKUOKA_SUBWAY', alternativeOperators: ['CITY_BUS'] }
  }
  if (/長崎電車|長崎路面電車|長崎電氣軌道/.test(modeLabel)) {
    return { operator: 'NAGASAKI_TRAM', alternativeOperators: ['CITY_BUS'] }
  }
  if (/熊本市電|熊本市交通局/.test(modeLabel)) {
    return { operator: 'KUMAMOTO_TRAM', alternativeOperators: ['CITY_BUS'] }
  }

  // ── modeLabel 關鍵字 ──
  if (/AREX|Rapi:t|Skyliner|機場快線|機場特急|機場列車|南海電鐵|京成電鐵|名鐵特急|HARUKA/i.test(modeLabel)) {
    return { operator: 'AIRPORT_RAIL', alternativeOperators: ['CITY_BUS'] }
  }
  if (/京阪|阪急|近鐵|阪神|西武|東武|小田急|京王|江之電|琴電|伊予鐵道|名鐵|南海/.test(modeLabel)) {
    return { operator: 'PRIVATE_RAIL', alternativeOperators: [] }
  }
  if (/單軌|Yui Rail|monorail/i.test(modeLabel)) {
    return { operator: 'MONORAIL', alternativeOperators: [] }
  }
  if (/SUNQ|高速巴士|長途巴士|InterCity/i.test(modeLabel)) {
    return {
      operator: 'HIGHWAY_BUS',
      alternativeOperators: isKyushu ? ['JR_KYUSHU'] : ['JR'],
    }
  }
  if (/JR|特急|鐵路|新幹線|KTX|高鐵/.test(modeLabel)) {
    return {
      operator: isKyushu ? 'JR_KYUSHU' : 'JR',
      alternativeOperators: km >= 25 ? ['HIGHWAY_BUS'] : [],
    }
  }
  if (/地鐵|捷運|Metro|地下鐵/i.test(modeLabel)) {
    return { operator: 'SUBWAY', alternativeOperators: ['CITY_BUS'] }
  }
  if (/路面電車|市電/.test(modeLabel)) {
    if (bothMatch(NAGASAKI_AREA, fromName, toName) || /長崎/.test(cityText)) {
      return { operator: 'NAGASAKI_TRAM', alternativeOperators: ['CITY_BUS'] }
    }
    if (bothMatch(KUMAMOTO_AREA, fromName, toName) || /熊本/.test(cityText)) {
      return { operator: 'KUMAMOTO_TRAM', alternativeOperators: ['CITY_BUS'] }
    }
    return { operator: 'CITY_BUS', alternativeOperators: [] }
  }
  if (/巴士|公車/.test(modeLabel)) {
    return {
      operator: km >= 30 ? 'HIGHWAY_BUS' : 'CITY_BUS',
      alternativeOperators: km >= 30 ? [isKyushu ? 'JR_KYUSHU' : 'JR'] : [],
    }
  }
  if (/電車|線/.test(modeLabel)) {
    return { operator: isKyushu ? 'JR_KYUSHU' : 'JR', alternativeOperators: [] }
  }

  // ── 站名／城市範圍推測（modeLabel 只有「大眾運輸」等泛稱時）──
  const isAirportSegment = /機場|airport/i.test(names)
  if (isAirportSegment) {
    // 福岡機場↔市區是福岡地鐵機場線；其他機場段多為巴士／機場列車。
    if (/福岡機場/.test(names) && FUKUOKA_AREA.test(names.replace(/福岡機場/g, ''))) {
      return { operator: 'FUKUOKA_SUBWAY', alternativeOperators: ['CITY_BUS'] }
    }
    return {
      operator: 'CITY_BUS',
      alternativeOperators: ['AIRPORT_RAIL', 'HIGHWAY_BUS'],
    }
  }

  // JR 九州明確站點之間的移動（例如博多→南藏院已在上方處理，
  // 這裡處理門司港、別府、由布院等）。
  if (isKyushu && JR_KYUSHU_PLACES.test(names) && km >= 8) {
    return {
      operator: 'JR_KYUSHU',
      alternativeOperators: km >= 25 ? ['HIGHWAY_BUS'] : [],
    }
  }

  // 市區短程（座標框）：兩端都在同一市區框內才判市區營運商。
  if (km > 0 && km <= 15 && !/太宰府/.test(names)) {
    const boxOperator = cityBoxOperator(leg)
    if (boxOperator) return { operator: boxOperator, alternativeOperators: ['CITY_BUS'] }
  }
  // 市區短程：兩端都在同一城市範圍內才判市區營運商，
  // 跨城段（例如熊本→哥拉巴園）不會被長崎電車吃掉。
  if (km > 0 && km <= 12 && bothMatch(NAGASAKI_AREA, fromName, toName)) {
    return { operator: 'NAGASAKI_TRAM', alternativeOperators: ['CITY_BUS'] }
  }
  if (km > 0 && km <= 12 && bothMatch(KUMAMOTO_AREA, fromName, toName)) {
    return { operator: 'KUMAMOTO_TRAM', alternativeOperators: ['CITY_BUS'] }
  }
  if (km > 0 && km <= 15 && bothMatch(FUKUOKA_AREA, fromName, toName) && !/太宰府/.test(names)) {
    return { operator: 'FUKUOKA_SUBWAY', alternativeOperators: ['CITY_BUS'] }
  }
  if (km > 0 && km <= 15 && bothMatch(OKINAWA_MONORAIL_AREA, fromName, toName)) {
    return { operator: 'MONORAIL', alternativeOperators: ['CITY_BUS'] }
  }

  // 跨城長距離：主要判鐵路，高速巴士列為替代搭法，
  // 讓 JR 券與巴士券能在互斥群組裡公平比較。
  if (km >= 25) {
    return {
      operator: isKyushu ? 'JR_KYUSHU' : 'JR',
      alternativeOperators: ['HIGHWAY_BUS'],
    }
  }
  // 中短程市區移動（非九州特定城市）：地鐵為主、公車為替代。
  if (km > 0 && km <= 15) {
    return { operator: 'SUBWAY', alternativeOperators: ['CITY_BUS'] }
  }
  if (km > 15 && km < 25) {
    // 15–25km 認不出營運商就不硬猜，避免灌水任何一張券。
    return { operator: 'UNKNOWN', alternativeOperators: [] }
  }
  return { operator: 'UNKNOWN', alternativeOperators: [] }
}
