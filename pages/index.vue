<script setup lang="ts">
import PlaceAutocomplete from '~/components/place/PlaceAutocomplete.vue'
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

useSeoMeta({
  title: '免費旅遊排程工具與順路路線誌',
  description:
    '免登入步驟式產生自由行行程、依家族成員與出發月份推薦景點天數，精選釜山、首爾、京阪神、東京、沖繩、四國實戰攻略。'
})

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
  { id: 'seoul', code: 'ICN', label: '韓國・首爾', shortName: '首爾', hint: '明洞聖水洞購物、醫美與韓屋' },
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

const filteredItineraries = computed(() => {
  const list = allItineraries.value || PUBLIC_ITINERARIES
  if (activeFilter.value === 'all') return list
  if (activeFilter.value === 'community') return list.filter((item) => item.isCommunity)
  return list.filter((item) => item.country === activeFilter.value)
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
</script>

<template>
  <div>
    <!-- 上半部：編輯部開頭 ＋ 單一主線四步驟引導排程器 -->
    <section class="border-b border-[#E7E2D9]">
      <div class="max-w-6xl mx-auto px-5 sm:px-8 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div class="lg:col-span-5 space-y-6 pt-2">
          <p class="font-mono-num text-[11px] uppercase tracking-[0.2em] text-[#1E4D40] font-semibold">
            ITINERARY ARCHIVE &amp; ROUTE PLANNER
          </p>
          <h1 class="font-editorial text-3xl sm:text-4xl lg:text-[42px] font-bold text-[#1C1917] leading-[1.24] tracking-tight">
            把想去的景點，<br />
            排成一條不繞路的動線。
          </h1>
          <p class="text-sm sm:text-[15px] text-[#57534E] leading-relaxed">
            四個步驟整合家族成員、出發月份、城市天數、班機時間與當季玩法，系統先替你推薦最省力的組合，你也能隨時覆寫微調。
          </p>

          <div class="pt-2 flex flex-wrap items-center gap-6 border-t border-[#E7E2D9] text-xs">
            <NuxtLink
              to="/planner/new"
              class="font-semibold text-[#1C1917] hover:text-[#1E4D40] underline underline-offset-4"
            >
              直接開啟空白排程表 →
            </NuxtLink>
            <NuxtLink
              to="/guides/osaka-kyoto"
              class="text-[#57534E] hover:text-[#1C1917] underline underline-offset-4"
            >
              機場交通與票券試算
            </NuxtLink>
          </div>
        </div>

        <!-- 右側：步驟式排程精靈 -->
        <div class="lg:col-span-7">
          <div class="paper-panel p-6 sm:p-7 space-y-6">
            <!-- 頂部四步驟進度列 -->
            <div class="flex items-center justify-between gap-2 sm:gap-4 border-b border-[#E7E2D9] pb-4 overflow-x-auto">
              <button
                v-for="item in wizardSteps"
                :key="item.step"
                type="button"
                class="flex items-center gap-1.5 text-xs whitespace-nowrap transition-colors"
                :class="
                  currentStep === item.step
                    ? 'text-[#1C1917] font-semibold'
                    : currentStep > item.step
                      ? 'text-[#1E4D40]'
                      : 'text-[#A8A29E] hover:text-[#57534E]'
                "
                @click="currentStep = item.step"
              >
                <span
                  class="font-mono-num inline-flex h-5 w-5 items-center justify-center text-[10px] border"
                  :class="
                    currentStep === item.step
                      ? 'bg-[#1C1917] text-[#FAF8F5] border-[#1C1917]'
                      : currentStep > item.step
                        ? 'bg-[#F4F8F6] text-[#1E4D40] border-[#1E4D40]/40'
                        : 'bg-white text-[#A8A29E] border-[#E7E2D9]'
                  "
                >
                  {{ item.step }}
                </span>
                <span>{{ item.label }}</span>
              </button>
            </div>

            <!-- ==================== 步驟式引導主體 ==================== -->
            <div>
              <!-- STEP 1：成員與出發月份 -->
              <div v-if="currentStep === 1" class="space-y-5">
                <div class="flex items-baseline justify-between gap-2">
                  <div>
                    <p class="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#1E4D40] font-semibold">
                      STEP 01 / 04
                    </p>
                    <h2 class="font-editorial text-lg font-bold text-[#1C1917] mt-0.5">
                      這趟有誰同行？預計何時出發？
                    </h2>
                  </div>
                  <span class="font-mono-num text-xs font-semibold text-[#1E4D40]">
                    共 {{ familyRec.totalMembers }} 人
                  </span>
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                  <div
                    v-for="row in familyRows"
                    :key="row.key"
                    class="border border-[#E7E2D9] bg-[#FAF8F5] px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p class="text-xs font-semibold text-[#1C1917]">{{ row.label }}</p>
                      <p class="font-mono-num text-[10px] text-[#78716C]">{{ row.ageHint }}</p>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <button
                        type="button"
                        class="w-6 h-6 border border-[#D6D0C4] bg-white hover:border-[#1C1917] text-xs font-mono-num text-[#1C1917] disabled:opacity-30"
                        :disabled="familyMembers[row.key] === 0 || familyRec.totalMembers <= 1"
                        :aria-label="`減少${row.label}人數`"
                        @click="adjustMember(row.key, -1)"
                      >
                        -
                      </button>
                      <span class="font-mono-num w-5 text-center text-xs font-semibold text-[#1C1917]">
                        {{ familyMembers[row.key] }}
                      </span>
                      <button
                        type="button"
                        class="w-6 h-6 border border-[#D6D0C4] bg-white hover:border-[#1C1917] text-xs font-mono-num text-[#1C1917]"
                        :aria-label="`增加${row.label}人數`"
                        @click="adjustMember(row.key, 1)"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <div class="flex items-baseline justify-between mb-2">
                    <label for="step1-start-date" class="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#78716C]">
                      預計出發日期（自動對應賞櫻、賞楓、溫泉等季節）
                    </label>
                    <span class="font-mono-num text-[11px] font-semibold text-[#1E4D40]">
                      {{ travelMonth }} 月出發
                    </span>
                  </div>
                  <input
                    id="step1-start-date"
                    v-model="startDate"
                    type="date"
                    class="w-full border border-[#D6D0C4] bg-white px-3.5 py-2.5 font-mono-num text-sm text-[#1C1917] focus:border-[#1E4D40] focus:outline-none"
                  />
                </div>

                <!-- 即時家族建議小提示 -->
                <div class="border border-[#E7E2D9] border-l-[3px] border-l-[#1E4D40] bg-[#FAF8F5] px-4 py-3 text-xs text-[#44403C] space-y-1">
                  <p class="font-mono-num text-[11px] font-semibold text-[#1E4D40]">
                    系統建議：{{ familyRec.recommendedDaysMin }}–{{ familyRec.recommendedDaysMax }} 天 · 每日上限 {{ familyRec.maxStopsPerDay }} 站（{{ familyRec.paceLabel }}）
                  </p>
                  <p>{{ familyRec.summaryReason }}</p>
                </div>

                <div class="flex justify-end">
                  <button
                    type="button"
                    class="bg-[#1C1917] hover:bg-[#1E4D40] text-[#FAF8F5] text-xs sm:text-sm font-medium px-6 py-3 transition-colors"
                    @click="currentStep = 2"
                  >
                    下一步：選擇城市與天數 →
                  </button>
                </div>
              </div>

              <!-- STEP 2：城市、天數與選填已知班機 -->
              <div v-else-if="currentStep === 2" class="space-y-5">
                <div>
                  <p class="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#1E4D40] font-semibold">
                    STEP 02 / 04
                  </p>
                  <h2 class="font-editorial text-lg font-bold text-[#1C1917] mt-0.5">
                    確認目的地與天數（已依家族先預設推薦）
                  </h2>
                </div>

                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <button
                    v-for="city in cityOptions"
                    :key="city.id"
                    type="button"
                    class="text-left border p-3 transition-colors relative"
                    :class="
                      selectedCity === city.id
                        ? 'border-[#1E4D40] bg-[#F4F8F6]'
                        : 'border-[#E7E2D9] bg-white hover:border-[#C5BEB2]'
                    "
                    @click="selectCityManually(city.id)"
                  >
                    <div class="flex items-center justify-between gap-1">
                      <span class="font-mono-num text-[10px] tracking-widest text-[#78716C]">{{ city.code }}</span>
                      <span
                        v-if="familyRec.recommendedCityId === city.id"
                        class="font-mono-num text-[10px] text-[#B84A27] font-semibold"
                      >
                        家族推薦
                      </span>
                    </div>
                    <p class="text-xs font-semibold text-[#1C1917] mt-0.5">{{ city.label }}</p>
                    <p class="text-[11px] text-[#78716C] mt-1 leading-snug">{{ city.hint }}</p>
                  </button>
                </div>

                <div>
                  <div class="flex items-baseline justify-between mb-2">
                    <label class="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#78716C]">
                      旅遊天數（建議 {{ familyRec.recommendedDaysMin }}–{{ familyRec.recommendedDaysMax }} 天）
                    </label>
                    <span class="font-mono-num text-xs font-semibold text-[#1E4D40]">
                      {{ selectedDays }} DAYS
                    </span>
                  </div>
                  <div class="grid grid-cols-5 border border-[#E7E2D9] divide-x divide-[#E7E2D9]">
                    <button
                      v-for="d in [1, 2, 3, 4, 5]"
                      :key="d"
                      type="button"
                      class="py-2.5 font-mono-num text-xs font-semibold transition-colors"
                      :class="
                        selectedDays === d
                          ? 'bg-[#1C1917] text-[#FAF8F5]'
                          : 'bg-white text-[#57534E] hover:bg-[#FAF8F5]'
                      "
                      @click="selectDaysManually(d)"
                    >
                      {{ d }} 天
                    </button>
                  </div>
                </div>

                <!-- 選填：已訂好的下榻飯店（自動設為每日出發與回房據點） -->
                <div class="border border-[#E7E2D9] bg-[#FAF8F5] px-3.5 py-3 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <label class="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#57534E] font-semibold">
                      下榻飯店／住宿區域（選填）
                    </label>
                    <button
                      v-if="selectedHotel"
                      type="button"
                      class="text-[11px] text-[#78716C] hover:text-[#B84A27] underline underline-offset-4"
                      @click="selectedHotel = null"
                    >
                      清除飯店
                    </button>
                  </div>

                  <div
                    v-if="selectedHotel"
                    class="bg-[#F4F8F6] border border-[#1E4D40]/35 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div class="min-w-0">
                      <p class="font-semibold text-[#1E4D40] truncate">{{ selectedHotel.name }}</p>
                      <p class="text-[11px] text-[#57534E]">將自動設為 Day 1 入住點與後續每日出發據點</p>
                    </div>
                  </div>

                  <PlaceAutocomplete
                    v-else
                    :city-id="selectedCity"
                    :city-label="selectedCityMeta.shortName"
                    :placeholder="`搜尋${selectedCityMeta.shortName}飯店名稱或貼上飯店地址（未訂可留空）...`"
                    @select="handleSelectHotel"
                  />
                </div>

                <!-- 選填已知班機時間 -->
                <div class="border border-[#E7E2D9] bg-[#FAF8F5] px-3.5 py-3 space-y-2.5">
                  <label class="flex items-center justify-between gap-2 cursor-pointer text-xs">
                    <span class="font-medium text-[#1C1917]">我有已知班機時間（自動鎖定首尾日機場與報到緩衝）</span>
                    <input
                      v-model="hasKnownFlight"
                      type="checkbox"
                      class="accent-[#1E4D40] h-4 w-4"
                    />
                  </label>
                  <div v-if="hasKnownFlight" class="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label class="block font-mono-num text-[10px] text-[#78716C] mb-1">去程落地時間</label>
                      <input
                        v-model="flightArrivalTime"
                        type="time"
                        class="w-full border border-[#D6D0C4] bg-white px-2.5 py-1.5 font-mono-num text-xs text-[#1C1917] focus:border-[#1E4D40] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label class="block font-mono-num text-[10px] text-[#78716C] mb-1">回程起飛時間</label>
                      <input
                        v-model="flightDepartureTime"
                        type="time"
                        class="w-full border border-[#D6D0C4] bg-white px-2.5 py-1.5 font-mono-num text-xs text-[#1C1917] focus:border-[#1E4D40] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div class="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    class="border border-[#D6D0C4] bg-white hover:border-[#1C1917] text-[#57534E] text-xs px-4 py-2.5 transition-colors"
                    @click="currentStep = 1"
                  >
                    ← 上一步
                  </button>
                  <button
                    type="button"
                    class="bg-[#1C1917] hover:bg-[#1E4D40] text-[#FAF8F5] text-xs sm:text-sm font-medium px-6 py-3 transition-colors"
                    @click="currentStep = 3"
                  >
                    下一步：勾選想玩的類型 →
                  </button>
                </div>
              </div>

              <!-- STEP 3：依城市與月份動態呈現多選玩法 -->
              <div v-else-if="currentStep === 3" class="space-y-5">
                <div>
                  <p class="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#1E4D40] font-semibold">
                    STEP 03 / 04 · {{ travelMonth }} 月 · {{ selectedCityMeta.shortName }}
                  </p>
                  <h2 class="font-editorial text-lg font-bold text-[#1C1917] mt-0.5">
                    勾選這趟最想安排的玩法（可複選）
                  </h2>
                  <p class="text-xs text-[#78716C] mt-1">
                    選項已依「{{ selectedCityMeta.shortName }}」與「{{ travelMonth }} 月」自動篩選當季與在地特色。
                  </p>
                </div>

                <div class="flex flex-wrap gap-2.5">
                  <label
                    v-for="tag in cityAvailableTags"
                    :key="`wiz-tag-${tag.id}`"
                    class="inline-flex items-center gap-2 border px-3 py-2 text-xs cursor-pointer transition-colors select-none"
                    :class="
                      selectedInterestIds.includes(tag.id)
                        ? 'border-[#1E4D40] bg-[#F4F8F6] text-[#1E4D40] font-semibold'
                        : 'border-[#E7E2D9] bg-white text-[#57534E] hover:border-[#1C1917]'
                    "
                  >
                    <input
                      type="checkbox"
                      :checked="selectedInterestIds.includes(tag.id)"
                      class="accent-[#1E4D40] h-3.5 w-3.5"
                      @change="toggleInterestTag(tag.id)"
                    />
                    <span>{{ tag.label }}</span>
                    <span
                      v-if="tag.seasonalBadge"
                      class="font-mono-num text-[10px] text-[#B84A27]"
                    >
                      {{ tag.seasonalBadge }}
                    </span>
                  </label>
                </div>

                <!-- 選填：Google Maps 風格必去口袋景點搜尋與多選清單 -->
                <div class="border border-[#E7E2D9] bg-[#FAF8F5] p-3.5 space-y-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <label class="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#57534E] font-semibold">
                      已有必去口袋名單？搜尋並點選加入（選填）
                    </label>
                    <span
                      v-if="selectedWishlist.length > 0"
                      class="font-mono-num text-[10px] text-[#1E4D40] font-semibold"
                    >
                      已鎖定 {{ selectedWishlist.length }} 處必去
                    </span>
                  </div>

                  <PlaceAutocomplete
                    :city-id="selectedCity"
                    :city-label="selectedCityMeta.shortName"
                    :exclude-ids="selectedWishlist.map((item) => item.place.id)"
                    :placeholder="`輸入${selectedCityMeta.shortName}景點、地標或餐廳，從下拉選單點選加入...`"
                    @select="addWishlistPlace"
                  />

                  <!-- 已鎖定的必去景點標籤列 -->
                  <div v-if="selectedWishlist.length > 0" class="flex flex-wrap gap-1.5 pt-1">
                    <span
                      v-for="item in selectedWishlist"
                      :key="`wish-sel-${item.place.id}`"
                      class="inline-flex items-center gap-1.5 bg-[#F4F8F6] border border-[#1E4D40]/40 px-2.5 py-1 text-[11px] text-[#1E4D40] font-medium"
                    >
                      <span>{{ item.place.name.replace(/（.*?）/g, '') }}</span>
                      <span class="font-mono-num text-[9px] opacity-75">
                        {{ item.isCustom ? '地圖定位' : '精選' }}
                      </span>
                      <button
                        type="button"
                        class="text-[#78716C] hover:text-[#B84A27] pl-0.5"
                        aria-label="移除此必去景點"
                        @click="removeWishlistPlace(item.place.id)"
                      >
                        ×
                      </button>
                    </span>
                  </div>
                </div>

                <div class="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    class="border border-[#D6D0C4] bg-white hover:border-[#1C1917] text-[#57534E] text-xs px-4 py-2.5 transition-colors"
                    @click="currentStep = 2"
                  >
                    ← 上一步
                  </button>
                  <button
                    type="button"
                    class="bg-[#1C1917] hover:bg-[#1E4D40] text-[#FAF8F5] text-xs sm:text-sm font-medium px-6 py-3 transition-colors"
                    @click="currentStep = 4"
                  >
                    下一步：預覽條件並產生 →
                  </button>
                </div>
              </div>

              <!-- STEP 4：條件總覽與一鍵產生 -->
              <div v-else class="space-y-5">
                <div>
                  <p class="font-mono-num text-[10px] uppercase tracking-[0.16em] text-[#1E4D40] font-semibold">
                    STEP 04 / 04 · READY TO GENERATE
                  </p>
                  <h2 class="font-editorial text-lg font-bold text-[#1C1917] mt-0.5">
                    確認條件，一鍵產生順路排程表
                  </h2>
                </div>

                <dl class="border border-[#E7E2D9] bg-[#FAF8F5] divide-y divide-[#E7E2D9] text-xs">
                  <div class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-[#78716C] shrink-0">同行成員</dt>
                    <dd class="font-semibold text-[#1C1917] text-right">
                      {{ memberSummaryText }}（共 {{ familyRec.totalMembers }} 人）
                    </dd>
                  </div>
                  <div class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-[#78716C] shrink-0">出發與返程日期</dt>
                    <dd class="font-mono-num font-semibold text-[#1C1917] text-right">
                      {{ startDate }} → {{ endDateLabel }}（{{ selectedDays }} 天）
                    </dd>
                  </div>
                  <div class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-[#78716C] shrink-0">目的地與節奏</dt>
                    <dd class="font-semibold text-[#1C1917] text-right">
                      {{ selectedCityMeta.label }} · 每日上限 {{ familyRec.maxStopsPerDay }} 站
                    </dd>
                  </div>
                  <div class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-[#78716C] shrink-0">勾選玩法</dt>
                    <dd class="font-semibold text-[#1E4D40] text-right">
                      {{ selectedInterestLabels.length ? selectedInterestLabels.join('、') : '均衡體驗（未限定）' }}
                    </dd>
                  </div>
                  <div v-if="matchedWishlistPlaces.length > 0" class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-[#78716C] shrink-0">鎖定必去景點</dt>
                    <dd class="font-semibold text-[#B84A27] text-right">
                      {{ matchedWishlistPlaces.map((p) => p.name.replace(/（.*?）/g, '')).join('、') }}
                    </dd>
                  </div>
                  <div v-if="selectedHotel" class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-[#78716C] shrink-0">下榻住宿</dt>
                    <dd class="font-semibold text-[#1E4D40] text-right">
                      {{ selectedHotel.name }}
                    </dd>
                  </div>
                  <div class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-[#78716C] shrink-0">班機與進出</dt>
                    <dd class="font-mono-num text-[#1C1917] text-right">
                      {{
                        hasKnownFlight
                          ? `去程 ${flightArrivalTime} 落地 / 回程 ${flightDepartureTime} 起飛`
                          : '自動安排 Day 1 機場起、最後一天回機場'
                      }}
                    </dd>
                  </div>
                  <div class="px-4 py-3 space-y-1">
                    <dt class="text-[#78716C]">交通建議</dt>
                    <dd class="text-[#44403C] leading-relaxed">{{ familyRec.transportAdvice }}</dd>
                  </div>
                </dl>

                <div class="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    class="border border-[#D6D0C4] bg-white hover:border-[#1C1917] text-[#57534E] text-xs px-4 py-3 transition-colors"
                    @click="currentStep = 3"
                  >
                    ← 返回調整
                  </button>
                  <button
                    type="button"
                    :disabled="generatingTrip"
                    class="flex-1 bg-[#1E4D40] hover:bg-[#163A30] text-[#FAF8F5] text-sm font-medium py-3.5 transition-colors disabled:opacity-60"
                    @click="handleWizardGenerate"
                  >
                    {{
                      generatingTrip
                        ? '正在定位景點座標並規劃順路動線...'
                        : `產生 ${selectedCityMeta.shortName} ${selectedDays} 日順路排程表 →`
                    }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 下半部：精選公開行程誌（站方精選 ＋ 旅人公開分享） -->
    <section class="max-w-6xl mx-auto px-5 sm:px-8 pt-14">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E7E2D9]">
        <div>
          <p class="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#78716C]">
            FEATURED ITINERARIES
          </p>
          <h2 class="font-editorial text-2xl font-bold text-[#1C1917] mt-1">
            實戰公開行程誌
          </h2>
        </div>

        <div class="flex items-center gap-4 text-xs flex-wrap">
          <button
            v-for="tab in (['all', 'community', '韓國', '日本'] as const)"
            :key="tab"
            type="button"
            class="pb-1 border-b-2 transition-colors"
            :class="
              activeFilter === tab
                ? 'border-[#1C1917] text-[#1C1917] font-semibold'
                : 'border-transparent text-[#78716C] hover:text-[#1C1917]'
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
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8">
        <NuxtLink
          v-for="(trip, idx) in filteredItineraries"
          :key="trip.slug"
          :to="`/itinerary/${trip.slug}`"
          class="group paper-panel p-6 flex flex-col justify-between gap-5 hover:border-[#1C1917] transition-colors"
        >
          <div class="space-y-4">
            <div class="flex items-center justify-between border-b border-[#F0ECE4] pb-3 font-mono-num text-[11px] text-[#78716C]">
              <span>NO.{{ String(idx + 1).padStart(2, '0') }} · {{ trip.country }} / {{ trip.cityName }}</span>
              <span
                v-if="familyRec.rankedItineraries[0]?.itinerary.slug === trip.slug"
                class="text-[#B84A27] font-semibold"
              >
                家族首選 · {{ trip.daysCount }}D
              </span>
              <span v-else class="text-[#1E4D40] font-semibold">
                {{ trip.daysCount }} DAY{{ trip.daysCount > 1 ? 'S' : '' }}
              </span>
            </div>

            <div class="space-y-2">
              <div
                v-if="trip.isCommunity"
                class="font-mono-num text-[10px] uppercase tracking-wider text-[#1E4D40] font-semibold"
              >
                旅人公開分享 · BY {{ trip.authorName || '匿名旅人' }}
              </div>
              <h3 class="font-editorial text-lg font-bold text-[#1C1917] group-hover:text-[#1E4D40] leading-snug transition-colors">
                {{ trip.title }}
              </h3>
              <p class="text-xs text-[#57534E] leading-relaxed">
                {{ trip.travelStyle }} · {{ trip.transportMode }}
              </p>
            </div>

            <div class="bg-[#FAF8F5] border border-[#EFEAE0] px-3.5 py-2.5 text-[11px] text-[#44403C] leading-relaxed">
              <span class="font-mono-num text-[10px] uppercase tracking-wider text-[#A8A29E] block mb-1">
                ROUTE PREVIEW
              </span>
              {{ getRoutePreviewStops(trip).join(' → ') }}
            </div>
          </div>

          <div class="pt-3 border-t border-[#F0ECE4] flex items-center justify-between text-xs">
            <span class="font-mono-num text-[#78716C]">
              {{ trip.totalBudgetTwd.split('（')[0] }}
            </span>
            <span class="font-semibold text-[#1C1917] group-hover:text-[#1E4D40]">
              閱讀動線 →
            </span>
          </div>
        </NuxtLink>
      </div>
    </section>

    <!-- 城市交通與票券懶人包 -->
    <section class="max-w-6xl mx-auto px-5 sm:px-8 pt-16">
      <div class="pb-5 border-b border-[#E7E2D9]">
        <p class="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#78716C]">
          TRANSIT &amp; PASS GUIDES
        </p>
        <h2 class="font-editorial text-2xl font-bold text-[#1C1917] mt-1">
          城市機場交通與票券比較
        </h2>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6 pt-8">
        <NuxtLink
          v-for="guide in CITY_GUIDES"
          :key="guide.citySlug"
          :to="`/guides/${guide.citySlug}`"
          class="group paper-panel p-6 hover:border-[#1C1917] transition-colors flex flex-col justify-between gap-4"
        >
          <div class="space-y-2.5">
            <div class="flex items-center justify-between font-mono-num text-[11px] text-[#78716C]">
              <span>{{ guide.country }} · {{ guide.cityName }}</span>
              <span>{{ guide.airportName }}</span>
            </div>
            <h3 class="font-editorial text-lg font-bold text-[#1C1917] group-hover:text-[#1E4D40] leading-snug transition-colors">
              {{ guide.seoTitle }}
            </h3>
            <p class="text-xs sm:text-sm text-[#57534E] leading-relaxed">
              {{ guide.intro }}
            </p>
          </div>
          <span class="text-xs font-semibold text-[#1E4D40] pt-2">
            查看比較表與移動時間試算 →
          </span>
        </NuxtLink>
      </div>
    </section>
  </div>
</template>
