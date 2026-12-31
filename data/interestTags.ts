import type { CityId, PlaceCategory } from '~/types/travel'

// 依地點與出發月份動態產出的多選玩法偏好定義
export interface InterestTagOption {
  id: string
  label: string
  seasonalBadge?: string
  matchTags: string[]
  matchCategories?: PlaceCategory[]
  boostCities?: CityId[]
  cities?: CityId[] // 未指定表示全城市通用
  months?: number[] // 未指定表示全年適用
}

const ALL_INTEREST_TAGS: InterestTagOption[] = [
  // 季節限定標籤（依出發月份動態出現）
  {
    id: 'sakura',
    label: '賞櫻花海',
    seasonalBadge: '春季限定',
    matchTags: ['賞櫻', '公園', '世界遺產', '日式庭園'],
    boostCities: ['kansai', 'tokyo', 'busan', 'seoul'],
    months: [3, 4]
  },
  {
    id: 'autumn-leaves',
    label: '賞楓銀杏',
    seasonalBadge: '秋季限定',
    matchTags: ['賞楓', '世界遺產', '日式庭園', '古城', '古蹟'],
    boostCities: ['kansai', 'shikoku', 'tokyo', 'seoul'],
    months: [10, 11, 12]
  },
  {
    id: 'summer-beach',
    label: '海灘玩水',
    seasonalBadge: '夏季推薦',
    matchTags: ['海景', '海灘', '港灣'],
    matchCategories: ['海景散步'],
    boostCities: ['okinawa', 'busan'],
    cities: ['okinawa', 'busan', 'shikoku'],
    months: [5, 6, 7, 8, 9]
  },
  {
    id: 'onsen',
    label: '溫泉泡湯',
    seasonalBadge: '秋冬最推',
    matchTags: ['溫泉', '長輩好走'],
    boostCities: ['shikoku'],
    cities: ['shikoku', 'kansai', 'tokyo'],
    months: [1, 2, 3, 10, 11, 12]
  },

  // 在地特色標籤（依國家／城市動態出現）
  {
    id: 'k-beauty',
    label: '設計選物與美妝',
    seasonalBadge: '韓國熱門',
    matchTags: ['選物', '購物', '美妝'],
    boostCities: ['seoul', 'busan'],
    cities: ['seoul', 'busan']
  },
  {
    id: 'jjimjilbang',
    label: '汗蒸幕放鬆',
    seasonalBadge: '韓國特色',
    matchTags: ['汗蒸幕', '購物', '長輩好走'],
    boostCities: ['busan', 'seoul'],
    cities: ['busan', 'seoul']
  },
  {
    id: 'theme-park',
    label: '主題樂園（迪士尼／USJ／樂天）',
    seasonalBadge: '親子熱門',
    matchTags: ['主題樂園', '親子'],
    boostCities: ['tokyo', 'kansai', 'seoul'],
    cities: ['tokyo', 'kansai', 'seoul']
  },
  {
    id: 'aquarium-island',
    label: '水族館與跨海跳島',
    seasonalBadge: '沖繩必玩',
    matchTags: ['親子', '海景', '必訪'],
    boostCities: ['okinawa'],
    cities: ['okinawa']
  },
  {
    id: 'udon-gorge',
    label: '讃岐烏龍麵與峽谷遊船',
    seasonalBadge: '四國特色',
    matchTags: ['烏龍麵', '秘境', '長輩好走'],
    boostCities: ['shikoku'],
    cities: ['shikoku']
  },
  {
    id: 'capsule-cable',
    label: '海岸膠囊列車與海上纜車',
    seasonalBadge: '釜山限定',
    matchTags: ['海景', '纜車', '必訪'],
    boostCities: ['busan'],
    cities: ['busan']
  },
  {
    id: 'sky-nightview',
    label: '高空展望台夜景',
    matchTags: ['夜景', '港灣'],
    boostCities: ['tokyo', 'kansai', 'seoul', 'busan'],
    cities: ['tokyo', 'kansai', 'seoul', 'busan']
  },
  {
    id: 'temple-heritage',
    label: '寺廟神社與古蹟',
    matchTags: ['寺廟', '神社', '世界遺產', '歷史', '古蹟', '古城', '韓服'],
    matchCategories: ['文化古蹟'],
    boostCities: ['kansai', 'shikoku', 'seoul', 'tokyo'],
    cities: ['kansai', 'shikoku', 'seoul', 'tokyo', 'busan']
  },
  {
    id: 'shopping',
    label: '逛街購物',
    matchTags: ['購物', '百貨', '藥妝'],
    matchCategories: ['美食商圈'],
    boostCities: ['tokyo', 'seoul', 'kansai', 'busan']
  },
  {
    id: 'local-food',
    label: '市場夜市美食',
    matchTags: ['美食', '小吃', '海鮮', '烏龍麵', '傳統市場'],
    matchCategories: ['美食商圈'],
    boostCities: ['busan', 'seoul', 'kansai', 'tokyo', 'okinawa']
  },
  {
    id: 'seaview-cafe',
    label: '海景咖啡漫步',
    matchTags: ['海景', '咖啡廳', '夜景', '海灘'],
    matchCategories: ['海景散步'],
    boostCities: ['okinawa', 'busan', 'shikoku']
  }
]

// 取得指定城市（或不限城市）與指定月份可用的玩法偏好選項清單
export function getAvailableInterestTags(
  month: number,
  cityId?: CityId
): InterestTagOption[] {
  return ALL_INTEREST_TAGS.filter((tag) => {
    const monthMatch = !tag.months || tag.months.includes(month)
    const cityMatch = !cityId || !tag.cities || tag.cities.includes(cityId)
    return monthMatch && cityMatch
  })
}

export function getInterestTagById(id: string): InterestTagOption | undefined {
  return ALL_INTEREST_TAGS.find((t) => t.id === id)
}

// 「想玩的類型」裡有三個其實跟「風格」同一件事：畫面上只顯示風格那一顆，
// 兩邊資料照舊都存、排行程照舊都讀（風格管關鍵字與步調，類型管景點標籤排序）。
// 規劃器第 1 步與建立行程問答共用，判斷只有這一份。
export const STYLE_FOR_INTEREST: Readonly<Record<string, string>> = {
  shopping: 'shopping',
  'local-food': 'food',
  'temple-heritage': 'culture',
}

/** 類型清單扣掉跟風格重複的那幾個 */
export function interestTagsWithoutStyleDuplicates(tags: InterestTagOption[]): InterestTagOption[] {
  return tags.filter((t) => !STYLE_FOR_INTEREST[t.id])
}

/** 風格那顆算不算勾著：風格本身或對應的類型任一個勾了就算（建立問答預設會勾類型） */
export function isMergedStyleChecked(styleId: string, styleIds: readonly string[], interestIds: readonly string[]): boolean {
  if (styleIds.includes(styleId)) return true
  return interestIds.some((id) => STYLE_FOR_INTEREST[id] === styleId)
}

/**
 * 按一下風格：風格跟對應的類型一起勾或一起取消。
 * availableInterestIds：這個城市、這個月份有的類型，勾的時候只補有的。
 */
export function toggleMergedStyle(
  styleId: string,
  styleIds: readonly string[],
  interestIds: readonly string[],
  availableInterestIds: readonly string[],
): { styleIds: string[]; interestIds: string[] } {
  const next = !isMergedStyleChecked(styleId, styleIds, interestIds)
  const paired = Object.keys(STYLE_FOR_INTEREST).filter((id) => STYLE_FOR_INTEREST[id] === styleId)
  const nextStyles = next ? [...new Set([...styleIds, styleId])] : styleIds.filter((id) => id !== styleId)
  const nextInterests = next
    ? [...new Set([...interestIds, ...paired.filter((id) => availableInterestIds.includes(id))])]
    : interestIds.filter((id) => !paired.includes(id))
  return { styleIds: nextStyles, interestIds: nextInterests }
}
