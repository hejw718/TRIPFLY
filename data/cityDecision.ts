import type { CityId } from '~/types/travel'

/**
 * 城市攻略頁「三步決策」共用模組的城市設定。
 * 元件只認這份設定＋CityGuide 既有資料（機場路線、票券、FAQ、優惠券），
 * 新城市上線只要在這裡加一筆，不用重寫畫面。
 * 路線名稱必須跟 data/guides.ts 的 airportRoutes.name 完全一致，
 * 時間與票價一律讀 guides.ts 查證過的數字，這裡不重複填。
 */
export interface CityDecisionStayArea {
  id: string
  label: string
  /** 選這區為什麼順，一句話 */
  note: string
  /** 推薦的機場進城方式（guides.ts airportRoutes 的 name） */
  recommendedRouteName: string
  /** 為什麼推薦這條，一句話 */
  reason: string
  /** 排進行程時暫定住宿的出發點（虛線佔位卡座標，不顯示真實飯店） */
  lodgingHub: { name: string; nearestStation: string; lat: number; lng: number }
}

export interface CityDecisionConfig {
  citySlug: string
  cityId: CityId
  /** 預設天數（排進行程時帶入，使用者可在 STEP 2 改） */
  defaultDays: number
  stayAreas: CityDecisionStayArea[]
  /** STEP 2 用哪個 Pass 試算引擎；沒有試算的城市先不要加設定 */
  passCalculator: 'busan'
}

export const CITY_DECISION_CONFIGS: CityDecisionConfig[] = [
  {
    citySlug: 'busan',
    cityId: 'busan',
    defaultDays: 3,
    passCalculator: 'busan',
    stayAreas: [
      {
        id: 'haeundae',
        label: '海雲台',
        note: '出門就是海灘，行程都在東邊',
        recommendedRouteName: '機場巴士 1 號（海雲台・機張）',
        reason: '直達海雲台不用轉車，行李多、帶長輩小孩最省力；晚到先看目的地牌，往機張末班 21:40',
        lodgingHub: { name: '海雲台站', nearestStation: '海雲台站（2 號線）', lat: 35.1631, lng: 129.1636 },
      },
      {
        id: 'seomyeon',
        label: '西面',
        note: '1、2 號線交會，東西兩邊都跑',
        recommendedRouteName: '機場巴士 2 號（西面・釜田）',
        reason: '直達西面不用搬行李轉車；班次約 60–80 分鐘一班，銜接不上就改搭輕軌轉地鐵',
        lodgingHub: { name: '西面站', nearestStation: '西面站（1／2 號線）', lat: 35.1578, lng: 129.0596 },
      },
      {
        id: 'nampo',
        label: '南浦・札嘎其',
        note: '甘川洞、市場、光復路都在西邊',
        recommendedRouteName: '金海輕軌 ＋ 地鐵 2 號線',
        reason: '機場巴士 2 號不停釜山站；輕軌到沙上轉 2 號線、再到西面轉 1 號線往南浦，班次密不用等巴士',
        lodgingHub: { name: '南浦站', nearestStation: '南浦站（1 號線）', lat: 35.0987, lng: 129.0289 },
      },
      {
        id: 'undecided',
        label: '還沒決定',
        note: '先看交通，再決定住哪',
        recommendedRouteName: '金海輕軌 ＋ 地鐵 2 號線',
        reason: '班次最密、票價最低，西面、海雲台、南浦都接得上；住海雲台再考慮直達巴士',
        lodgingHub: { name: '西面站', nearestStation: '西面站（1／2 號線）', lat: 35.1578, lng: 129.0596 },
      },
    ],
  },
]

export function cityDecisionConfigFor(citySlug: string): CityDecisionConfig | null {
  return CITY_DECISION_CONFIGS.find((config) => config.citySlug === citySlug) || null
}
