import type { Place } from '~/types/travel'
import { isPoolSnack } from '~/utils/poolBrowse'

/**
 * 城市攻略「移動時間試算」下拉只留景點與交通樞紐（機場車站），
 * 餐廳與點心小店拿掉（2026-12-28 使用者定，六個城市攻略同一元件）。
 * 分類跟清單頁一致：正餐是 category「知名餐廳」，點心咖啡走 isPoolSnack，
 * 其餘（景點／文化古蹟／海景散步／美食商圈／自然景觀／文化體驗）算景點。
 */
export function isEstimatorPlace(place: Pick<Place, 'category' | 'tags'> & { name?: string }): boolean {
  if (place.category === '交通樞紐') return true
  if (place.category === '知名餐廳') return false
  return !isPoolSnack(place)
}

export function estimatorPlaces<T extends Pick<Place, 'category' | 'tags'> & { name?: string }>(places: T[]): T[] {
  return places.filter(isEstimatorPlace)
}

export interface SuggestedRoute {
  label: string
  fareText?: string
}

/**
 * 建議路線只給有依據的：攻略 quickPairs 優先，其次 knownTransit 精確命中
 * （estimateTravelMinutes 的 isVerified 且線路名不是泛稱「大眾運輸」）。
 * 都沒有就回 null，頁面顯示誠實說明＋地圖連結，不空白也不亂給。
 */
export function suggestedRoute(
  preset: { recommendedLine: string; fareText?: string } | undefined | null,
  transit: { modeLabel: string; isVerified: boolean } | undefined | null
): SuggestedRoute | null {
  if (preset?.recommendedLine) return { label: preset.recommendedLine, fareText: preset.fareText }
  if (transit?.isVerified && transit.modeLabel && transit.modeLabel !== '大眾運輸') {
    return { label: transit.modeLabel }
  }
  return null
}

export function mapsDirectionsUrl(
  from: Pick<Place, 'lat' | 'lng'>,
  to: Pick<Place, 'lat' | 'lng'>
): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${to.lat},${to.lng}&travelmode=transit`
}
