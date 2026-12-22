import type { Place } from '~/types/travel'

// 純交通樞紐（車站、機場、巴士中心）不是景點：AI 池偶爾把「名古屋車站」列成
// 2 小時景點佔掉名額。保守處理：名稱像交通站就不排，寧可漏掉也不要排車站。
const TRANSIT_HUB_RE = /車站|駅|station|機場|空港|airport|巴士中心|巴士總站|轉運站|客運站|バスセンター|バスターミナル|bus\s*terminal/i
export function isTransitHubSight(p: Pick<Place, 'name' | 'localName' | 'category'>): boolean {
  if (p.category === '交通樞紐') return true
  return TRANSIT_HUB_RE.test(p.name || '') || TRANSIT_HUB_RE.test(p.localName || '')
}
