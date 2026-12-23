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
  { id: 'tokyo-enoshima', label: '江之島・鎌倉', lat: 35.3095, lng: 139.51, radiusKm: 8, excursion: true, tourKeyword: '鎌倉 江之島 一日遊' }
]

/** 座標落在哪個近郊區（中心點＋半徑） */
export function dayTripAreaAt(lat: number, lng: number): DayTripArea | null {
  return DAY_TRIP_AREAS.find((a) => calculateDistanceKm(a.lat, a.lng, lat, lng) <= a.radiusKm) ?? null
}
