// 近郊區：離住宿遠、本身是一個聚落的地方（姬路、有馬、奈良、神戶、京都北山、河口湖、江之島）。
// 自動排行程時一個區獨佔一天、整區排在同一天，不跟市區景點混排。
// 用中心點＋半徑判定，資料庫或 AI 補進來的同區新景點自動歸進來，不用逐筆標記。
// excursion：要搭長途交通專程去的（早上出發、當地午餐），沒指定時也可能自動排一天；
// 奈良、神戶是市區電車就到的代表區，只要求整區集中一天、不混排，不自動搶天數。
import { calculateDistanceKm } from '~/utils/routeMath'

export interface DayTripArea {
  id: string
  label: string
  lat: number
  lng: number
  radiusKm: number
  excursion: boolean
  /** 跟團一日遊的 Klook／KKday 搜尋字（公開行程頁與規劃器近郊日的比價小字） */
  tourKeyword?: string
}

export const DAY_TRIP_AREAS: DayTripArea[] = [
  { id: 'kansai-himeji', label: '姬路', lat: 34.8394, lng: 134.6939, radiusKm: 3, excursion: true, tourKeyword: '姬路城 一日遊' },
  { id: 'kansai-arima', label: '有馬溫泉', lat: 34.7978, lng: 135.2477, radiusKm: 2, excursion: true, tourKeyword: '有馬溫泉 一日遊' },
  { id: 'kansai-nara', label: '奈良', lat: 34.685, lng: 135.843, radiusKm: 4, excursion: false },
  { id: 'kansai-kobe', label: '神戶', lat: 34.69, lng: 135.19, radiusKm: 4, excursion: false },
  // 京都北山（八瀨・大原・貴船）：中心取三地之間、半徑 4.5km 圈進琉璃光院／三千院／貴船神社，
  // 比叡山延曆寺在圈外（約 4.96km）不誤圈；住京都市區時依通用規則（住宿 15km 內）不當近郊日
  { id: 'kansai-kyoto-north', label: '京都北山・大原貴船', lat: 35.1, lng: 135.8, radiusKm: 4.5, excursion: true }, // 跟團直達商品頁未查證到，不掛 tourKeyword
  { id: 'tokyo-fuji', label: '富士山・河口湖', lat: 35.4983, lng: 138.7688, radiusKm: 12, excursion: true, tourKeyword: '富士山 一日遊' },
  { id: 'tokyo-enoshima', label: '江之島・鎌倉', lat: 35.3095, lng: 139.51, radiusKm: 8, excursion: true, tourKeyword: '鎌倉 江之島 一日遊' },
  // 橫濱（2026-12-25 建池後補）：距東京市區約 33km、東急東橫線約 30 分，
  // 屬市區電車就到的代表區（同奈良、神戶），整區同一天、不跟市區混排，但不自動搶天數。
  // 中心取 23 站重心，半徑 6km（最遠一站 3.71km，10km 內不會誤圈其他東京景點，只圈到 tokyo-yokohama 自己）
  { id: 'tokyo-yokohama', label: '橫濱', lat: 35.4467, lng: 139.6403, radiusKm: 6, excursion: false },
  // 北海道（2026-12-23）：小樽離札幌 JR 約 35 分，當市區延伸日整區同一天即可（excursion false）；
  // 旭川／美瑛富良野／登別洞爺都要專程搭特急，excursion 一日遊、當地午餐。
  // 半徑取捨：旭川區圈動物園＋市區＋上野農場，不圈到美瑛（拼布之路在圈外）；
  // 美瑛富良野區中心取兩地之間、半徑 35km 圈進青池到麓鄉之森，旭川市區站在圈外；
  // 登別洞爺區中心取兩溫泉之間，尼克斯／時代村在登別站側也圈進來（同區同一天、不混札幌函館市區）
  { id: 'hokkaido-otaru', label: '小樽', lat: 43.1988, lng: 141.0029, radiusKm: 10, excursion: false },
  { id: 'hokkaido-asahikawa', label: '旭川', lat: 43.8, lng: 142.4, radiusKm: 18, excursion: true },
  { id: 'hokkaido-biei-furano', label: '美瑛・富良野', lat: 43.45, lng: 142.42, radiusKm: 35, excursion: true },
  { id: 'hokkaido-noboribetsu-toya', label: '登別・洞爺湖', lat: 42.53, lng: 140.98, radiusKm: 16, excursion: true },
  // 大沼離函館市區約 28km、JR 約半小時，整區同一天不混函館市區（2026-12-23 補池）
  { id: 'hokkaido-onuma', label: '大沼公園', lat: 41.98, lng: 140.675, radiusKm: 6, excursion: true },
  // 名古屋近郊（2026-12-26 補池）：伊勢・鳥羽距名古屋市區約 90–110km、近鐵特急
  // 1.5 小時級，鳥羽水族館＋內宮＋托福橫丁同一區排整天、不混名古屋市區；
  // 中心取內宮與鳥羽之間、半徑 8km 圈三站（彼此約 11km，excursionSet 同區站距上限 15km 內）。
  // 白川鄉直達高速巴士約 2 小時 40 分、全席預約，專程一日遊獨佔整天。
  // 跟團直達商品頁未查證，不掛 tourKeyword
  { id: 'nagoya-ise-toba', label: '伊勢・鳥羽', lat: 34.468, lng: 136.785, radiusKm: 8, excursion: true },
  { id: 'nagoya-shirakawa', label: '白川鄉', lat: 36.2572, lng: 136.9063, radiusKm: 4, excursion: true },
  // 天橋立・伊根（2026-12-27 補池）：京都特急／高速巴士約 2 小時、大阪高速巴士
  // 約 2 小時 40 分，整天專程；中心取沙洲與伊根之間、半徑 10km 圈進文珠側
  // （View Land／智恩寺）、傘松公園與伊根舟屋。美山在南丹山區不同方向，不圈。
  // 跟團直達商品頁未查證，不掛 tourKeyword
  { id: 'kansai-amanohashidate', label: '天橋立・伊根', lat: 35.612, lng: 135.237, radiusKm: 10, excursion: true },
  // 岡山一帶（2026-12-27 建池）：住岡山站，廣島・宮島與尾道・福山都是新幹線／JR
  // 專程一日遊，整天獨佔、不混岡山倉敷市區、不排抵達回程日。兩區中心取兩地之間、
  // 半徑 10km 圈進兩端（原爆圓頂館⇄嚴島神社約 16km、尾道⇄福山城約 17km，
  // 同區站距上限 15km 讓生成自然拆成各自一天，不硬塞同一天）。
  // 倉敷離岡山站 JR 約 17 分、福山新幹線約 20 分，屬市區延伸半天到一天，不圈近郊區；
  // 廣島／宮島／尾道各自一區專程一天（同日硬塞廣島＋宮島正是海巡帖被留言說太趕的排法）。
  // 跟團直達商品頁未查證，不掛 tourKeyword
  { id: 'okayama-hiroshima', label: '廣島', lat: 34.397, lng: 132.457, radiusKm: 6, excursion: true },
  { id: 'okayama-miyajima', label: '宮島', lat: 34.296, lng: 132.322, radiusKm: 4, excursion: true },
  { id: 'okayama-onomichi', label: '尾道', lat: 34.408, lng: 133.196, radiusKm: 5, excursion: true },
  { id: 'busan-gyeongju', label: '慶州', lat: 35.8347, lng: 129.219, radiusKm: 14, excursion: true }
]

/** 座標落在哪個近郊區（中心點＋半徑） */
export function dayTripAreaAt(lat: number, lng: number): DayTripArea | null {
  return DAY_TRIP_AREAS.find((a) => calculateDistanceKm(a.lat, a.lng, lat, lng) <= a.radiusKm) ?? null
}
