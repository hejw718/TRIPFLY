<script setup lang="ts">
import PlaceAutocomplete from '~/components/place/PlaceAutocomplete.vue'
import CityEditorialIllustration from '~/components/visual/CityEditorialIllustration.vue'
import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { CITY_GUIDES } from '~/data/guides'
import { PLACES, getPlaceById, getPlacesByCity } from '~/data/places'
import { getAvailableInterestTags, getInterestTagById } from '~/data/interestTags'
import {
  buildFlightAwareDays,
  buildSmoothDaysFromPlaces,
  encodePlannerSharePayload
} from '~/utils/routeMath'
import {
  rankPlacesByInterestTags,
  recommendByFamily,
  type FamilyComposition
} from '~/utils/familyRecommender'
import type { CityId, Place, PlannerState, PublicItinerary } from '~/types/travel'

const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')
const defaultOgImage = 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80'

useSeoMeta({
  title: '免費旅遊排程工具與順路範本行程',
  description:
    '免登入，4 步驟排好順路自由行行程、交通套票與已購票券，精選釜山、首爾、京阪神、東京、沖繩、四國實戰攻略，一鍵輸出 Excel 或旅行手冊。',
  ogTitle: '旅跡 TripFly — 免費旅遊排程工具與順路範本行程',
  ogDescription:
    '免登入，把想去的景點排成不繞路的動線。支援即時交通試算、旅途延誤順延與 Excel／日系手冊輸出。',
  ogUrl: `${siteUrl}/`,
  ogImage: defaultOgImage,
  twitterImage: defaultOgImage
})

useHead(() => ({
  link: [{ rel: 'canonical', href: `${siteUrl}/` }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: '旅跡 TripFly',
        url: `${siteUrl}/`,
        description: '免登入自由行順路排程工具與日本、韓國實戰範本行程。'
      })
    },
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: '範本行程',
        itemListElement: PUBLIC_ITINERARIES.map((item, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${siteUrl}/itinerary/${item.slug}`,
          name: item.title
        }))
      })
    }
  ]
}))

const router = useRouter()
const { trackEvent } = useAnalytics()

// 單一主線四步驟引導排程精靈
const currentStep = ref<1 | 2 | 3 | 4>(1)
const userTouchedCity = ref(false)
const userTouchedDays = ref(false)

// Step 1：同行家族成員與出發日期（自動推算出發月份與季節）
const familyMembers = reactive<FamilyComposition>({
  adults: 2,
  seniors: 2,
  kids: 0,
  toddlers: 0
})

// 預設出發日為兩週後
function getDefaultStartDate(): string {
  const d = new Date()
  d.setDate(d.getDate() + 14)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const startDate = ref<string>(getDefaultStartDate())
const travelMonth = computed<number>(() => {
  const m = Number(startDate.value.split('-')[1])
  return Number.isNaN(m) || m < 1 || m > 12 ? 4 : m
})

const endDateLabel = computed(() => {
  const parts = startDate.value.split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return ''
  const d = new Date(parts[0], parts[1] - 1, parts[2])
  d.setDate(d.getDate() + Math.max(0, selectedDays.value - 1))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})

const familyRows: Array<{
  key: keyof FamilyComposition
  label: string
  ageHint: string
}> = [
  { key: 'adults', label: '成人', ageHint: '13–64 歲' },
  { key: 'seniors', label: '長輩', ageHint: '65 歲以上' },
  { key: 'kids', label: '學齡兒童', ageHint: '6–12 歲' },
  { key: 'toddlers', label: '幼童', ageHint: '0–5 歲' }
]

// Step 2：目的地城市、天數、選填已知班機與下榻飯店
const selectedCity = ref<CityId>('shikoku')
const selectedDays = ref<number>(5)
const hasKnownFlight = ref(false)
const flightArrivalTime = ref('13:30')
const flightDepartureTime = ref('16:00')
const selectedHotel = ref<Place | null>(null)

function handleSelectHotel(place: Place) {
  selectedHotel.value = {
    ...place,
    id: `hotel-${selectedCity.value}-${Date.now().toString(36)}`,
    category: '住宿區域',
    stayMinutes: 45,
    openHours: 'Check-in 15:00 / Check-out 11:00'
  }
}

// Step 3：依城市與月份動態產出的多選玩法 ＋ Google Maps 風格必去口袋景點清單
const selectedInterestIds = ref<string[]>(['temple-heritage', 'local-food'])
const selectedWishlist = ref<Array<{ place: Place; isCustom: boolean }>>([])

// 切換城市時清除跨城市的必去口袋名單與住宿飯店
watch(selectedCity, (newCity) => {
  selectedWishlist.value = selectedWishlist.value.filter(
    (item) => item.place.cityId === newCity
  )
  if (selectedHotel.value && selectedHotel.value.cityId !== newCity) {
    selectedHotel.value = null
  }
})

function addWishlistPlace(place: Place, isCustom: boolean) {
  if (selectedWishlist.value.some((item) => item.place.id === place.id || item.place.name === place.name)) {
    return
  }
  selectedWishlist.value.push({ place, isCustom })
}

function removeWishlistPlace(placeId: string) {
  selectedWishlist.value = selectedWishlist.value.filter(
    (item) => item.place.id !== placeId
  )
}

const matchedWishlistPlaces = computed<Place[]>(() =>
  selectedWishlist.value.map((item) => item.place)
)

const cityOptions: Array<{
  id: CityId
  code: string
  label: string
  shortName: string
  hint: string
}> = [
  { id: 'busan', code: 'PUS', label: '韓國・釜山', shortName: '釜山', hint: '海景膠囊列車、山城與夜市' },
  { id: 'seoul', code: 'ICN', label: '韓國・首爾', shortName: '首爾', hint: '明洞聖水洞咖啡、選物與韓屋' },
  { id: 'kansai', code: 'KIX', label: '日本・京阪神', shortName: '京阪神', hint: '大阪難波、京都古蹟與神戶港' },
  { id: 'tokyo', code: 'NRT', label: '日本・東京', shortName: '東京', hint: '淺草晴空塔、澀谷新宿與迪士尼' },
  { id: 'okinawa', code: 'OKA', label: '日本・沖繩', shortName: '沖繩', hint: '美麗海水族館、美國村與自駕' },
  { id: 'shikoku', code: 'TAK', label: '日本・四國', shortName: '四國', hint: '高松庭園、烏龍麵與道後溫泉' }
]

const wizardSteps = [
  { step: 1 as const, label: '成員與日期' },
  { step: 2 as const, label: '城市與天數' },
  { step: 3 as const, label: '想玩的類型' },
  { step: 4 as const, label: '確認產生' }
]

// 即時家族推薦結果（隨成員與勾選興趣即時連動）
const familyRec = computed(() =>
  recommendByFamily(familyMembers, selectedInterestIds.value)
)

// 只要使用者還沒手動覆寫城市或天數，系統就自動將家族最佳建議帶入 Step 2
watch(
  familyRec,
  (rec) => {
    if (!userTouchedCity.value) {
      selectedCity.value = rec.recommendedCityId
    }
    if (!userTouchedDays.value) {
      selectedDays.value = rec.idealDays
    }
  },
  { immediate: true }
)

const cityAvailableTags = computed(() =>
  getAvailableInterestTags(travelMonth.value, selectedCity.value)
)

// 切換月份或城市時，自動清除當前不適用的已勾選標籤
watch([travelMonth, selectedCity], () => {
  const validIds = new Set(cityAvailableTags.value.map((t) => t.id))
  selectedInterestIds.value = selectedInterestIds.value.filter((id) => validIds.has(id))
})

const currentFlightPayload = computed(() =>
  hasKnownFlight.value
    ? { arrivalTime: flightArrivalTime.value, departureTime: flightDepartureTime.value }
    : undefined
)

const selectedCityMeta = computed(
  () => cityOptions.find((c) => c.id === selectedCity.value) || cityOptions[0]
)

const selectedInterestLabels = computed(() =>
  selectedInterestIds.value
    .map((id) => getInterestTagById(id)?.label)
    .filter((label): label is string => Boolean(label))
)

const memberSummaryText = computed(() => {
  const parts: string[] = []
  if (familyMembers.adults > 0) parts.push(`${familyMembers.adults} 位成人`)
  if (familyMembers.seniors > 0) parts.push(`${familyMembers.seniors} 位長輩`)
  if (familyMembers.kids > 0) parts.push(`${familyMembers.kids} 位學齡兒童`)
  if (familyMembers.toddlers > 0) parts.push(`${familyMembers.toddlers} 位幼童`)
  return parts.join('、')
})

function adjustMember(key: keyof FamilyComposition, delta: -1 | 1) {
  const next = familyMembers[key] + delta
  if (next < 0 || next > 10) return
  if (delta < 0 && familyRec.value.totalMembers <= 1) return
  familyMembers[key] = next
}

function selectCityManually(cityId: CityId) {
  userTouchedCity.value = true
  selectedCity.value = cityId
}

function selectDaysManually(days: number) {
  userTouchedDays.value = true
  selectedDays.value = days
}

function toggleInterestTag(tagId: string) {
  if (selectedInterestIds.value.includes(tagId)) {
    selectedInterestIds.value = selectedInterestIds.value.filter((id) => id !== tagId)
  } else {
    selectedInterestIds.value = [...selectedInterestIds.value, tagId]
  }
}

const generatingTrip = ref(false)

// 整合四步驟所有條件：若含自訂必去景點先透過免費 /api/geocode 抓真實經緯度，再 100% 鎖定排入並順路分天
async function handleWizardGenerate() {
  generatingTrip.value = true
  try {
    const rawCityPlaces = getPlacesByCity(selectedCity.value)
    const airport = rawCityPlaces.find((p) => p.category === '交通樞紐' || p.tags.includes('機場'))
    const nonAirportPool = rawCityPlaces.filter((p) => p.id !== airport?.id)
    const rankedByTags = rankPlacesByInterestTags(nonAirportPool, selectedInterestIds.value)

    // 家族友善度加權
    const recommendedPool = [...rankedByTags].sort((a, b) => {
      const bonus = (p: Place) => {
        let s = 0
        if (familyMembers.seniors > 0 && p.tags.includes('長輩友善')) s += 4
        if (familyMembers.kids + familyMembers.toddlers > 0 && p.tags.includes('親子')) s += 4
        return s
      }
      return bonus(b) - bonus(a)
    })

    // 取出已透過 Google Maps 風格自動補全選取的必去口袋景點（全部已有真實經緯度）
    const resolvedCustomPlaces = selectedWishlist.value
      .filter((item) => item.isCustom)
      .map((item) => item.place)

    const daysCount = Math.max(1, Math.min(5, selectedDays.value))
    const wishlistAll = selectedWishlist.value.map((item) => item.place)
    const wishlistIds = new Set(wishlistAll.map((p) => p.id))

    const targetSightCount = Math.max(
      wishlistAll.length,
      daysCount * familyRec.value.maxStopsPerDay
    )
    const fillerSights = recommendedPool
      .filter((p) => !wishlistIds.has(p.id))
      .slice(0, Math.max(0, targetSightCount - wishlistAll.length))

    const selectedPlacesForTrip: Place[] = [
      ...(airport ? [airport] : []),
      ...wishlistAll,
      ...fillerSights
    ]

    const effectiveMaxPerDay = Math.max(
      familyRec.value.maxStopsPerDay,
      Math.ceil(selectedPlacesForTrip.length / daysCount)
    )

    const smoothDays = buildFlightAwareDays(
      selectedPlacesForTrip,
      daysCount,
      currentFlightPayload.value,
      effectiveMaxPerDay
    )

    const hotelPlace = selectedHotel.value
    const days = smoothDays.map((dayPlaces, idx) => {
      const ids = dayPlaces.map((p) => p.id)
      // 若使用者有設定飯店：Day 1 結尾自動回飯店 Check-in，其餘非首日由飯店出發
      if (hotelPlace) {
        if (idx === 0 && daysCount > 1) {
          ids.push(hotelPlace.id)
        } else if (idx > 0) {
          ids.unshift(hotelPlace.id)
        }
      }
      return {
        dayNumber: idx + 1,
        title:
          currentFlightPayload.value && idx === 0
            ? `第 1 天（${currentFlightPayload.value.arrivalTime} 落地入境）`
            : currentFlightPayload.value && idx === daysCount - 1
              ? `第 ${idx + 1} 天（${currentFlightPayload.value.departureTime} 返程起飛）`
              : `第 ${idx + 1} 天（${familyRec.value.paceLabel}）`,
        placeIds: ids
      }
    })

    const state: PlannerState = {
      id: `trip-${Date.now().toString(36)}`,
      title: `${travelMonth.value} 月${selectedCityMeta.value.shortName} ${daysCount} 日客製路線`,
      cityId: selectedCity.value,
      startDate: startDate.value,
      transportMode:
        familyRec.value.totalMembers >= 4 &&
        (familyMembers.seniors > 0 || familyMembers.toddlers > 0)
          ? 'car'
          : 'transit',
      flight: currentFlightPayload.value,
      hotel: hotelPlace || undefined,
      customPlaces: hotelPlace
        ? [...resolvedCustomPlaces, hotelPlace]
        : resolvedCustomPlaces,
      days
    }

    trackEvent('quick_generate_trip', {
      mode: 'wizard',
      city: selectedCity.value,
      days: daysCount,
      month: travelMonth.value,
      total_members: familyRec.value.totalMembers,
      tags_count: selectedInterestIds.value.length,
      wishlist_count: wishlistAll.length
    })

    const token = encodePlannerSharePayload(state)
    router.push(`/planner/${state.id}?data=${token}`)
  } finally {
    generatingTrip.value = false
  }
}

// 下半部公開行程誌清單（站方精選 ＋ 旅人公開分享）
const { data: allItineraries } = await useFetch<PublicItinerary[]>('/api/itineraries', {
  default: () => PUBLIC_ITINERARIES
})

const activeFilter = ref<'all' | 'community' | '韓國' | '日本'>('all')
const activeDaysFilter = ref<'all' | 1 | 3 | 4 | 5>('all')

const filteredItineraries = computed(() => {
  let list = allItineraries.value || PUBLIC_ITINERARIES
  if (activeFilter.value === 'community') {
    list = list.filter((item) => item.isCommunity)
  } else if (activeFilter.value !== 'all') {
    list = list.filter((item) => item.country === activeFilter.value)
  }
  if (activeDaysFilter.value !== 'all') {
    list = list.filter((item) => item.daysCount === activeDaysFilter.value)
  }
  return list
})

const communityCount = computed(
  () => (allItineraries.value || []).filter((item) => item.isCommunity).length
)

function getRoutePreviewStops(trip: PublicItinerary): string[] {
  const names: string[] = []
  for (const day of trip.days) {
    for (const stop of day.stops) {
      const place = getPlaceById(stop.placeId)
      if (place && !names.includes(place.name)) {
        names.push(place.name.replace(/（.*?）/g, ''))
      }
      if (names.length >= 4) return names
    }
  }
  return names
}

// 各城市精選旅遊氛圍封面圖（Unsplash 高畫質實景）
const CITY_COVER_IMAGES: Record<CityId, string> = {
  tokyo: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=900&q=80',
  kansai: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=900&q=80',
  busan: 'https://commons.wikimedia.org/wiki/Special:FilePath/Gamcheon_Culture_Village.jpg?width=1200',
  seoul: 'https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=900&q=80',
  okinawa: 'https://images.unsplash.com/photo-1590523741831-ab7e8b8f9c7f?auto=format&fit=crop&w=900&q=80',
  shikoku: 'https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=900&q=80'
}

function getCityCover(cityId: CityId): string {
  return CITY_COVER_IMAGES[cityId] || CITY_COVER_IMAGES.tokyo
}

// 控制首屏單行規劃列下方的「進階條件（玩法／必去景點／住宿／班機）」展開收合
const showAdvancedOptions = ref(false)
</script>

<template>
  <div class="bg-[#F4F7F9] text-[#1E3240]">
    <!-- ==================== 1. 居中大氣首屏 ＋ 單行膠囊規劃列（徹底告別左文右表單） ==================== -->
    <section class="bg-white border-b border-[#D7E1E8]">
      <div class="max-w-5xl mx-auto px-5 sm:px-8 pt-14 pb-12 md:pt-20 md:pb-16">
        <!-- 居中大器標題區 -->
        <div class="max-w-2xl mx-auto text-center space-y-4">
          <p class="font-mono-num text-[11px] uppercase tracking-[0.24em] text-[#4A6B5D]">
            TRIPFLY · FREE ROUTE PLANNER
          </p>
          <h1 class="text-3xl sm:text-5xl text-[#1E3240] leading-[1.24] tracking-[-0.01em]">
            把想去的景點，<br />
            排成一條不繞路的動線。
          </h1>
          <p class="text-sm sm:text-[15px] text-[#5D7485] leading-[1.8]">
            免登入，幾秒排好順路行程與交通套票；出發當天切換旅途模式，隨時掌握最晚出發倒數與延誤順延。
          </p>
        </div>

        <!-- 核心互動：像頂級旅遊產品一樣的「單行橫向規劃列」 -->
        <div class="mt-9 max-w-4xl mx-auto">
          <div class="rounded-2xl sm:rounded-full bg-white border border-[#C9D6DF] p-2 shadow-[0_14px_40px_-24px_rgba(30,50,64,0.22)]">
            <div class="grid grid-cols-1 sm:grid-cols-12 items-center divide-y sm:divide-y-0 sm:divide-x divide-[#E6EEF3]">
              <!-- 欄位 1：目的地 -->
              <div class="sm:col-span-3 px-4 py-2.5">
                <label for="bar-city" class="block font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#7B91A1]">
                  DESTINATION
                </label>
                <select
                  id="bar-city"
                  :value="selectedCity"
                  class="mt-0.5 w-full bg-transparent text-sm text-[#1E3240] focus:outline-none cursor-pointer"
                  @change="selectCityManually(($event.target as HTMLSelectElement).value as CityId)"
                >
                  <option v-for="city in cityOptions" :key="city.id" :value="city.id">
                    {{ city.label }}
                  </option>
                </select>
              </div>

              <!-- 欄位 2：出發日期 -->
              <div class="sm:col-span-3 px-4 py-2.5">
                <label for="bar-date" class="block font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#7B91A1]">
                  DEPARTURE
                </label>
                <input
                  id="bar-date"
                  v-model="startDate"
                  type="date"
                  class="mt-0.5 w-full bg-transparent font-mono-num text-sm text-[#1E3240] focus:outline-none cursor-pointer"
                />
              </div>

              <!-- 欄位 3：天數 -->
              <div class="sm:col-span-2 px-4 py-2.5">
                <label for="bar-days" class="block font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#7B91A1]">
                  DURATION
                </label>
                <select
                  id="bar-days"
                  :value="selectedDays"
                  class="mt-0.5 w-full bg-transparent font-mono-num text-sm text-[#1E3240] focus:outline-none cursor-pointer"
                  @change="selectDaysManually(Number(($event.target as HTMLSelectElement).value))"
                >
                  <option v-for="d in [1, 2, 3, 4, 5]" :key="d" :value="d">
                    {{ d }} 天 {{ Math.max(0, d - 1) }} 夜
                  </option>
                </select>
              </div>

              <!-- 欄位 4：旅伴人數（點擊直接展開設定） -->
              <button
                type="button"
                class="sm:col-span-2 px-4 py-2.5 text-left hover:bg-[#F4F7F9]/70 transition-colors"
                @click="showAdvancedOptions = !showAdvancedOptions"
              >
                <span class="block font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#7B91A1]">
                  TRAVELERS
                </span>
                <span class="mt-0.5 block text-sm text-[#1E3240] truncate">
                  {{ familyRec.totalMembers }} 人 · {{ selectedInterestIds.length ? `${selectedInterestIds.length}項玩法` : '自訂' }}
                </span>
              </button>

              <!-- 欄位 5：主行動按鈕 -->
              <div class="sm:col-span-2 p-1.5 sm:pl-2">
                <button
                  type="button"
                  :disabled="generatingTrip"
                  class="w-full rounded-xl sm:rounded-full bg-[#1E3240] hover:bg-[#4A6B5D] text-white text-xs sm:text-[13px] tracking-wide py-3.5 px-4 transition-colors disabled:opacity-60"
                  @click="handleWizardGenerate"
                >
                  {{ generatingTrip ? '規劃中...' : '產生行程 →' }}
                </button>
              </div>
            </div>
          </div>

          <!-- 規劃列下方：輕巧功能列（展開細項 ／ 空白排程 ／ 交通試算） -->
          <div class="mt-3.5 flex flex-wrap items-center justify-between gap-3 px-2 text-xs text-[#5D7485]">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 text-[#1E3240] hover:text-[#4A6B5D] transition-colors"
              @click="showAdvancedOptions = !showAdvancedOptions"
            >
              <span>{{ showAdvancedOptions ? '− 收合細項設定' : '+ 自訂旅伴、當季玩法、必去口袋、飯店與班機' }}</span>
              <span
                v-if="selectedWishlist.length > 0 || selectedHotel || hasKnownFlight"
                class="rounded-full bg-[#E3ECE6] text-[#4A6B5D] px-2 py-0.5 text-[10px]"
              >
                已自訂
              </span>
            </button>

            <div class="flex items-center gap-5">
              <NuxtLink to="/planner/new" class="hover:text-[#1E3240] transition-colors">
                從空白開始排 →
              </NuxtLink>
              <NuxtLink to="/guides/osaka-kyoto" class="hover:text-[#1E3240] transition-colors">
                機場交通試算
              </NuxtLink>
            </div>
          </div>

          <!-- 優雅展開的進階細項抽屜（預設收合，不佔首屏版面！） -->
          <div
            v-if="showAdvancedOptions"
            class="mt-4 rounded-2xl bg-[#F4F7F9] border border-[#D7E1E8] p-5 sm:p-6 space-y-6 text-xs"
          >
            <!-- 區塊 A：同行旅伴 ＋ 系統節奏建議 -->
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div class="lg:col-span-7 space-y-2.5">
                <p class="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#7B91A1]">
                  01 · 同行成員（自動調整每日步調）
                </p>
                <div class="grid grid-cols-2 gap-2.5">
                  <div
                    v-for="row in familyRows"
                    :key="row.key"
                    class="rounded-xl border border-[#DCE5EC] bg-white px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p class="text-xs text-[#1E3240]">{{ row.label }}</p>
                      <p class="font-mono-num text-[10px] text-[#7B91A1]">{{ row.ageHint }}</p>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <button
                        type="button"
                        class="w-6 h-6 rounded-full border border-[#D7E1E8] bg-[#F4F7F9] hover:border-[#1E3240] font-mono-num disabled:opacity-30"
                        :disabled="familyMembers[row.key] === 0 || familyRec.totalMembers <= 1"
                        @click="adjustMember(row.key, -1)"
                      >
                        −
                      </button>
                      <span class="font-mono-num w-4 text-center text-[#1E3240]">{{ familyMembers[row.key] }}</span>
                      <button
                        type="button"
                        class="w-6 h-6 rounded-full border border-[#D7E1E8] bg-[#F4F7F9] hover:border-[#1E3240] font-mono-num"
                        @click="adjustMember(row.key, 1)"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div class="lg:col-span-5 rounded-xl bg-[#E3ECE6]/75 border border-[#C5D8CC] p-4 space-y-1.5 text-[#385347]">
                <p class="font-mono-num text-[10px] uppercase tracking-wider">
                  RECOMMENDED PACE
                </p>
                <p class="text-xs">
                  建議 {{ familyRec.recommendedDaysMin }}–{{ familyRec.recommendedDaysMax }} 天 · 每日上限 {{ familyRec.maxStopsPerDay }} 站（{{ familyRec.paceLabel }}）
                </p>
                <p class="text-[11px] text-[#4A6B5D] leading-relaxed">
                  {{ familyRec.summaryReason }}
                </p>
              </div>
            </div>

            <!-- 區塊 B：當季玩法複選 -->
            <div class="space-y-2.5 pt-4 border-t border-[#DCE5EC]">
              <p class="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#7B91A1]">
                02 · {{ selectedCityMeta.shortName }} {{ travelMonth }} 月想玩的類型（可複選）
              </p>
              <div class="flex flex-wrap gap-2">
                <label
                  v-for="tag in cityAvailableTags"
                  :key="`adv-tag-${tag.id}`"
                  class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 cursor-pointer transition-colors select-none"
                  :class="
                    selectedInterestIds.includes(tag.id)
                      ? 'border-[#1E3240] bg-[#1E3240] text-white'
                      : 'border-[#D7E1E8] bg-white text-[#3C5464] hover:border-[#7B91A1]'
                  "
                >
                  <input
                    type="checkbox"
                    :checked="selectedInterestIds.includes(tag.id)"
                    class="sr-only"
                    @change="toggleInterestTag(tag.id)"
                  />
                  <span>{{ selectedInterestIds.includes(tag.id) ? '✓' : '+' }}</span>
                  <span>{{ tag.label }}</span>
                  <span
                    v-if="tag.seasonalBadge"
                    class="rounded-full px-1.5 py-0.5 text-[10px]"
                    :class="selectedInterestIds.includes(tag.id) ? 'bg-white/15 text-white' : 'bg-[#E3ECE6] text-[#4A6B5D]'"
                  >
                    {{ tag.seasonalBadge }}
                  </span>
                </label>
              </div>
            </div>

            <!-- 區塊 C：必去口袋、住宿與已知班機（三欄俐落收整） -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-[#DCE5EC]">
              <!-- 必去口袋 -->
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-[#5D7485]">必去口袋景點</span>
                  <span v-if="selectedWishlist.length > 0" class="font-mono-num text-[10px] text-[#4A6B5D]">
                    已選 {{ selectedWishlist.length }} 處
                  </span>
                </div>
                <PlaceAutocomplete
                  :city-id="selectedCity"
                  :city-label="selectedCityMeta.shortName"
                  :exclude-ids="selectedWishlist.map((item) => item.place.id)"
                  :placeholder="`搜尋${selectedCityMeta.shortName}必去地點...`"
                  @select="addWishlistPlace"
                />
                <div v-if="selectedWishlist.length > 0" class="flex flex-wrap gap-1.5 pt-1">
                  <span
                    v-for="item in selectedWishlist"
                    :key="`adv-wish-${item.place.id}`"
                    class="inline-flex items-center gap-1 rounded-full bg-white border border-[#C5D8CC] px-2.5 py-0.5 text-[11px] text-[#385347]"
                  >
                    <span>{{ item.place.name.replace(/（.*?）/g, '') }}</span>
                    <button type="button" class="text-[#7B91A1] hover:text-[#1E3240]" @click="removeWishlistPlace(item.place.id)">×</button>
                  </span>
                </div>
              </div>

              <!-- 下榻飯店 -->
              <div class="space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-[#5D7485]">下榻飯店（選填）</span>
                  <button
                    v-if="selectedHotel"
                    type="button"
                    class="text-[11px] text-[#7B91A1] hover:text-[#1E3240] underline"
                    @click="selectedHotel = null"
                  >
                    清除
                  </button>
                </div>
                <div
                  v-if="selectedHotel"
                  class="rounded-xl bg-[#E3ECE6]/70 border border-[#C5D8CC] px-3 py-2 text-[#1E3240] truncate"
                >
                  {{ selectedHotel.name }}
                </div>
                <PlaceAutocomplete
                  v-else
                  :city-id="selectedCity"
                  :city-label="selectedCityMeta.shortName"
                  :placeholder="`搜尋${selectedCityMeta.shortName}飯店...`"
                  @select="handleSelectHotel"
                />
              </div>

              <!-- 已知班機 -->
              <div class="space-y-2">
                <label class="flex items-center justify-between cursor-pointer text-[#5D7485]">
                  <span>已有班機時間</span>
                  <input v-model="hasKnownFlight" type="checkbox" class="accent-[#1E3240] h-4 w-4 rounded" />
                </label>
                <div v-if="hasKnownFlight" class="grid grid-cols-2 gap-2">
                  <input
                    v-model="flightArrivalTime"
                    type="time"
                    class="w-full rounded-lg border border-[#D7E1E8] bg-white px-2.5 py-1.5 font-mono-num text-xs text-[#1E3240]"
                    aria-label="去程落地時間"
                  />
                  <input
                    v-model="flightDepartureTime"
                    type="time"
                    class="w-full rounded-lg border border-[#D7E1E8] bg-white px-2.5 py-1.5 font-mono-num text-xs text-[#1E3240]"
                    aria-label="回程起飛時間"
                  />
                </div>
                <p v-else class="text-[11px] text-[#7B91A1] leading-relaxed">
                  未勾選時，系統會自動銜接首尾日機場。
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- 6 座目的地原創插畫郵票帶（點選即切換規劃目的地，視覺輕盈又有特色） -->
        <div class="mt-12">
          <div class="flex items-center justify-between mb-3.5">
            <span class="font-mono-num text-[10px] uppercase tracking-[0.2em] text-[#7B91A1]">
              EXPLORE DESTINATIONS
            </span>
            <span class="text-[11px] text-[#7B91A1]">
              點選城市快速切換規劃目的地
            </span>
          </div>
          <div class="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            <button
              v-for="city in cityOptions"
              :key="`strip-${city.id}`"
              type="button"
              class="group text-left rounded-xl border p-1.5 transition-all"
              :class="
                selectedCity === city.id
                  ? 'border-[#1E3240] bg-[#E6EEF3]/70'
                  : 'border-[#DCE5EC] bg-[#F4F7F9]/50 hover:border-[#7B91A1] hover:bg-white'
              "
              @click="selectCityManually(city.id)"
            >
              <div class="aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#E6EEF3] bg-white">
                <CityEditorialIllustration :city-id="city.id" variant="mini" />
              </div>
              <div class="px-1 pt-1.5 pb-0.5 flex items-baseline justify-between gap-1">
                <span class="text-xs text-[#1E3240] truncate">{{ city.shortName }}</span>
                <span class="font-mono-num text-[9px] text-[#7B91A1]">{{ city.code }}</span>
              </div>
            </button>
          </div>
          <div class="mt-4 pt-3 border-t border-[#EDF2F6] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7B91A1]">
            <span>
              免登入即可開始：資料自動儲存在這台裝置，點「分享與共編」可換手機同步看，或一鍵匯出 Excel 帶走。
            </span>
            <NuxtLink
              to="/planner/new"
              class="text-[#4A6B5D] hover:text-[#1E3240] font-medium underline underline-offset-4"
            >
              直接從空白開始排 →
            </NuxtLink>
          </div>
        </div>
      </div>
    </section>

    <!-- ==================== 2. 非對稱雜誌感精選行程誌（一大兩小＋舒展網格） ==================== -->
    <section class="max-w-5xl mx-auto px-5 sm:px-8 py-16">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
        <div class="space-y-1">
          <p class="text-xs text-[#4A6B5D] font-medium">
            真實走過・可直接複製
          </p>
          <h2 class="text-2xl sm:text-[28px] text-[#1E3240]">
            範本行程
          </h2>
        </div>

        <div class="flex flex-col sm:items-end gap-2">
          <div class="flex items-center gap-2 text-xs flex-wrap">
            <button
              v-for="tab in (['all', 'community', '韓國', '日本'] as const)"
              :key="tab"
              type="button"
              class="rounded-full px-4 py-1.5 transition-colors border"
              :class="
                activeFilter === tab
                  ? 'bg-[#1E3240] text-white border-[#1E3240]'
                  : 'bg-white text-[#5D7485] border-[#D7E1E8] hover:border-[#7B91A1]'
              "
              @click="activeFilter = tab"
            >
              {{
                tab === 'all'
                  ? '全部地區'
                  : tab === 'community'
                    ? `旅人分享 (${communityCount})`
                    : tab
              }}
            </button>
          </div>
          <div class="flex items-center gap-1.5 text-[11px] flex-wrap">
            <span class="text-[#7B91A1] mr-1">天數：</span>
            <button
              v-for="dOpt in ([
                { id: 'all', label: '不限' },
                { id: 1, label: '1日快閃' },
                { id: 3, label: '3天' },
                { id: 4, label: '4天' },
                { id: 5, label: '5天' }
              ] as const)"
              :key="`day-f-${dOpt.id}`"
              type="button"
              class="rounded-full px-3 py-1 transition-colors border"
              :class="
                activeDaysFilter === dOpt.id
                  ? 'bg-[#E3ECE6] text-[#385347] border-[#B8D0C1]'
                  : 'bg-white text-[#7B91A1] border-[#E6EEF3] hover:border-[#7B91A1]'
              "
              @click="activeDaysFilter = dOpt.id"
            >
              {{ dOpt.label }}
            </button>
          </div>
        </div>
      </div>

      <!-- 主打第一篇：寬幅橫式雜誌封面卡（打破千篇一律三欄豆腐塊！） -->
      <NuxtLink
        v-if="filteredItineraries[0]"
        :to="`/itinerary/${filteredItineraries[0].slug}`"
        class="group mb-8 grid grid-cols-1 lg:grid-cols-12 rounded-3xl bg-white border border-[#D7E1E8] overflow-hidden hover:border-[#7B91A1] transition-colors"
      >
        <div class="lg:col-span-7 aspect-[16/10] lg:aspect-auto lg:min-h-[320px] overflow-hidden bg-[#E6EEF3]">
          <img
            :src="getCityCover(filteredItineraries[0].cityId)"
            :alt="filteredItineraries[0].title"
            class="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          />
        </div>
        <div class="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div class="space-y-3.5">
            <div class="flex items-center justify-between gap-2 text-[11px]">
              <span class="rounded-full bg-[#E3ECE6] text-[#4A6B5D] px-3 py-0.5">
                {{ filteredItineraries[0].isCommunity ? `旅人分享 · ${filteredItineraries[0].authorName}` : '精選主打路線' }}
              </span>
              <span class="font-mono-num text-[#5D7485]">
                {{ filteredItineraries[0].country }} · {{ filteredItineraries[0].daysCount }}D
              </span>
            </div>

            <h3 class="text-xl sm:text-2xl text-[#1E3240] group-hover:text-[#4A6B5D] leading-[1.4] transition-colors">
              {{ filteredItineraries[0].title }}
            </h3>

            <p class="text-xs sm:text-[13px] text-[#5D7485] leading-[1.8]">
              {{ filteredItineraries[0].seoDescription }}
            </p>

            <p class="pt-3 border-t border-dashed border-[#D7E1E8] text-xs text-[#3C5464] leading-relaxed">
              {{ getRoutePreviewStops(filteredItineraries[0]).join(' → ') }}
            </p>
          </div>

          <div class="flex items-end justify-between gap-2 pt-3 border-t border-[#EDF2F6] text-xs">
            <div class="space-y-0.5">
              <p class="font-mono-num text-[#1E3240]">
                {{ filteredItineraries[0].totalBudgetTwd.split('（')[0] }}
              </p>
              <p class="text-[10.5px] text-[#7B91A1]">
                不含機票住宿 · 更新於 {{ filteredItineraries[0].updatedAt }}
              </p>
            </div>
            <span class="shrink-0 text-[#1E3240] group-hover:text-[#4A6B5D] transition-colors">
              閱讀完整動線 →
            </span>
          </div>
        </div>
      </NuxtLink>

      <!-- 其餘行程：俐落雙欄／三欄卡片 -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <NuxtLink
          v-for="(trip, idx) in filteredItineraries.slice(1)"
          :key="trip.slug"
          :to="`/itinerary/${trip.slug}`"
          class="group rounded-2xl bg-white border border-[#D7E1E8] p-3 flex flex-col justify-between gap-4 hover:border-[#7B91A1] transition-colors"
        >
          <div class="space-y-3.5">
            <div class="aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#E6EEF3]">
              <img
                :src="getCityCover(trip.cityId)"
                :alt="trip.title"
                class="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                loading="lazy"
              />
            </div>

            <div class="px-1.5 space-y-2">
              <div class="flex items-center justify-between gap-2 text-[11px]">
                <span class="text-[#7B91A1]">
                  {{ trip.country }} · {{ trip.cityName }}
                </span>
                <span class="font-mono-num text-[#5D7485]">
                  NO.{{ String(idx + 2).padStart(2, '0') }} · {{ trip.daysCount }}D
                </span>
              </div>

              <div v-if="trip.isCommunity" class="flex flex-wrap gap-1.5">
                <span class="rounded-full bg-[#E3ECE6] text-[#4A6B5D] px-2.5 py-0.5 text-[10px]">
                  旅人分享 · {{ trip.authorName || '匿名旅人' }}
                </span>
              </div>

              <h3 class="text-[15.5px] text-[#1E3240] group-hover:text-[#4A6B5D] leading-[1.5] transition-colors line-clamp-2">
                {{ trip.title }}
              </h3>

              <p class="text-[11.5px] text-[#5D7485] line-clamp-2 leading-relaxed">
                {{ getRoutePreviewStops(trip).join(' → ') }}
              </p>
            </div>
          </div>

          <div class="px-1.5 pt-3 border-t border-[#EDF2F6] flex items-end justify-between gap-2 text-xs">
            <div class="space-y-0.5 min-w-0">
              <p class="font-mono-num text-[#1E3240] truncate">
                {{ trip.totalBudgetTwd.split('（')[0] }}
              </p>
              <p class="text-[10px] text-[#7B91A1] truncate">
                含當地交通餐飲門票・不含機酒 · {{ trip.updatedAt }}
              </p>
            </div>
            <span class="shrink-0 text-[#1E3240] group-hover:text-[#4A6B5D] transition-colors">
              查看動線 →
            </span>
          </div>
        </NuxtLink>
      </div>
      <!-- 排完馬上帶走的 3 種成品預覽（讓第一次來的人 3 秒看懂完成品長什麼樣子） -->
      <div class="mt-12 space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p class="text-xs text-[#4A6B5D] font-medium">完成品預覽</p>
            <h3 class="text-xl text-[#1E3240] mt-0.5">
              排完行程後，馬上可以帶走的 3 種成品
            </h3>
          </div>
          <NuxtLink
            to="/planner/new"
            class="text-xs font-medium text-[#4A6B5D] hover:text-[#1E3240] underline underline-offset-4"
          >
            免費試排我的行程 →
          </NuxtLink>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
          <!-- 成品 1：手機 PWA 出門手冊 -->
          <div class="rounded-2xl bg-white border border-[#D7E1E8] p-4 space-y-3">
            <div class="rounded-xl bg-[#F4F7F9] border border-[#E6EEF3] p-3 space-y-2">
              <div class="flex items-center justify-between text-[10px] text-[#4A6B5D]">
                <span class="font-semibold">釜山 · 出門手冊</span>
                <span class="rounded-full bg-[#E3ECE6] px-2 py-0.5">離線可看</span>
              </div>
              <div class="rounded-lg bg-[#1E3240] text-white p-2.5 space-y-1">
                <p class="text-[10px] text-[#A8C4D4]">下一站・甘川洞文化村</p>
                <div class="flex items-baseline justify-between">
                  <span class="font-mono-num text-sm font-semibold">最晚 09:20 出發</span>
                  <span class="rounded-full bg-[#4A6B5D] px-2 py-0.5 text-[10px]">導航 ↗</span>
                </div>
              </div>
              <div class="flex items-center justify-between text-[10.5px] text-[#5D7485] px-1">
                <span>08:30 西面豬肉湯飯</span>
                <span class="text-[#B85D3B]">延誤 +15 分</span>
              </div>
            </div>
            <div>
              <p class="font-semibold text-[#1E3240]">① 手機出門手冊（可存成 App）</p>
              <p class="text-[11px] text-[#5D7485] mt-1 leading-relaxed">
                全螢幕無廣告，自動顯示最晚出發倒數、手繪時間地圖、延誤順延與一鍵 Google 導航。
              </p>
            </div>
          </div>

          <!-- 成品 2：自動換算台幣 Excel -->
          <div class="rounded-2xl bg-white border border-[#D7E1E8] p-4 space-y-3">
            <div class="rounded-xl bg-white border border-[#D7E1E8] overflow-hidden text-[10px] font-mono-num">
              <div class="bg-[#374151] text-white px-2.5 py-1.5 grid grid-cols-12 gap-1">
                <span class="col-span-3">時間</span>
                <span class="col-span-5">地點</span>
                <span class="col-span-4 text-right">費用(NTD)</span>
              </div>
              <div class="bg-[#E11D48] text-white px-2.5 py-1 font-semibold">
                DAY 1 · 釜山海岸順路
              </div>
              <div class="px-2.5 py-1.5 grid grid-cols-12 gap-1 border-b border-[#F1F5F9] text-[#1E3240]">
                <span class="col-span-3">08:30</span>
                <span class="col-span-5 truncate">西面豬肉湯飯</span>
                <span class="col-span-4 text-right">NT$ 250</span>
              </div>
              <div class="px-2.5 py-1.5 grid grid-cols-12 gap-1 bg-[#FEF9C3]/70 text-[#713F12]">
                <span class="col-span-3">14:30</span>
                <span class="col-span-5 truncate">海雲台膠囊列車</span>
                <span class="col-span-4 text-right">NT$ 780</span>
              </div>
            </div>
            <div>
              <p class="font-semibold text-[#1E3240]">② 自動換算台幣 Excel 行程表</p>
              <p class="text-[11px] text-[#5D7485] mt-1 leading-relaxed">
                匯出 `.xlsx` 檔直接帶凍結表頭、每日分色橫條、匯率換算公式與航班資訊分頁。
              </p>
            </div>
          </div>

          <!-- 成品 3：免登入雲端共編 -->
          <div class="rounded-2xl bg-white border border-[#D7E1E8] p-4 space-y-3">
            <div class="rounded-xl bg-[#F4F7F9] border border-[#E6EEF3] p-3 space-y-2">
              <div class="rounded-lg bg-white border border-[#D7E1E8] px-2.5 py-2 flex items-center justify-between gap-2">
                <span class="text-[10.5px] text-[#1E3240] truncate">給旅伴看：/trip/k8x9m2</span>
                <span class="shrink-0 rounded-full bg-[#1E3240] text-white px-2 py-0.5 text-[9.5px]">複製</span>
              </div>
              <div class="rounded-lg bg-[#E3ECE6]/60 border border-[#4A6B5D]/30 px-2.5 py-2 flex items-center justify-between gap-2">
                <span class="text-[10.5px] text-[#385347] truncate">一起共編：/planner/k8x9m2</span>
                <span class="shrink-0 rounded-full bg-[#4A6B5D] text-white px-2 py-0.5 text-[9.5px]">同步中</span>
              </div>
            </div>
            <div>
              <p class="font-semibold text-[#1E3240]">③ 傳 LINE 給旅伴或一起共編</p>
              <p class="text-[11px] text-[#5D7485] mt-1 leading-relaxed">
                一條唯讀連結給大家看最新版本、一條共編連結讓旅伴免註冊一起改行程，不怕資料弄丟。
              </p>
            </div>
          </div>
        </div>
      </div>

      <!-- 可信度與計算方式透明說明（清楚交代順路標準、預算口徑與即時微調方式） -->
      <div class="mt-12 rounded-2xl bg-white border border-[#D7E1E8] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
        <div class="space-y-1.5">
          <p class="font-semibold text-[#1E3240]">怎麼算「不繞路」？</p>
          <p class="text-[#5D7485] leading-relaxed">
            每條路線皆以真實經緯度與同側分區排列，將相鄰景點的單程移動控制在 30 分鐘內，避免一天內跨城折返浪費交通時間。
          </p>
        </div>
        <div class="space-y-1.5 md:border-l md:border-[#E6EEF3] md:pl-5">
          <p class="font-semibold text-[#1E3240]">預算包含哪些項目？</p>
          <p class="text-[#5D7485] leading-relaxed">
            卡片與內頁總預算均為「當地交通 ＋ 餐飲 ＋ 門票」之每日實算加總，<strong>不含機票與住宿</strong>，點進內頁可逐日核對明細。
          </p>
        </div>
        <div class="space-y-1.5 md:border-l md:border-[#E6EEF3] md:pl-5">
          <p class="font-semibold text-[#1E3240]">營業時間與班次會不會過時？</p>
          <p class="text-[#5D7485] leading-relaxed">
            每篇皆標示實訪與更新日期；複製到「我的行程」後可填入自己的班機與出發日，系統會即時重算停留時間與最新路線。
          </p>
          <div class="mt-4 pt-3 border-t border-[#EDF2F6] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7B91A1]">
            <span>
              免登入即可開始：資料自動儲存在這台裝置，點「分享與共編」可換手機同步看，或一鍵匯出 Excel 帶走。
            </span>
            <NuxtLink
              to="/planner/new"
              class="text-[#4A6B5D] hover:text-[#1E3240] font-medium underline underline-offset-4"
            >
              直接從空白開始排 →
            </NuxtLink>
          </div>
        </div>
      </div>
      <!-- 可信度與計算方式透明說明（清楚交代順路標準、預算口徑與即時微調方式） -->
      <div class="mt-12 rounded-2xl bg-white border border-[#D7E1E8] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
        <div class="space-y-1.5">
          <p class="font-semibold text-[#1E3240]">怎麼算「不繞路」？</p>
          <p class="text-[#5D7485] leading-relaxed">
            每條路線皆以真實經緯度與同側分區排列，將相鄰景點的單程移動控制在 30 分鐘內，避免一天內跨城折返浪費交通時間。
          </p>
        </div>
        <div class="space-y-1.5 md:border-l md:border-[#E6EEF3] md:pl-5">
          <p class="font-semibold text-[#1E3240]">預算包含哪些項目？</p>
          <p class="text-[#5D7485] leading-relaxed">
            卡片與內頁總預算均為「當地交通 ＋ 餐飲 ＋ 門票」之每日實算加總，<strong>不含機票與住宿</strong>，點進內頁可逐日核對明細。
          </p>
        </div>
        <div class="space-y-1.5 md:border-l md:border-[#E6EEF3] md:pl-5">
          <p class="font-semibold text-[#1E3240]">營業時間與班次會不會過時？</p>
          <p class="text-[#5D7485] leading-relaxed">
            每篇皆標示實訪與更新日期；複製到「我的行程」後可填入自己的班機與出發日，系統會即時重算停留時間與最新路線。
          </p>
        </div>
      </div>
    </section>

    <!-- ==================== 3. 機場交通與票券筆記 ==================== -->
    <section class="max-w-5xl mx-auto px-5 sm:px-8 pb-20">
      <div class="border-t border-[#D7E1E8] pt-14 mb-8 flex items-end justify-between gap-4">
        <div class="space-y-1">
          <p class="text-xs text-[#4A6B5D] font-medium">
            交通與票券整理
          </p>
          <h2 class="text-2xl text-[#1E3240]">
            機場交通與票券比較
          </h2>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <NuxtLink
          v-for="guide in CITY_GUIDES"
          :key="guide.citySlug"
          :to="`/guides/${guide.citySlug}`"
          class="group rounded-2xl bg-white border border-[#D7E1E8] p-6 hover:border-[#7B91A1] transition-colors flex flex-col justify-between gap-5"
        >
          <div class="flex items-start justify-between gap-4">
            <div class="space-y-2 min-w-0">
              <div class="flex items-center gap-2 text-[11px] flex-wrap">
                <span class="rounded-full bg-[#E6EEF3] text-[#3C5464] px-3 py-0.5">
                  {{ guide.country }} · {{ guide.cityName }}
                </span>
                <span class="font-mono-num text-[#7B91A1]">
                  {{ guide.airportName }}
                </span>
              </div>
              <h3 class="text-base sm:text-lg text-[#1E3240] group-hover:text-[#4A6B5D] leading-[1.5] transition-colors">
                {{ guide.seoTitle }}
              </h3>
              <p class="text-xs text-[#5D7485] leading-[1.8]">
                {{ guide.intro }}
              </p>
            </div>
            <div class="hidden sm:block shrink-0 w-24 aspect-[16/10] rounded-xl overflow-hidden border border-[#D7E1E8]">
              <CityEditorialIllustration :city-id="guide.cityId" variant="mini" />
            </div>
          </div>
          <span class="text-xs text-[#4A6B5D] group-hover:text-[#1E3240] pt-2 border-t border-dashed border-[#D7E1E8] transition-colors">
            查看比較表與時間試算 →
          </span>
        </NuxtLink>
      </div>
    </section>
  </div>
</template>
