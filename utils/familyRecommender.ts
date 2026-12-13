import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { getPlacesByCity } from '~/data/places'
import { getInterestTagById } from '~/data/interestTags'
import { buildFlightAwareDays } from '~/utils/routeMath'
import type {
  FlightSchedule,
  Place,
  PlannerState,
  PublicItinerary
} from '~/types/travel'

// 家族成員結構定義
export interface FamilyComposition {
  adults: number // 爸爸媽媽
  seniors: number // 阿公阿嬤
  teens: number // 青少年
  kids: number // 小朋友
  toddlers: number // 小小孩
}

export interface RecommendedTripItem {
  itinerary: PublicItinerary
  matchScore: number
  reason: string
}

export interface FamilyRecommendation {
  totalMembers: number
  recommendedDaysMin: number
  recommendedDaysMax: number
  idealDays: number
  maxStopsPerDay: number
  paceLabel: string
  transportAdvice: string
  recommendedCityId: Place['cityId']
  recommendedCityName: string
  summaryReason: string
  rankedItineraries: RecommendedTripItem[]
}

/**
 * 產生行程的初始交通預設：釜山／首爾／東京／京阪神等城市型目的地
 * 一律先用大眾運輸（地鐵密集、停車貴），不因人多或有長輩就預設自駕；
 * 沖繩／四國這類景點分散、班次少的才在長輩／幼童同行時預設自駕。
 * 這只是初始預設，每一段仍可由使用者自己改。
 */
export function defaultTransportModeForCity(
  cityId: Place['cityId'],
  members: FamilyComposition
): 'transit' | 'car' {
  const drivingCities: Array<Place['cityId']> = ['okinawa', 'shikoku', 'jeju']
  const total = members.toddlers + members.kids + (members.teens || 0) + members.adults + members.seniors
  if (
    drivingCities.includes(cityId) &&
    total >= 4 &&
    (members.seniors > 0 || members.toddlers > 0)
  ) {
    return 'car'
  }
  return 'transit'
}

// 依據家族年齡結構與勾選的多選玩法標籤，計算最適合的天數、每日節奏與公開行程排序
export function recommendByFamily(
  members: FamilyComposition,
  selectedTagIds: string[] = []
): FamilyRecommendation {
  const toddlers = Math.max(0, members.toddlers)
  const kids = Math.max(0, members.kids)
  const teens = Math.max(0, members.teens || 0)
  const adults = Math.max(0, members.adults)
  const seniors = Math.max(0, members.seniors)
  const totalMembers = toddlers + kids + teens + adults + seniors

  const hasSeniors = seniors > 0
  const hasToddlers = toddlers > 0
  const hasKids = kids > 0
  const hasTeens = teens > 0
  const isThreeGen = hasSeniors && (hasToddlers || hasKids || hasTeens)

  // 1. 計算建議天數與每日景點上限
  let recommendedDaysMin = 3
  let recommendedDaysMax = 4
  let idealDays = 3
  let maxStopsPerDay = 4
  let paceLabel = '適中節奏'

  if (isThreeGen) {
    recommendedDaysMin = 4
    recommendedDaysMax = 5
    idealDays = 5
    maxStopsPerDay = 2
    paceLabel = '三代慢遊・寬鬆緩衝'
  } else if (hasSeniors) {
    recommendedDaysMin = 4
    recommendedDaysMax = 5
    idealDays = 5
    maxStopsPerDay = 2
    paceLabel = '孝親慢旅・少爬坡'
  } else if (hasToddlers) {
    recommendedDaysMin = 3
    recommendedDaysMax = 4
    idealDays = 4
    maxStopsPerDay = 2
    paceLabel = '親子推車友善・留午休'
  } else if (hasKids) {
    recommendedDaysMin = 4
    recommendedDaysMax = 5
    idealDays = 5
    maxStopsPerDay = 3
    paceLabel = '親子放電・主題體驗'
  } else if (totalMembers <= 2) {
    recommendedDaysMin = 1
    recommendedDaysMax = 3
    idealDays = 3
    maxStopsPerDay = 4
    paceLabel = '高效率快閃或輕旅行'
  }

  // 2. 交通建議
  let transportAdvice = '以地鐵與直達特急為主，搭配單站短程計程車最彈性。'
  if (totalMembers >= 4 && (hasSeniors || hasToddlers)) {
    transportAdvice = '4 人以上且有長輩或幼童，機場建議預約專車接送，市區短程直接搭計程車分攤最省體力。'
  } else if (hasSeniors) {
    transportAdvice = '優先選擇免多次轉乘的機場特急或利木津巴士，避免拖行李上下地鐵樓梯。'
  } else if (hasToddlers) {
    transportAdvice = '全程固定住同一間交通樞紐飯店（如難波、西面），減少收行李與移動次數。'
  }

  // 3. 幫每篇公開行程計算家族契合度與具體理由
  const rankedItineraries: RecommendedTripItem[] = PUBLIC_ITINERARIES.map((itinerary) => {
    let score = 70
    const reasons: string[] = []

    if (itinerary.cityId === 'shikoku') {
      if (hasSeniors) {
        score += 26
        reasons.push('平坦庭園＋纜車登城＋道後溫泉，長輩步數負擔最低')
      }
      if (isThreeGen) {
        score += 6
        reasons.push('每天僅排 2 站，三代同堂不趕車')
      }
      if (!hasSeniors && !hasToddlers && hasKids) {
        score -= 8
        reasons.push('步調較文靜，若小孩想玩遊樂園建議改選京阪神')
      }
    }

    if (itinerary.cityId === 'kansai') {
      if (hasKids || hasTeens) {
        score += 24
        reasons.push('含日本環球影城全日行程，小朋友與青少年最愛')
      }
      if (hasToddlers) {
        score += 12
        reasons.push('全程住難波免換飯店，機場南海電鐵直達推車友善')
      }
      if (hasSeniors && !hasKids) {
        score += 6
        reasons.push('京都古蹟與神戶港景觀豐富，建議刪減步行路段')
      }
      if (!hasSeniors && !hasKids && !hasToddlers) {
        score += 14
        reasons.push('經典購物、美食與古都一次滿足')
      }
    }

    if (itinerary.cityId === 'busan') {
      if (!hasSeniors && !hasToddlers && !hasKids) {
        score += 25
        reasons.push('成人輕旅行首選，海景膠囊列車與購物美食節奏俐落')
      } else if (hasKids || hasToddlers) {
        score += 14
        reasons.push('天空膠囊列車與海灘散步很受小朋友歡迎，計程車資親民')
      }
      if (hasSeniors) {
        score -= 10
        reasons.push('甘川洞文化村有階梯坡道，帶長輩建議改搭計程車直達觀景區')
      }
    }

    if (itinerary.cityId === 'tokyo') {
      if (hasKids || hasTeens) {
        score += 24
        reasons.push('收錄東京迪士尼全日行程，上野住宿進出機場最省時')
      }
    }

    if (itinerary.cityId === 'okinawa') {
      if (hasToddlers || isThreeGen) {
        score += 28
        reasons.push('機場直接取車自駕、美麗海水族館與平坦海景商場，親子與三代同堂最輕鬆')
      } else if (hasKids) {
        score += 20
        reasons.push('巨型鯨鯊水族館＋古宇利海灘＋美國村，小朋友放電首選')
      }
    }

    // 依據使用者勾選的多選玩法標籤（如醫美、溫泉、樂園、賞櫻、賞楓、寺廟古蹟）動態加權
    const matchedLabels: string[] = []
    for (const tagId of selectedTagIds) {
      const tagDef = getInterestTagById(tagId)
      if (!tagDef) continue
      if (tagDef.boostCities?.includes(itinerary.cityId)) {
        score += 12
        matchedLabels.push(tagDef.label)
      }
    }
    if (matchedLabels.length > 0) {
      reasons.unshift(`符合你勾選的「${matchedLabels.slice(0, 3).join('、')}」玩法偏好`)
    }

    return {
      itinerary,
      matchScore: Math.min(99, Math.max(55, score)),
      reason: reasons[0] || '動線順暢且交通轉乘單純'
    }
  }).sort((a, b) => b.matchScore - a.matchScore)

  const topTrip = rankedItineraries[0]?.itinerary || PUBLIC_ITINERARIES[0]

  // 4. 統整一句話推薦理由
  let summaryReason = `共 ${totalMembers} 位同行，建議安排 ${recommendedDaysMin}–${recommendedDaysMax} 天、每日最多 ${maxStopsPerDay} 個景點（不含機場與飯店）。`
  if (isThreeGen) {
    summaryReason = `三代同堂共 ${totalMembers} 人，建議安排 ${recommendedDaysMin}–${recommendedDaysMax} 天慢旅，每日景點控制在 ${maxStopsPerDay} 站以內（不含機場與飯店）兼顧長輩與孩童體力。`
  } else if (hasSeniors) {
    summaryReason = `包含 ${seniors} 位長輩同行，建議 ${recommendedDaysMin}–${recommendedDaysMax} 天、每日最多 ${maxStopsPerDay} 個景點（不含機場與飯店），優先安排溫泉、平坦庭園或纜車景點。`
  } else if (hasToddlers) {
    summaryReason = `攜帶 ${toddlers} 位幼童同行，建議 ${recommendedDaysMin}–${recommendedDaysMax} 天並固定住宿點，每日 ${maxStopsPerDay} 個景點（不含機場與飯店）預留午休與用餐彈性。`
  } else if (hasKids) {
    summaryReason = `親子同行共 ${totalMembers} 人，建議 ${recommendedDaysMin}–${recommendedDaysMax} 天，每日 ${maxStopsPerDay} 個景點（不含機場與飯店）穿插主題樂園或海景列車體驗。`
  }

  return {
    totalMembers,
    recommendedDaysMin,
    recommendedDaysMax,
    idealDays,
    maxStopsPerDay,
    paceLabel,
    transportAdvice,
    recommendedCityId: topTrip.cityId,
    recommendedCityName: topTrip.cityName,
    summaryReason,
    rankedItineraries
  }
}

// 依勾選的多選玩法標籤對候選景點加權排序
export function rankPlacesByInterestTags(
  places: Place[],
  selectedTagIds: string[] = []
): Place[] {
  if (selectedTagIds.length === 0) return [...places]

  const tagDefs = selectedTagIds
    .map((id) => getInterestTagById(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))

  return [...places].sort((a, b) => {
    const score = (p: Place) => {
      if (p.category === '交通樞紐') return 20
      let total = 0
      for (const def of tagDefs) {
        if (def.matchCategories?.includes(p.category)) total += 3
        if (p.tags.some((t) => def.matchTags.includes(t))) total += 5
      }
      return total
    }
    return score(b) - score(a)
  })
}

// 依據家族推薦結果直接產生客製化工作台初始排程（若有已知班機則自動鎖定機場進出與首尾日緩衝）
export function buildFamilyPlannerState(
  members: FamilyComposition,
  rec: FamilyRecommendation,
  flight?: FlightSchedule,
  selectedTagIds: string[] = []
): PlannerState {
  const cityPlaces = getPlacesByCity(rec.recommendedCityId)
  const tagDefs = selectedTagIds
    .map((id) => getInterestTagById(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))

  // 綜合家族友善程度與勾選玩法標籤加權排序
  const sortedPlaces = [...cityPlaces].sort((a, b) => {
    const scorePlace = (p: Place) => {
      let s = 0
      if (p.category === '交通樞紐') s += 20
      if (members.seniors > 0 && p.tags.includes('長輩友善')) s += 4
      if (members.seniors > 0 && p.tags.includes('溫泉')) s += 3
      if (members.kids > 0 && p.tags.includes('親子')) s += 4
      for (const def of tagDefs) {
        if (def.matchCategories?.includes(p.category)) s += 3
        if (p.tags.some((t) => def.matchTags.includes(t))) s += 5
      }
      return s
    }
    return scorePlace(b) - scorePlace(a)
  })

  const daysCount = rec.idealDays
  // 上限是「景點」數，不含機場；總量先裁到 天數×上限，產生結果才不會跟建議矛盾
  const airportPlace = sortedPlaces.find((p) => p.category === '交通樞紐')
  const sightPlaces = sortedPlaces.filter((p) => p.id !== airportPlace?.id)
  const selectedForTrip = [
    ...(airportPlace ? [airportPlace] : []),
    ...sightPlaces.slice(0, daysCount * rec.maxStopsPerDay)
  ]
  const smoothDays = buildFlightAwareDays(
    selectedForTrip,
    daysCount,
    flight,
    rec.maxStopsPerDay
  )

  const days = smoothDays.map((dayPlaces, idx) => ({
    dayNumber: idx + 1,
    title:
      flight && idx === 0
        ? `第 1 天（${flight.arrivalTime} 落地入境）`
        : flight && idx === daysCount - 1
          ? `第 ${idx + 1} 天（${flight.departureTime} 返程起飛）`
          : `第 ${idx + 1} 天（${rec.paceLabel}）`,
    placeIds: dayPlaces.map((p) => p.id)
  }))

  const memberParts: string[] = []
  if (members.adults > 0) memberParts.push(`${members.adults}大`)
  if (members.seniors > 0) memberParts.push(`${members.seniors}長輩`)
  if (members.kids + members.toddlers > 0) memberParts.push(`${members.kids + members.toddlers}小`)

  return {
    id: `family-${Date.now().toString(36)}`,
    title: `${rec.recommendedCityName} ${daysCount} 日家族行程（${memberParts.join('')}）`,
    cityId: rec.recommendedCityId,
    transportMode: defaultTransportModeForCity(rec.recommendedCityId, members),
    flight,
    days
  }
}
