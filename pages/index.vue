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

// 各城市精選旅遊氛圍封面圖（Unsplash 高畫質實景）
const CITY_COVER_IMAGES: Record<CityId, string> = {
  tokyo: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=900&q=80',
  kansai: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=900&q=80',
  busan: 'https://images.unsplash.com/photo-1596422846543-75c6fc197f07?auto=format&fit=crop&w=900&q=80',
  seoul: 'https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=900&q=80',
  okinawa: 'https://images.unsplash.com/photo-1590523741831-ab7e8b8f9c7f?auto=format&fit=crop&w=900&q=80',
  shikoku: 'https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=900&q=80'
}

function getCityCover(cityId: CityId): string {
  return CITY_COVER_IMAGES[cityId] || CITY_COVER_IMAGES.tokyo
}
</script>

<template>
  <div class="bg-[#F7F8FA] min-h-screen pb-20">
    <!-- ==================== HERO ＋ 現代清爽四步驟排程精靈 ==================== -->
    <section class="relative overflow-hidden bg-white border-b border-zinc-200/70">
      <!-- 極淡柔光氛圍背景，不搶視覺焦點 -->
      <div
        class="pointer-events-none absolute -top-32 right-0 h-[420px] w-[520px] rounded-full bg-rose-100/50 blur-3xl"
        aria-hidden="true"
      />
      <div
        class="pointer-events-none absolute -bottom-24 -left-24 h-[360px] w-[420px] rounded-full bg-teal-50/70 blur-3xl"
        aria-hidden="true"
      />

      <div class="relative max-w-6xl mx-auto px-5 sm:px-8 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <!-- 左欄：清爽大標題 ＋ 實景旅遊氛圍拼貼 -->
        <div class="lg:col-span-5 space-y-6">
          <div class="inline-flex items-center gap-2 rounded-full bg-zinc-100 px-3.5 py-1.5 text-xs text-zinc-700">
            <span class="h-2 w-2 rounded-full bg-[#E85D4A]" />
            <span class="font-mono-num text-[11px] tracking-wider uppercase font-medium text-zinc-600">
              TRIPFLY PLANNER
            </span>
            <span class="text-zinc-300">|</span>
            <span>免登入免費排行程</span>
          </div>

          <h1 class="text-3xl sm:text-4xl lg:text-[42px] text-zinc-900 leading-[1.24] tracking-tight">
            把想去的風景，<br />
            排成一趟<span class="text-[#E85D4A]">不趕路</span>的旅行。
          </h1>

          <p class="text-sm sm:text-[15px] text-zinc-500 leading-relaxed">
            選好同行旅伴、出發日期與想玩的類型，幾秒鐘自動整理出順路動線與交通時間，還能一鍵輸出成日系繪本手冊或 Excel 行程表。
          </p>

          <!-- 精選目的地實景小拼貼（建立強烈旅遊氛圍） -->
          <div class="grid grid-cols-3 gap-2.5 pt-1">
            <button
              v-for="spot in [
                { cityId: 'kansai' as CityId, label: '京都・大阪', tag: '關西' },
                { cityId: 'busan' as CityId, label: '釜山海景', tag: '韓國' },
                { cityId: 'tokyo' as CityId, label: '東京慢遊', tag: '關東' }
              ]"
              :key="spot.cityId"
              type="button"
              class="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-zinc-100 text-left shadow-sm"
              @click="selectCityManually(spot.cityId); currentStep = 2"
            >
              <img
                :src="getCityCover(spot.cityId)"
                :alt="spot.label"
                class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                loading="lazy"
              />
              <div class="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
              <div class="absolute bottom-2 left-2.5 right-2">
                <p class="text-[10px] text-white/80">{{ spot.tag }}</p>
                <p class="text-xs text-white font-medium truncate">{{ spot.label }}</p>
              </div>
            </button>
          </div>

          <div class="pt-1 flex flex-wrap items-center gap-4 text-xs">
            <NuxtLink
              to="/planner/new"
              class="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200/80 text-zinc-800 px-4 py-2 transition-colors"
            >
              <span>從空白行程開始</span>
              <span aria-hidden="true">→</span>
            </NuxtLink>
            <NuxtLink
              to="/guides/osaka-kyoto"
              class="text-zinc-500 hover:text-zinc-900 underline underline-offset-4 transition-colors"
            >
              機場交通與票券試算
            </NuxtLink>
          </div>
        </div>

        <!-- 右欄：懸浮大圓角四步驟排程精靈 -->
        <div class="lg:col-span-7">
          <div class="rounded-[28px] bg-white border border-zinc-200/80 shadow-[0_20px_60px_-24px_rgba(15,23,42,0.14)] p-6 sm:p-8 space-y-6">
            <!-- 膠囊式四步驟進度列 -->
            <div class="flex items-center justify-between gap-2 overflow-x-auto pb-1">
              <button
                v-for="item in wizardSteps"
                :key="item.step"
                type="button"
                class="flex items-center gap-2 rounded-full px-3 py-1.5 text-xs whitespace-nowrap transition-all"
                :class="
                  currentStep === item.step
                    ? 'bg-zinc-900 text-white shadow-sm'
                    : currentStep > item.step
                      ? 'bg-teal-50 text-teal-800 hover:bg-teal-100/70'
                      : 'bg-zinc-100/80 text-zinc-400 hover:text-zinc-700'
                "
                @click="currentStep = item.step"
              >
                <span
                  class="font-mono-num inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px]"
                  :class="
                    currentStep === item.step
                      ? 'bg-white/20 text-white'
                      : currentStep > item.step
                        ? 'bg-teal-600 text-white'
                        : 'bg-white text-zinc-400'
                  "
                >
                  {{ currentStep > item.step ? '✓' : item.step }}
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
                    <p class="font-mono-num text-[11px] uppercase tracking-wider text-[#E85D4A]">
                      STEP 01 / 04
                    </p>
                    <h2 class="text-xl text-zinc-900 mt-0.5">
                      這趟有誰同行？預計什麼時候出發？
                    </h2>
                  </div>
                  <span class="font-mono-num rounded-full bg-zinc-100 px-3 py-1 text-xs text-zinc-700">
                    共 {{ familyRec.totalMembers }} 人
                  </span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    v-for="row in familyRows"
                    :key="row.key"
                    class="rounded-2xl border border-zinc-200/80 bg-[#F9FAFB] px-4 py-3 flex items-center justify-between gap-2 transition-colors hover:border-zinc-300"
                  >
                    <div>
                      <p class="text-sm text-zinc-900">{{ row.label }}</p>
                      <p class="font-mono-num text-[11px] text-zinc-400">{{ row.ageHint }}</p>
                    </div>
                    <div class="flex items-center gap-2">
                      <button
                        type="button"
                        class="w-7 h-7 rounded-full border border-zinc-200 bg-white hover:border-zinc-900 text-sm font-mono-num text-zinc-700 disabled:opacity-30 transition-colors"
                        :disabled="familyMembers[row.key] === 0 || familyRec.totalMembers <= 1"
                        :aria-label="`減少${row.label}人數`"
                        @click="adjustMember(row.key, -1)"
                      >
                        −
                      </button>
                      <span class="font-mono-num w-5 text-center text-sm text-zinc-900">
                        {{ familyMembers[row.key] }}
                      </span>
                      <button
                        type="button"
                        class="w-7 h-7 rounded-full border border-zinc-200 bg-white hover:border-zinc-900 text-sm font-mono-num text-zinc-700 transition-colors"
                        :aria-label="`增加${row.label}人數`"
                        @click="adjustMember(row.key, 1)"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <div class="rounded-2xl border border-zinc-200/80 bg-[#F9FAFB] p-4 space-y-2">
                  <div class="flex items-center justify-between">
                    <label for="step1-start-date" class="text-xs text-zinc-600">
                      預計出發日期（自動對應賞櫻、賞楓、溫泉等季節）
                    </label>
                    <span class="font-mono-num rounded-full bg-white border border-zinc-200 px-2.5 py-0.5 text-[11px] text-teal-700">
                      {{ travelMonth }} 月出發
                    </span>
                  </div>
                  <input
                    id="step1-start-date"
                    v-model="startDate"
                    type="date"
                    class="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 font-mono-num text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
                  />
                </div>

                <!-- 柔和家族節奏建議 -->
                <div class="rounded-2xl bg-teal-50/70 border border-teal-200/60 px-4 py-3 text-xs text-teal-950 space-y-1">
                  <p class="font-mono-num text-[11px] text-teal-800">
                    推薦節奏 · {{ familyRec.recommendedDaysMin }}–{{ familyRec.recommendedDaysMax }} 天 · 每日上限 {{ familyRec.maxStopsPerDay }} 站（{{ familyRec.paceLabel }}）
                  </p>
                  <p class="text-teal-900/80 leading-relaxed">{{ familyRec.summaryReason }}</p>
                </div>

                <div class="flex justify-end pt-1">
                  <button
                    type="button"
                    class="rounded-full bg-zinc-900 hover:bg-[#E85D4A] text-white text-sm px-7 py-3 transition-colors shadow-sm"
                    @click="currentStep = 2"
                  >
                    下一步：選擇城市與天數 →
                  </button>
                </div>
              </div>

              <!-- STEP 2：城市、天數與選填已知班機 -->
              <div v-else-if="currentStep === 2" class="space-y-5">
                <div>
                  <p class="font-mono-num text-[11px] uppercase tracking-wider text-[#E85D4A]">
                    STEP 02 / 04
                  </p>
                  <h2 class="text-xl text-zinc-900 mt-0.5">
                    想去哪座城市？打算玩幾天？
                  </h2>
                </div>

                <!-- 帶封面氛圍的城市卡片 -->
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <button
                    v-for="city in cityOptions"
                    :key="city.id"
                    type="button"
                    class="group text-left rounded-2xl border overflow-hidden transition-all"
                    :class="
                      selectedCity === city.id
                        ? 'border-zinc-900 ring-2 ring-zinc-900/15 bg-zinc-50'
                        : 'border-zinc-200/80 bg-white hover:border-zinc-400'
                    "
                    @click="selectCityManually(city.id)"
                  >
                    <div class="relative h-16 w-full overflow-hidden bg-zinc-100">
                      <img
                        :src="getCityCover(city.id)"
                        :alt="city.label"
                        class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                      <div class="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
                      <span class="font-mono-num absolute top-1.5 left-2 rounded-full bg-black/45 backdrop-blur-sm px-2 py-0.5 text-[9px] tracking-widest text-white">
                        {{ city.code }}
                      </span>
                      <span
                        v-if="familyRec.recommendedCityId === city.id"
                        class="absolute top-1.5 right-2 rounded-full bg-[#E85D4A] px-2 py-0.5 text-[9px] text-white"
                      >
                        家族推薦
                      </span>
                    </div>
                    <div class="p-2.5">
                      <p class="text-xs text-zinc-900">{{ city.label }}</p>
                      <p class="text-[11px] text-zinc-400 mt-0.5 line-clamp-1">{{ city.hint }}</p>
                    </div>
                  </button>
                </div>

                <div>
                  <div class="flex items-baseline justify-between mb-2">
                    <label class="text-xs text-zinc-600">
                      旅遊天數（建議 {{ familyRec.recommendedDaysMin }}–{{ familyRec.recommendedDaysMax }} 天）
                    </label>
                    <span class="font-mono-num text-xs text-[#E85D4A]">
                      {{ selectedDays }} DAYS
                    </span>
                  </div>
                  <div class="grid grid-cols-5 gap-2">
                    <button
                      v-for="d in [1, 2, 3, 4, 5]"
                      :key="d"
                      type="button"
                      class="rounded-full py-2 font-mono-num text-xs transition-all border"
                      :class="
                        selectedDays === d
                          ? 'bg-zinc-900 text-white border-zinc-900 shadow-sm'
                          : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400'
                      "
                      @click="selectDaysManually(d)"
                    >
                      {{ d }} 天
                    </button>
                  </div>
                </div>

                <!-- 選填：已訂好的下榻飯店 -->
                <div class="rounded-2xl border border-zinc-200/80 bg-[#F9FAFB] px-4 py-3 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <label class="text-xs text-zinc-600">
                      下榻飯店／住宿區域（選填）
                    </label>
                    <button
                      v-if="selectedHotel"
                      type="button"
                      class="text-[11px] text-zinc-400 hover:text-[#E85D4A] underline underline-offset-4"
                      @click="selectedHotel = null"
                    >
                      清除飯店
                    </button>
                  </div>

                  <div
                    v-if="selectedHotel"
                    class="rounded-xl bg-teal-50 border border-teal-200/70 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div class="min-w-0">
                      <p class="text-teal-900 truncate">{{ selectedHotel.name }}</p>
                      <p class="text-[11px] text-teal-700/80">將自動設為 Day 1 入住點與後續每日出發據點</p>
                    </div>
                  </div>

                  <PlaceAutocomplete
                    v-else
                    :city-id="selectedCity"
                    :city-label="selectedCityMeta.shortName"
                    :placeholder="`搜尋${selectedCityMeta.shortName}飯店名稱或貼上地址（未訂可留空）...`"
                    @select="handleSelectHotel"
                  />
                </div>

                <!-- 選填已知班機時間 -->
                <div class="rounded-2xl border border-zinc-200/80 bg-[#F9FAFB] px-4 py-3 space-y-2.5">
                  <label class="flex items-center justify-between gap-2 cursor-pointer text-xs">
                    <span class="text-zinc-700">已有班機時間（自動鎖定首尾日機場與報到緩衝）</span>
                    <input
                      v-model="hasKnownFlight"
                      type="checkbox"
                      class="accent-zinc-900 h-4 w-4 rounded"
                    />
                  </label>
                  <div v-if="hasKnownFlight" class="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label class="block text-[11px] text-zinc-500 mb-1">去程落地時間</label>
                      <input
                        v-model="flightArrivalTime"
                        type="time"
                        class="w-full rounded-xl border border-zinc-200 bg-white px-3 py-1.5 font-mono-num text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label class="block text-[11px] text-zinc-500 mb-1">回程起飛時間</label>
                      <input
                        v-model="flightDepartureTime"
                        type="time"
                        class="w-full rounded-xl border border-zinc-200 bg-white px-3 py-1.5 font-mono-num text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div class="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    class="rounded-full border border-zinc-200 bg-white hover:border-zinc-900 text-zinc-600 text-xs px-5 py-2.5 transition-colors"
                    @click="currentStep = 1"
                  >
                    ← 上一步
                  </button>
                  <button
                    type="button"
                    class="rounded-full bg-zinc-900 hover:bg-[#E85D4A] text-white text-sm px-7 py-3 transition-colors shadow-sm"
                    @click="currentStep = 3"
                  >
                    下一步：挑想玩的類型 →
                  </button>
                </div>
              </div>

              <!-- STEP 3：依城市與月份動態呈現多選玩法 -->
              <div v-else-if="currentStep === 3" class="space-y-5">
                <div>
                  <p class="font-mono-num text-[11px] uppercase tracking-wider text-[#E85D4A]">
                    STEP 03 / 04 · {{ travelMonth }} 月 · {{ selectedCityMeta.shortName }}
                  </p>
                  <h2 class="text-xl text-zinc-900 mt-0.5">
                    這趟最想怎麼玩？（可複選）
                  </h2>
                  <p class="text-xs text-zinc-500 mt-1">
                    已依「{{ selectedCityMeta.shortName }}」與「{{ travelMonth }} 月」自動挑選當季亮點。
                  </p>
                </div>

                <div class="flex flex-wrap gap-2">
                  <label
                    v-for="tag in cityAvailableTags"
                    :key="`wiz-tag-${tag.id}`"
                    class="inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs cursor-pointer transition-all select-none"
                    :class="
                      selectedInterestIds.includes(tag.id)
                        ? 'border-zinc-900 bg-zinc-900 text-white shadow-sm'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400'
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
                      :class="
                        selectedInterestIds.includes(tag.id)
                          ? 'bg-white/20 text-white'
                          : 'bg-rose-50 text-[#E85D4A]'
                      "
                    >
                      {{ tag.seasonalBadge }}
                    </span>
                  </label>
                </div>

                <!-- 選填：Google Maps 風格必去口袋景點搜尋與多選清單 -->
                <div class="rounded-2xl border border-zinc-200/80 bg-[#F9FAFB] p-4 space-y-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <label class="text-xs text-zinc-600">
                      已有必去口袋名單？搜尋並點選加入（選填）
                    </label>
                    <span
                      v-if="selectedWishlist.length > 0"
                      class="font-mono-num rounded-full bg-teal-50 text-teal-700 px-2.5 py-0.5 text-[11px]"
                    >
                      已鎖定 {{ selectedWishlist.length }} 處
                    </span>
                  </div>

                  <PlaceAutocomplete
                    :city-id="selectedCity"
                    :city-label="selectedCityMeta.shortName"
                    :exclude-ids="selectedWishlist.map((item) => item.place.id)"
                    :placeholder="`輸入${selectedCityMeta.shortName}景點、地標或餐廳，點選加入...`"
                    @select="addWishlistPlace"
                  />

                  <div v-if="selectedWishlist.length > 0" class="flex flex-wrap gap-1.5 pt-1">
                    <span
                      v-for="item in selectedWishlist"
                      :key="`wish-sel-${item.place.id}`"
                      class="inline-flex items-center gap-1.5 rounded-full bg-white border border-teal-300/70 px-3 py-1 text-[11px] text-teal-800 shadow-xs"
                    >
                      <span>{{ item.place.name.replace(/（.*?）/g, '') }}</span>
                      <button
                        type="button"
                        class="text-zinc-400 hover:text-[#E85D4A] pl-0.5"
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
                    class="rounded-full border border-zinc-200 bg-white hover:border-zinc-900 text-zinc-600 text-xs px-5 py-2.5 transition-colors"
                    @click="currentStep = 2"
                  >
                    ← 上一步
                  </button>
                  <button
                    type="button"
                    class="rounded-full bg-zinc-900 hover:bg-[#E85D4A] text-white text-sm px-7 py-3 transition-colors shadow-sm"
                    @click="currentStep = 4"
                  >
                    下一步：確認並產生 →
                  </button>
                </div>
              </div>

              <!-- STEP 4：條件總覽與一鍵產生 -->
              <div v-else class="space-y-5">
                <div>
                  <p class="font-mono-num text-[11px] uppercase tracking-wider text-[#E85D4A]">
                    STEP 04 / 04 · READY
                  </p>
                  <h2 class="text-xl text-zinc-900 mt-0.5">
                    確認條件，立即幫你排好順路行程
                  </h2>
                </div>

                <dl class="rounded-2xl border border-zinc-200/80 bg-[#F9FAFB] divide-y divide-zinc-200/70 text-xs">
                  <div class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-zinc-500 shrink-0">同行成員</dt>
                    <dd class="text-zinc-900 text-right">
                      {{ memberSummaryText }}（共 {{ familyRec.totalMembers }} 人）
                    </dd>
                  </div>
                  <div class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-zinc-500 shrink-0">出發與返程日期</dt>
                    <dd class="font-mono-num text-zinc-900 text-right">
                      {{ startDate }} → {{ endDateLabel }}（{{ selectedDays }} 天）
                    </dd>
                  </div>
                  <div class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-zinc-500 shrink-0">目的地與節奏</dt>
                    <dd class="text-zinc-900 text-right">
                      {{ selectedCityMeta.label }} · 每日上限 {{ familyRec.maxStopsPerDay }} 站
                    </dd>
                  </div>
                  <div class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-zinc-500 shrink-0">勾選玩法</dt>
                    <dd class="text-teal-700 text-right">
                      {{ selectedInterestLabels.length ? selectedInterestLabels.join('、') : '均衡體驗（未限定）' }}
                    </dd>
                  </div>
                  <div v-if="matchedWishlistPlaces.length > 0" class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-zinc-500 shrink-0">鎖定必去景點</dt>
                    <dd class="text-[#E85D4A] text-right">
                      {{ matchedWishlistPlaces.map((p) => p.name.replace(/（.*?）/g, '')).join('、') }}
                    </dd>
                  </div>
                  <div v-if="selectedHotel" class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-zinc-500 shrink-0">下榻住宿</dt>
                    <dd class="text-teal-700 text-right">
                      {{ selectedHotel.name }}
                    </dd>
                  </div>
                  <div class="px-4 py-3 flex justify-between gap-4">
                    <dt class="text-zinc-500 shrink-0">班機與進出</dt>
                    <dd class="font-mono-num text-zinc-900 text-right">
                      {{
                        hasKnownFlight
                          ? `去程 ${flightArrivalTime} 落地 / 回程 ${flightDepartureTime} 起飛`
                          : '自動安排 Day 1 機場起、最後一天回機場'
                      }}
                    </dd>
                  </div>
                </dl>

                <div class="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    class="rounded-full border border-zinc-200 bg-white hover:border-zinc-900 text-zinc-600 text-xs px-5 py-3 transition-colors"
                    @click="currentStep = 3"
                  >
                    ← 返回調整
                  </button>
                  <button
                    type="button"
                    :disabled="generatingTrip"
                    class="flex-1 rounded-full bg-[#E85D4A] hover:bg-[#D64B38] text-white text-sm py-3.5 transition-all shadow-md shadow-rose-500/20 disabled:opacity-60"
                    @click="handleWizardGenerate"
                  >
                    {{
                      generatingTrip
                        ? '正在規劃順路動線...'
                        : `產生 ${selectedCityMeta.shortName} ${selectedDays} 日順路行程 →`
                    }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ==================== 實戰公開行程誌（大圖封面柔圓角卡片） ==================== -->
    <section class="max-w-6xl mx-auto px-5 sm:px-8 pt-14">
      <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p class="font-mono-num text-[11px] uppercase tracking-[0.18em] text-[#E85D4A]">
            FEATURED ITINERARIES
          </p>
          <h2 class="text-2xl sm:text-3xl text-zinc-900 mt-1">
            實戰公開行程誌
          </h2>
        </div>

        <div class="flex items-center gap-2 text-xs flex-wrap">
          <button
            v-for="tab in (['all', 'community', '韓國', '日本'] as const)"
            :key="tab"
            type="button"
            class="rounded-full px-4 py-2 transition-all border"
            :class="
              activeFilter === tab
                ? 'bg-zinc-900 text-white border-zinc-900 shadow-sm'
                : 'bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400'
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

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <NuxtLink
          v-for="trip in filteredItineraries"
          :key="trip.slug"
          :to="`/itinerary/${trip.slug}`"
          class="group rounded-3xl bg-white border border-zinc-200/75 overflow-hidden flex flex-col justify-between shadow-[0_8px_30px_-18px_rgba(15,23,42,0.12)] hover:shadow-[0_20px_44px_-18px_rgba(15,23,42,0.2)] hover:-translate-y-1 transition-all duration-300"
        >
          <div>
            <!-- 實景封面圖 -->
            <div class="relative aspect-[16/10] w-full overflow-hidden bg-zinc-100">
              <img
                :src="getCityCover(trip.cityId)"
                :alt="trip.title"
                class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                loading="lazy"
              />
              <div class="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15" />

              <!-- 左上角地點與天數毛玻璃膠囊 -->
              <div class="absolute top-3 left-3 flex items-center gap-1.5">
                <span class="rounded-full bg-white/90 backdrop-blur-md px-3 py-1 text-[11px] text-zinc-900 shadow-xs">
                  {{ trip.country }} · {{ trip.cityName }}
                </span>
                <span class="font-mono-num rounded-full bg-black/55 backdrop-blur-md px-2.5 py-1 text-[11px] text-white">
                  {{ trip.daysCount }}D
                </span>
              </div>

              <!-- 右上角家族首選標章 -->
              <span
                v-if="familyRec.rankedItineraries[0]?.itinerary.slug === trip.slug"
                class="absolute top-3 right-3 rounded-full bg-[#E85D4A] px-2.5 py-1 text-[10px] text-white shadow-sm"
              >
                ★ 家族首選
              </span>

              <!-- 左下角旅人分享署名 -->
              <div
                v-if="trip.isCommunity"
                class="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 backdrop-blur-md px-2.5 py-1 text-[11px] text-zinc-800"
              >
                <span class="h-1.5 w-1.5 rounded-full bg-teal-500" />
                <span>旅人分享 · {{ trip.authorName || '匿名旅人' }}</span>
              </div>
            </div>

            <!-- 卡片內文 -->
            <div class="p-5 space-y-3">
              <p class="text-[11px] text-zinc-400">
                {{ trip.travelStyle }} · {{ trip.transportMode }}
              </p>
              <h3 class="text-base text-zinc-900 group-hover:text-[#E85D4A] leading-snug transition-colors line-clamp-2">
                {{ trip.title }}
              </h3>

              <!-- 精簡路線動線條 -->
              <p class="text-xs text-zinc-500 bg-[#F7F8FA] rounded-xl px-3 py-2 leading-relaxed line-clamp-2">
                {{ getRoutePreviewStops(trip).join(' → ') }}
              </p>
            </div>
          </div>

          <div class="px-5 pb-5 pt-2 flex items-center justify-between text-xs border-t border-zinc-100">
            <span class="font-mono-num text-zinc-500">
              {{ trip.totalBudgetTwd.split('（')[0] }}
            </span>
            <span class="inline-flex items-center gap-1 text-zinc-900 group-hover:text-[#E85D4A] transition-colors">
              查看動線 <span aria-hidden="true">→</span>
            </span>
          </div>
        </NuxtLink>
      </div>
    </section>

    <!-- ==================== 城市機場交通與票券比較 ==================== -->
    <section class="max-w-6xl mx-auto px-5 sm:px-8 pt-16">
      <div class="mb-8">
        <p class="font-mono-num text-[11px] uppercase tracking-[0.18em] text-teal-700">
          TRANSIT &amp; PASS GUIDES
        </p>
        <h2 class="text-2xl sm:text-3xl text-zinc-900 mt-1">
          城市機場交通與票券比較
        </h2>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <NuxtLink
          v-for="guide in CITY_GUIDES"
          :key="guide.citySlug"
          :to="`/guides/${guide.citySlug}`"
          class="group rounded-3xl bg-white border border-zinc-200/75 p-6 shadow-[0_8px_30px_-18px_rgba(15,23,42,0.1)] hover:shadow-[0_18px_40px_-18px_rgba(15,23,42,0.18)] hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-4"
        >
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="rounded-full bg-teal-50 text-teal-800 px-3 py-1 text-xs">
                {{ guide.country }} · {{ guide.cityName }}
              </span>
              <span class="font-mono-num text-xs text-zinc-400">
                {{ guide.airportName }}
              </span>
            </div>
            <h3 class="text-lg text-zinc-900 group-hover:text-[#E85D4A] leading-snug transition-colors">
              {{ guide.seoTitle }}
            </h3>
            <p class="text-xs sm:text-sm text-zinc-500 leading-relaxed">
              {{ guide.intro }}
            </p>
          </div>
          <span class="inline-flex items-center gap-1 text-xs text-teal-700 group-hover:text-[#E85D4A] pt-1 transition-colors">
            查看比較表與移動時間試算 <span aria-hidden="true">→</span>
          </span>
        </NuxtLink>
      </div>
    </section>
  </div>
</template>
