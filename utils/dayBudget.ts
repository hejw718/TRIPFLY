// 每日「餐飲門票」預算拆項（每人估算）：
// 原始資料只有每日總額，沒有逐項金額；這裡依當天站點類型與用餐時段
// 把總額拆成早餐／午餐／下午茶／晚餐／門票・體驗，讓人看得出錢花在哪。
// 拆項加總永遠等於每日總額；金額是粗估，頁面需標明「每人估算」與依據。

import { shortPlaceName } from './placeName'

export interface DayBudgetStopInput {
  name: string
  category?: string
  tags?: string[]
  startTime?: string
  note?: string
  estimatedCostTwd?: number
}

export interface DayBudgetItem {
  label: string
  detail: string
  amountTwd: number
}

const TICKET_RE =
  /樂園|迪士尼|環球影城|水族館|展望台|SKY|纜車|天空膠囊|海岸列車|汗蒸幕|韓服|皮膚管理|醫美|診所|溫泉|博物館|美術館|玉泉洞|沖繩世界|文化王國|鐘乳石|城堡|登塔|首爾塔|晴空塔/i

function startHour(startTime?: string): number | null {
  if (!startTime) return null
  const h = Number(startTime.split(':')[0])
  return Number.isNaN(h) ? null : h
}

interface Bucket {
  label: string
  weight: number
  details: string[]
}

export function dayBudgetBreakdown(
  stops: DayBudgetStopInput[],
  totalFoodTicketTwd: number,
): DayBudgetItem[] {
  if (!totalFoodTicketTwd || totalFoodTicketTwd <= 0) return []

  const buckets = new Map<string, Bucket>()
  const add = (label: string, weight: number, detail?: string) => {
    const bucket = buckets.get(label) || { label, weight: 0, details: [] }
    bucket.weight = Math.max(bucket.weight, weight)
    if (detail && !bucket.details.includes(detail)) bucket.details.push(detail)
    buckets.set(label, bucket)
  }

  for (const stop of stops) {
    const text = `${stop.name} ${stop.category || ''} ${(stop.tags || []).join(' ')} ${stop.note || ''}`
    const hour = startHour(stop.startTime)
    const name = shortPlaceName(stop.name)

    if (TICKET_RE.test(text)) {
      // 門票・體驗用站點本身的估算成本當權重，沒有就抓一個常見票價量級；
      // 不 continue：同一站通常也會在那個時段吃東西／喝咖啡，餐飲照樣計一筆
      add('門票・體驗', Math.max(500, stop.estimatedCostTwd || 800), name)
    }
    if (/機場|車站|換錢|退稅|寄放行李/.test(text) && !/吃|餐|咖啡/.test(stop.note || '')) {
      continue
    }
    // 純門票站（展望台、纜車）不硬算一餐；商圈／有寫吃喝的站才歸用餐時段
    const mealish =
      stop.category === '美食商圈' ||
      /咖啡|吃|餐|美食|小吃|烤肉|湯飯|市場|夜市/.test(text) ||
      !TICKET_RE.test(text)
    if (!mealish) continue
    // 全日樂園站：園內午餐，不因早上入園就歸早餐（與站點說明對齊）
    if (/樂園|迪士尼|環球影城/.test(text) && /全日|園內/.test(text)) {
      add('午餐', 550, name)
    } else if (hour === null) {
      add('餐飲小吃', 450, name)
    } else if (hour < 10) {
      add('早餐', 350, name)
    } else if (hour < 11) {
      add('早午餐・咖啡', 400, name)
    } else if (hour < 14) {
      add('午餐', 550, name)
    } else if (hour < 17) {
      add('下午茶・小吃', 300, name)
    } else {
      add('晚餐', 700, name)
    }
  }

  if (buckets.size === 0) {
    return [{ label: '餐飲門票', detail: '當天餐飲與門票合計', amountTwd: totalFoodTicketTwd }]
  }

  const order = ['早餐', '早午餐・咖啡', '午餐', '下午茶・小吃', '晚餐', '餐飲小吃', '門票・體驗']
  const list = [...buckets.values()].sort(
    (a, b) => order.indexOf(a.label) - order.indexOf(b.label),
  )
  const totalWeight = list.reduce((sum, b) => sum + b.weight, 0)
  // 依權重分配、取整到 10 元，尾差補進最大項，拆項加總 = 每日總額
  const amounts = list.map((b) => Math.max(0, Math.round((totalFoodTicketTwd * b.weight) / totalWeight / 10) * 10))
  const diff = totalFoodTicketTwd - amounts.reduce((sum, n) => sum + n, 0)
  const largestIdx = amounts.indexOf(Math.max(...amounts))
  amounts[largestIdx] += diff

  return list
    .map((b, i) => ({
      label: b.label,
      detail: b.details.slice(0, 2).join('、'),
      amountTwd: amounts[i],
    }))
    .filter((item) => item.amountTwd > 0)
}

export interface PlannerCostStop {
  name: string
  estimatedCostTwd?: number
  /** 查證過的資料庫景點：估價 0 代表免費；自己加、AI 給的站估價 0 代表不知道 */
  verified: boolean
}

/** 一天的交通費（每人、台幣）：搭車、計程車有估價的段加總；走路不算段，自駕不算 */
export interface PlannerTransportCost {
  amountTwd: number
  /** 算進去的段數 */
  legCount: number
  /** 要搭車但查不到票價（跨城、機場、沒有票價資料的城市）的段數 */
  unpricedCount: number
}

export interface PlannerDayCost {
  /** 已排站點的門票＋餐廳＋交通估算（每人、台幣，取整到 10 元） */
  totalTwd: number
  /** 沒有價格資料、沒算進去的站數 */
  unpricedCount: number
  /** 有估價的站，照當天順序 */
  items: Array<{ name: string; amountTwd: number }>
  /** 交通費；呼叫端沒給就不顯示 */
  transport?: PlannerTransportCost
}

/**
 * 規劃器每天的花費估算（每人）：逐站列出估價再加總。
 * 公開攻略頁的 dayBudgetBreakdown 是把作者寫的每日總額按餐別權重拆開；
 * 規劃器沒有總額，但每站有自己的估價，直接逐站列比較準。
 * 站點本身（門票、餐廳）加上呼叫端算好的交通費，不含住宿、機票；呼叫端先排除機場、住宿與交通假站。
 */
export function plannerDayCost(stops: PlannerCostStop[], transport?: PlannerTransportCost): PlannerDayCost {
  const items = stops
    .filter((s) => (s.estimatedCostTwd || 0) > 0)
    .map((s) => ({ name: shortPlaceName(s.name), amountTwd: Math.round(s.estimatedCostTwd!) }))
  const stopsTwd = items.reduce((sum, s) => sum + s.amountTwd, 0)
  const totalTwd = Math.round((stopsTwd + (transport?.amountTwd || 0)) / 10) * 10
  const unpricedCount = stops.filter((s) => !s.verified && !((s.estimatedCostTwd || 0) > 0)).length
  return { totalTwd, unpricedCount, items, ...(transport ? { transport } : {}) }
}
