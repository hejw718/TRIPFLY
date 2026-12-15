import type { ItineraryPassItem } from '~/types/travel'
import { classifyPass, shortPassName } from '~/utils/ticketBinding'

export type SegmentTicketMode = 'walk' | 'transit' | 'car' | 'taxi'

// 每段交通用什麼票：交通周遊券寫「適用：X」，租車段只寫「自駕」，
// 大眾運輸沒標套票就是單程票；步行與計程車不硬套票券。
export function segmentTicketLabel(
  mode: SegmentTicketMode,
  pass?: ItineraryPassItem | null,
  modeLabel = '',
): string | null {
  if (pass) {
    const kind = classifyPass(pass)
    if (kind === 'rental-car') {
      return mode === 'car' && !/計程車|taxi/i.test(modeLabel) ? '自駕' : null
    }
    if (kind === 'airport-transfer') {
      return mode === 'car' ? `適用：${shortPassName(pass)}` : null
    }
    if (kind !== 'transport-pass') return null
    return mode === 'transit' ? `適用：${shortPassName(pass)}` : null
  }
  return mode === 'transit' ? '單程票' : null
}


// 市區一日券／城市交通卡只綁自己城市的路段：複合目的地（北九州含
// 熊本・長崎・福岡）不能讓長崎電車券涵蓋福岡地鐵段、灌水回本判斷。
// 全國儲值卡（Suica／ICOCA／T-money／悠遊卡）不在此限。
const CITY_PASS_SCOPES: Array<{ pass: RegExp; area: RegExp }> = [
  { pass: /fukuoka-subway/, area: /福岡|博多|天神|太宰府|大濠|運河城|櫛田|中洲|百道|福岡塔/ },
  { pass: /dazaifu-nishitetsu/, area: /太宰府|天神|西鐵|二日市/ },
  { pass: /kumamoto-tram/, area: /熊本|水前寺|櫻之馬場|城彩苑/ },
  { pass: /nagasaki-tram/, area: /長崎|哥拉巴|和平公園|稻佐山|出島|大浦|眼鏡橋|諏訪|浦上/ },
  { pass: /sapporo-subway/, area: /札幌|大通|狸小路|円山|薄野|すすきの/ },
  { pass: /hakodate-tram/, area: /函館|五稜郭|湯之川|元町/ },
  { pass: /nagoya-subway/, area: /名古屋|榮|大須|金山/ },
  { pass: /hiroshima-tram/, area: /廣島|宮島|嚴島|原爆|平和紀念/ },
  { pass: /okayama-tram/, area: /岡山|後樂園/ },
  { pass: /sendai-subway/, area: /仙台|青葉|定禪寺/ },
  { pass: /yokohama-subway/, area: /橫濱|港未來|櫻木町|關內|中華街/ },
  { pass: /kamakura-enoden/, area: /鎌倉|江之島|長谷|七里濱|藤澤/ },
  { pass: /tokyo-subway/, area: /東京|淺草|上野|澀谷|新宿|銀座|池袋|秋葉原|築地|晴空塔|明治神宮|原宿|六本木|台場/ },
  { pass: /seoul-climate/, area: /首爾|明洞|弘大|江南|景福宮|南山|蠶室|聖水|廣藏|仁川/ },
  { pass: /busan-wowpass/, area: /釜山|海雲台|西面|南浦|甘川|廣安里|松島|金海/ },
  { pass: /auckland-athop/, area: /奧克蘭|auckland|天空塔|伊甸山|皇后街|mission bay/i },
  { pass: /wellington-snapper/, area: /威靈頓|wellington/i },
  { pass: /christchurch-metrocard/, area: /基督城|christchurch/i },
  { pass: /queenstown-beecard/, area: /皇后鎮|queenstown/i },
  { pass: /bangkok-bts|bangkok-rabbit/, area: /曼谷|bangkok|暹羅|siam|asok|素坤逸|sukhumvit|大皇宮|臥佛|鄭王廟|iconsiam|恰圖恰/i },
  { pass: /hcmc-metro/, area: /胡志明|saigon|濱城/i },
  { pass: /paris-navigo/, area: /巴黎|paris|羅浮宮|奧賽|艾菲爾|蒙馬特|凱旋門|塞納/i },
  { pass: /taipei-mrt/, area: /台北|西門|信義|士林|淡水|101|中正紀念堂/ },
  { pass: /kaohsiung-mrt/, area: /高雄|駁二|美麗島|左營|旗津|愛河/ },
  { pass: /tainan-bus/, area: /台南|赤崁|安平|孔廟|神農街/ },
]

// 公開編輯行程沒有逐段標記時，只把票綁到真正適用的路段：
// 機場票只用機場段、市區卡不用機場段、JR 只用鐵道／長距離、
// 租車只用自駕段、景點周遊券與單點門票不綁交通段。
/** 起點或終點是機場（只看站名，與 routeMath isAirportPlace 的名稱規則一致）：機場接送券只涵蓋這種路段 */
export function isAirportSegmentByName(fromName: string, toName: string): boolean {
  return /機場|airport/i.test(`${fromName} ${toName}`)
}

export function inferSegmentPass(
  passes: ItineraryPassItem[],
  segment: { modeLabel: string; fromName: string; toName: string; distanceKm?: number | null; fromCity?: string; toCity?: string },
): ItineraryPassItem | undefined {
  const modeLabel = segment.modeLabel || ''
  const hasTransitKeyword = /地鐵|公車|巴士|線|JR|電車|特急|纜車|單軌/.test(modeLabel)
  const isWalk = /步行/.test(modeLabel) && !hasTransitKeyword
  const isTaxi = /計程車|taxi/i.test(modeLabel) && !hasTransitKeyword
  const isSelfDrive = /自駕|開車/.test(modeLabel) && !hasTransitKeyword
  const isAirportSegment = isAirportSegmentByName(segment.fromName, segment.toName)
  if (isWalk) return undefined

  const scored: Array<{ pass: ItineraryPassItem; priority: number }> = []
  for (const pass of passes) {
    const kind = classifyPass(pass)
    if (kind === 'attraction-pass' || kind === 'single-ticket') continue
    if (kind === 'rental-car') {
      if (isSelfDrive) scored.push({ pass, priority: 0 })
      continue
    }
    if (kind === 'airport-transfer') {
      if ((isSelfDrive || isTaxi) && isAirportSegment) {
        scored.push({ pass, priority: 0 })
      }
      continue
    }
    if (isTaxi || isSelfDrive) continue

    const scope = CITY_PASS_SCOPES.find((rule) => rule.pass.test(pass.id))
    if (scope) {
      const cityText = [segment.fromCity, segment.toCity]
        .filter((city) => city && city.length <= 6)
        .join(' ')
      if (!scope.area.test(`${segment.fromName} ${segment.toName} ${cityText}`)) continue
      // 市區券不綁 JR／特急／新幹線跨城段（站名含城市名也不算）。
      if (/JR|特急|新幹線|高鐵|KTX/i.test(modeLabel)) continue
    }

    const text = `${pass.id} ${pass.name} ${pass.tag || ''}`
    const isAirportPass = /arex|rapi:t|skyliner|flybus|含機場|機場.*(票|列車|快線|巴士)/i.test(text)
    const isCityPass =
      /climate|氣候同行卡|wowpass|t-money|subway|地鐵|路面電車|市電|一日券|一日票|1日券|捷運|交通卡|儲值卡|icoca|suica|pasmo|at hop|snapper|metrocard|bee card|rabbit|navigo|悠遊卡|\bbts\b|江之電|公車一日/i.test(text)
    const isJrPass = /\bjr\b|-jr|鐵路周遊券|rail|korail/i.test(text)
    const isHighSpeedPass = /高鐵周遊|intercity/i.test(text)
    const isBusPass = /sunq/i.test(text)
    const isKeihanPass = /京阪/.test(text)
    const isMonorailPass = /單軌|yui rail|monorail/i.test(text)

    if (pass.id === 'pass-sanyo-shinkansen-hakata-kokura') {
      // 山陽新幹線單段車票只綁博多↔小倉，不套其他 JR 段（JR 九州券不涵蓋這段）。
      const names = `${segment.fromName} ${segment.toName}`
      if (/博多/.test(names) && /小倉/.test(names)) {
        scored.push({ pass, priority: 0 })
      }
    } else if (isAirportPass && isCityPass) {
      // Skyliner＋地鐵券這類組合票：機場段與市區段都精準綁定。
      scored.push({ pass, priority: isAirportSegment ? 0 : 2 })
    } else if (isAirportPass) {
      if (isAirportSegment) scored.push({ pass, priority: 0 })
    } else if (isKeihanPass) {
      if (
        /京阪/.test(modeLabel) ||
        /伏見稻荷|清水五條|祇園四條|出町柳/.test(`${segment.fromName} ${segment.toName}`)
      ) {
        scored.push({ pass, priority: 1 })
      }
    } else if (isJrPass) {
      if (
        /JR|特急|鐵路/.test(modeLabel) ||
        (!isAirportSegment && (segment.distanceKm || 0) >= 10)
      ) {
        scored.push({ pass, priority: 1 })
      }
    } else if (isBusPass) {
      // 巴士周遊券只綁巴士與跨城長距離，不打包地鐵／路面電車段。
      if (/巴士|公車/.test(modeLabel) || (segment.distanceKm || 0) >= 30) {
        scored.push({ pass, priority: 1 })
      }
    } else if (isHighSpeedPass) {
      // 高鐵／長途巴士通票只綁長距離移動，不打包市區短程。
      if (/高鐵|intercity|長途巴士/i.test(modeLabel) || (segment.distanceKm || 0) >= 30) {
        scored.push({ pass, priority: 1 })
      }
    } else if (isMonorailPass) {
      if (
        /單軌|yui rail|monorail/i.test(modeLabel) ||
        (/那霸機場|國際通|縣廳前|牧志|美榮橋|旭橋/.test(
          `${segment.fromName} ${segment.toName}`,
        ) &&
          (segment.distanceKm || 0) <= 15)
      ) {
        scored.push({ pass, priority: 1 })
      }
    } else if (isCityPass || /周遊券|觀光.*券|套票|通票|一日券/i.test(text)) {
      if (!isAirportSegment) scored.push({ pass, priority: 2 })
    }
  }
  return scored.sort((a, b) => a.priority - b.priority)[0]?.pass
}
