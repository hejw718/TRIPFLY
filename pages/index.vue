<script setup lang="ts">
import MustDoPicker from "~/components/planner/MustDoPicker.vue";
import HotelBasePicker from "~/components/planner/HotelBasePicker.vue";
import SecondCityPicker from "~/components/planner/SecondCityPicker.vue";
import type { BaseCityId } from "~/data/cityCombos";
import ArrowRightIcon from "~/components/ui/ArrowRightIcon.vue";
import Time24Input from "~/components/ui/Time24Input.vue";
import CitySuggestInput from '~/components/ui/CitySuggestInput.vue'
import FlightPresetPicker from '~/components/ui/FlightPresetPicker.vue'
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import PlaceAutocomplete from '~/components/place/PlaceAutocomplete.vue'
import ItineraryCard from '~/components/itinerary/ItineraryCard.vue'
import ItineraryFilters from '~/components/itinerary/ItineraryFilters.vue'
import {
  DEFAULT_ITINERARY_FILTERS,
  filterItineraries,
  hasActiveItineraryFilters,
  type ItineraryFilters as ItineraryFilterState
} from '~/utils/itineraryFilters'
import CityEditorialIllustration from '~/components/visual/CityEditorialIllustration.vue'
import RouteLineAnimation from '~/components/visual/RouteLineAnimation.vue'
import { PUBLIC_ITINERARIES } from '~/data/itineraries'
import { getPlaceById } from '~/data/places'
import { getInterestTagById } from '~/data/interestTags'
import { AUTO_TRIP_CITIES, TRAVEL_STYLES } from '~/utils/autoGenerateTrip'
import { itinerarySortTime } from '~/utils/publishDate'
import { listMyTrips, type MyTripSummary } from '~/utils/myTrips'
import type { CityId, Place, PublicItinerary } from '~/types/travel'

const runtimeConfig = useRuntimeConfig()
const siteUrl = String(runtimeConfig.public.siteUrl || 'https://tripfly.pages.dev').replace(/\/+$/, '')
const defaultOgImage = 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80'

useSeoMeta({
  title: '免費旅遊行程規劃，順路排不繞路',
  description:
    '直直走 SmoothWay 免費旅遊行程規劃：免登入，4 步驟排好順路自由行行程、交通套票與已購票券，精選釜山、首爾、京阪神、東京、沖繩、四國實戰攻略，一鍵輸出 Excel 或旅行手冊。',
  ogTitle: '直直走 SmoothWay — 免費旅遊行程規劃，順路排不繞路',
  ogDescription:
    '免登入，把想去的景點排成不繞路的動線。支援即時交通試算、延誤時後面站點自動往後排與 Excel／日系手冊輸出。',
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
        name: '直直走',
        alternateName: 'SmoothWay',
        url: `${siteUrl}/`,
        inLanguage: 'zh-Hant',
        description: '直直走 SmoothWay 免費旅遊行程規劃：免登入自由行順路排程工具與日本、韓國實戰行程攻略。',
        publisher: {
          '@type': 'Organization',
          name: '直直走',
          alternateName: 'SmoothWay',
          url: `${siteUrl}/`,
          logo: `${siteUrl}/icons/icon-512.png`
        }
      })
    },
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: '直直走 SmoothWay',
        url: `${siteUrl}/`,
        inLanguage: 'zh-Hant',
        applicationCategory: 'TravelApplication',
        operatingSystem: 'Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'TWD' },
        featureList: [
          '免登入 4 步驟自動生成順路行程',
          '內建城市與自訂目的地',
          '每日自動安排午餐晚餐並檢查營業時間',
          '站間交通段與時間估算，交通方式由使用者選',
          '交通套票試算與已購票券憑證管理',
          '旅伴共編、出門手冊與公開分享',
          '輸出 Excel 與旅行手冊'
        ]
      })
    },
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: '行程攻略',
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

// 這台裝置存過的行程：首頁直接給入口，不用自己找
const myTrips = ref<MyTripSummary[]>([])
onMounted(() => {
  myTrips.value = listMyTrips()
})
// 回到首頁時刷新份數（刪掉行程後數字要跟著變）
onActivated(() => {
  myTrips.value = listMyTrips()
})

const selectedHotel = ref<Place | null>(null)
const selectedWishlist = ref<Array<{ place: Place; isCustom: boolean }>>([])

const {
  familyRows,
  selectedCity,
  isCustomDestination,
  customDestination,
  customDestinationInputRef,
  startDate,
  selectedDays,
  familyMembers,
  selectedInterestIds,
  selectedStyleIds,
  selectedMustDoIds,
  mustDoOptions,
  multiBaseCity,
  cityPartners,
  firstCityName,
  secondCity,
  isMultiCity,
  firstCityNights,
  secondCityNights,
  selectSecondCity,
  adjustFirstCityNights,
  arrivalAirportCode,
  departureAirportCode,
  setArrivalAirport,
  setDepartureAirport,
  effectiveHotelSwitch,
  chooseHotelSwitch,
  flightArrivalTime,
  flightDepartureTime,
  hasKnownFlight,
  localRoute,
  travelMonth,
  familyRec,
  cityAvailableTags,
  selectedCityMeta,
  generating: generatingTrip,
  selectCity: selectCityManually,
  selectCustomDestination,
  scrollCustomInputIntoView,
  selectDays: selectDaysManually,
  adjustMember,
  toggleInterestTag,
  toggleMustDo,
  toggleStyle,
  startBlank: startBlankTrip,
  generateTrip
} = useTripCreator({
  initialCity: 'shikoku',
  initialDays: 5,
  syncCityWithRecommendation: true,
  onSelectCustomDestination: () => {
    selectedWishlist.value = []
    selectedHotel.value = null
  }
})

function handleSelectHotel(place: Place) {
  selectedHotel.value = {
    ...place,
    id: `hotel-${selectedCity.value}-${Date.now().toString(36)}`,
    category: '住宿區域',
    stayMinutes: 45,
    openHours: 'Check-in 15:00 / Check-out 11:00'
  }
}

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

const cityOptions = AUTO_TRIP_CITIES

const wizardSteps = [
  { step: 1 as const, label: '成員與日期' },
  { step: 2 as const, label: '城市與天數' },
  { step: 3 as const, label: '想玩的類型' },
  { step: 4 as const, label: '確認產生' }
]

// 唯一的目的地選擇入口：點城市卡／按鈕就選好，不捲動、不加框線，
// 地標動畫就在上方直接換場景，捲走就看不到了
function selectDestination(cityId: CityId) {
  selectCityManually(cityId)
}

const showPreferences = ref(false)
// 收合列小標籤：不用展開也看得到選了什麼
const preferenceTags = computed<string[]>(() => {
  const tags: string[] = []
  for (const id of selectedStyleIds.value) {
    const st = TRAVEL_STYLES.find((x) => x.id === id)
    if (st) tags.push(st.label)
  }
  // 有勾選清單的城市不顯示「想玩的類型」，收合列也不要列出看不到的類型
  for (const id of mustDoOptions.value.length ? [] : selectedInterestIds.value) {
    const t = getInterestTagById(id)
    if (t) tags.push(t.label)
  }
  const m = familyMembers
  const parts = [`大人 ${m.adults}`]
  if (m.seniors) parts.push(`阿公阿嬤 ${m.seniors}`)
  if (m.teens) parts.push(`青少年 ${m.teens}`)
  if (m.kids) parts.push(`小朋友 ${m.kids}`)
  if (m.toddlers) parts.push(`小小孩 ${m.toddlers}`)
  tags.push(parts.join('・'))
  if (selectedWishlist.value.length) tags.push(`必去 ${selectedWishlist.value.length} 處`)
  if (localRoute.value) tags.push('只排當地')
  else if (selectedHotel.value) tags.push('已選飯店')
  if (hasKnownFlight.value) tags.push('已有班機')
  return tags
})

// 整合四步驟所有條件，與建立彈窗共用 useTripCreator + buildAutoGeneratedTrip
async function handleWizardGenerate() {
  await generateTrip({
    wishlist: selectedWishlist.value,
    hotel: selectedHotel.value,
    analyticsMode: 'wizard'
  })
}

// 下半部公開行程誌清單（站方精選 ＋ 旅人公開分享）
const { data: allItineraries } = await useFetch<PublicItinerary[]>('/api/itineraries', {
  default: () => PUBLIC_ITINERARIES
})

const filters = ref<ItineraryFilterState>({ ...DEFAULT_ITINERARY_FILTERS })

// 首頁推薦只出現最新六個：先依篩選過濾，再依公開日期（無公開日的用更新日）
// 新到舊排序取前 6，完整清單在 /itinerary 行程攻略列表頁。
const filteredItineraries = computed(() => {
  const list = filterItineraries(
    allItineraries.value || PUBLIC_ITINERARIES,
    filters.value
  )
  return list
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        itinerarySortTime(b.item) - itinerarySortTime(a.item) || a.index - b.index
    )
    .slice(0, 6)
    .map(({ item }) => item)
})

function clearFilters() {
  filters.value = { ...DEFAULT_ITINERARY_FILTERS }
}


</script>

<template>
  <div class="bg-[#F4F7F9] text-[#1E3240]">
    <!-- ==================== 1. 居中大氣首屏 ＋ 單行膠囊規劃列（徹底告別左文右表單） ==================== -->
    <section class="bg-white border-b border-[#D7E1E8]">
      <div class="max-w-5xl mx-auto px-5 sm:px-8 pt-7 pb-8 sm:pt-14 sm:pb-12 md:pt-20 md:pb-16">
        <!-- 居中大器標題區 -->
        <div class="max-w-2xl mx-auto text-center space-y-2.5 sm:space-y-4">
          <h1 class="text-[#1E3240]">
            <span class="block text-[30px] sm:text-5xl font-semibold leading-[1.25] tracking-[0.01em] text-balance">直直走，不回頭</span>
            <span class="mt-2.5 block text-[13px] sm:text-sm font-normal leading-relaxed text-[#5D7485]">直直走 SmoothWay・免費旅遊行程規劃，免登入幾秒排好</span>
          </h1>
        </div>

        <!-- 路線線條動畫：每個目的地專屬場景；切換不捲動、不加框線 -->
        <div class="mx-auto mt-3 aspect-[640/204] w-full max-w-[400px] sm:mt-5 sm:max-w-lg">
          <RouteLineAnimation :city-id="isCustomDestination ? 'other' : selectedCity" :members="familyMembers" class="w-full" />
        </div>

        <!-- 唯一的目的地選擇：點城市就選好，下方規劃列跟著換 -->
        <div class="mt-4 sm:mt-6 max-w-4xl mx-auto text-left">
          <h2 class="text-sm font-bold text-[#1E3240]">選目的地</h2>
          <!-- 手機：大顆城市按鈕 -->
          <div class="mt-2 grid grid-cols-4 gap-1.5 sm:hidden" role="group" aria-label="選擇目的地">
            <button
              v-for="city in cityOptions"
              :key="`chip-${city.id}`"
              type="button"
              class="h-11 rounded-xl border text-sm transition-colors"
              :class="
                !isCustomDestination && selectedCity === city.id
                  ? 'border-[#4A6B5D] bg-[#E3ECE6] font-bold text-[#1E3240]'
                  : 'border-[#DCE5EC] bg-[#F4F7F9] text-[#5D7485]'
              "
              :aria-pressed="!isCustomDestination && selectedCity === city.id"
              @click="selectDestination(city.id)"
            >
              {{ city.shortName }}
            </button>
            <button
              type="button"
              class="col-span-2 h-11 rounded-xl border border-dashed text-sm transition-colors"
              :class="isCustomDestination ? 'border-[#4A6B5D] bg-[#E3ECE6] font-bold text-[#1E3240]' : 'border-[#4A6B5D]/60 bg-white text-[#4A6B5D]'"
              :aria-pressed="isCustomDestination"
              @click="selectCustomDestination"
            >
              ＋ 其他國家
            </button>
          </div>
          <!-- 桌機：城市插畫卡 -->
          <div class="mt-2.5 hidden grid-cols-7 gap-2.5 sm:grid" role="group" aria-label="選擇目的地">
            <button
              v-for="city in cityOptions"
              :key="`card-${city.id}`"
              type="button"
              class="group flex h-full flex-col rounded-xl border p-1.5 text-left transition-all"
              :class="
                !isCustomDestination && selectedCity === city.id
                  ? 'border-[#4A6B5D] bg-[#E3ECE6]/70 ring-1 ring-[#4A6B5D]/40'
                  : 'border-[#DCE5EC] bg-[#F4F7F9]/50 hover:border-[#7B91A1] hover:bg-white'
              "
              :aria-pressed="!isCustomDestination && selectedCity === city.id"
              @click="selectDestination(city.id)"
            >
              <div class="aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#E6EEF3] bg-white">
                <CityEditorialIllustration :city-id="city.id" variant="mini" />
              </div>
              <div class="mt-auto flex items-baseline justify-between gap-1 px-1 pb-0.5 pt-1.5">
                <span class="min-w-0 break-words text-xs text-[#1E3240]">{{ city.shortName }}</span>
                <span class="font-mono-num text-[9px] text-[#7B91A1]">{{ city.code }}</span>
              </div>
            </button>
            <button
              type="button"
              class="group flex h-full flex-col rounded-xl border border-dashed p-1.5 text-left transition-all"
              :class="isCustomDestination ? 'border-[#4A6B5D] bg-[#E3ECE6]/70 ring-1 ring-[#4A6B5D]/40' : 'border-[#4A6B5D]/60 bg-white hover:bg-[#E3ECE6]/40'"
              :aria-pressed="isCustomDestination"
              @click="selectCustomDestination"
            >
              <div class="flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-lg border border-[#E6EEF3] bg-white">
                <svg viewBox="0 0 120 60" class="w-4/5" fill="none" aria-hidden="true">
                  <path d="M8 44 C30 44 36 18 58 18 C80 18 86 36 112 30" stroke="#4A6B5D" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="1 6" />
                  <circle cx="8" cy="44" r="3.5" fill="#4A6B5D" />
                  <path d="M104 22v16M96 30h16" stroke="#1E3240" stroke-width="2.5" stroke-linecap="round" />
                </svg>
              </div>
              <div class="mt-auto flex items-baseline justify-between gap-1 px-1 pb-0.5 pt-1.5">
                <span class="min-w-0 break-words text-xs text-[#1E3240]">其他國家</span>
                <span class="text-[9px] text-[#7B91A1]">＋</span>
              </div>
            </button>
          </div>
          <!-- 其他國家：輸入想去的國家或城市 -->
          <div v-if="isCustomDestination" class="mt-2.5">
            <label for="home-custom-destination" class="sr-only">輸入想去的國家或城市</label>
            <CitySuggestInput input-id="home-custom-destination" v-model="customDestination" @enter="handleWizardGenerate" />
          </div>
        </div>

        <!-- 規劃列：日期 → 天數（喜好卡在下方，產生按鈕在喜好之後） -->
        <div class="mt-3 sm:mt-4 max-w-4xl mx-auto">
          <div
            class="rounded-2xl bg-white border border-[#C9D6DF] p-2 shadow-[0_14px_40px_-24px_rgba(30,50,64,0.22)]"
          >
            <div class="grid grid-cols-2 items-center divide-x divide-[#E6EEF3]">
              <!-- 欄位 2：出發日期 -->
              <div class="px-3 py-2 sm:px-5 sm:py-2.5">
                <label for="bar-date" class="block text-[11px] text-[#7B91A1]">
                  出發日期
                </label>
                <input
                  id="bar-date"
                  v-model="startDate"
                  type="date"
                  class="mt-0.5 h-9 w-full bg-transparent font-mono-num text-sm text-[#1E3240] focus:outline-none cursor-pointer sm:h-auto"
                />
              </div>

              <!-- 欄位 3：天數 -->
              <div class="px-3 py-2 sm:px-5 sm:py-2.5">
                <label for="bar-days" class="block text-[11px] text-[#7B91A1]">
                  天數
                </label>
                <div class="relative">
                <select
                  id="bar-days"
                  :value="selectedDays"
                  class="mt-0.5 h-9 w-full min-w-0 appearance-none bg-transparent pl-0.5 pr-6 font-mono-num text-sm text-[#1E3240] focus:outline-none cursor-pointer sm:h-auto"
                  @change="selectDaysManually(Number(($event.target as HTMLSelectElement).value))"
                >
                  <option v-for="d in 14" :key="d" :value="d">
                    {{ d }} 天 {{ Math.max(0, d - 1) }} 夜
                  </option>
                </select>
                <ChevronIcon class="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[#7B91A1]" />
                </div>
              </div>

            </div>
          </div>

        </div>

          <!-- 再去一個城市（陸路接得上的組合，3 天以上）：決定整趟去哪，放在最前面 -->
          <div v-if="cityPartners.length" class="mx-auto mt-3 max-w-4xl rounded-[20px] border border-[#D7E1E8] bg-white p-4 text-left sm:p-5">
            <SecondCityPicker
              :city-name="firstCityName"
              :partners="cityPartners"
              :second-city="secondCity"
              :first-nights="firstCityNights"
              :second-nights="secondCityNights"
              @select="(id) => selectSecondCity(id as BaseCityId | null)"
              @adjust="adjustFirstCityNights"
            />
          </div>

          <!-- 進出機場與住宿安排（北海道、四國 5 天以上）：決定整趟住哪裡，放在最前面 -->
          <div v-if="multiBaseCity" class="mx-auto mt-3 max-w-4xl rounded-[20px] border border-[#D7E1E8] bg-white p-4 text-left sm:p-5">
            <HotelBasePicker
              :city="multiBaseCity"
              :days="selectedDays"
              :arrival-code="arrivalAirportCode"
              :departure-code="departureAirportCode"
              :choice="effectiveHotelSwitch"
              @update:arrival-code="setArrivalAirport"
              @update:departure-code="setDepartureAirport"
              @choose="chooseHotelSwitch"
            />
          </div>

          <!-- 這趟最想做的事：具體地點用勾的，放在喜好卡外面不用展開就看得到（東京、京阪神、首爾） -->
          <div v-if="mustDoOptions.length" class="mx-auto mt-3 max-w-4xl rounded-[20px] border border-[#D7E1E8] bg-white p-4 text-left sm:p-5">
            <MustDoPicker
              :options="mustDoOptions"
              :selected-ids="selectedMustDoIds"
              :days="selectedDays"
              :city-name="selectedCityMeta.shortName"
              :local-route="localRoute"
              :multi-city="isMultiCity"
              @toggle="toggleMustDo"
            />
          </div>

          <!-- 喜好（第二層）：柔和淺綠卡片，預設收合，點開才是風格＋類型＋成員＋選填細項 -->
          <div class="mx-auto mt-3 max-w-4xl overflow-hidden rounded-[20px] border border-[#CFE0D6] bg-gradient-to-br from-[#EFF6F1] via-[#F5FAF6] to-white text-left shadow-[0_2px_14px_rgba(74,107,93,0.07)]">
            <button type="button" class="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/50 sm:px-5" :aria-expanded="showPreferences" @click="showPreferences = !showPreferences">
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#4A6B5D]/10 text-[#4A6B5D]" aria-hidden="true">
                <svg class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 3.5 13.8 9l5.7 2-5.7 2L12 18.5 10.2 13l-5.7-2 5.7-2L12 3.5Z" />
                  <path d="M19 3v3M17.5 4.5h3M5 17v3M3.5 18.5h3" />
                </svg>
              </span>
              <span class="min-w-0 flex-1">
                <span class="flex items-center gap-2">
                  <span class="text-[15px] font-semibold tracking-wide text-[#1E3240]">喜好設定</span>
                  <span class="rounded-full bg-white/80 px-2 py-px text-[10px] font-medium text-[#4A6B5D] ring-1 ring-[#CFE0D6]">選填</span>
                </span>
                <span class="text-desc mt-0.5 block text-[#6B8577]">{{ mustDoOptions.length ? "風格・同行成員" : "風格・類型・同行成員" }}，選了排得更準</span>
                <span v-if="!showPreferences && preferenceTags.length" class="mt-2 flex max-h-[52px] flex-wrap gap-1 overflow-hidden">
                  <span v-for="tag in preferenceTags" :key="tag" class="rounded-full bg-white px-2 py-0.5 text-[11px] text-[#4A6B5D] ring-1 ring-[#D9E7DE]">{{ tag }}</span>
                </span>
              </span>
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#4A6B5D] shadow-sm ring-1 ring-[#D9E7DE]"><ChevronIcon :open="showPreferences" /></span>
            </button>
            <div v-if="showPreferences" class="space-y-5 border-t border-[#DCE9E0] bg-white/60 px-4 pb-4 pt-4 text-xs sm:px-5 sm:pb-5">
            <div class="space-y-2.5">
              <p class="text-[11px] text-[#7B91A1]">旅遊風格（可複選）</p>
              <div class="flex flex-wrap gap-2">
                <label v-for="style in TRAVEL_STYLES" :key="`home-style-${style.id}`" class="chip">
                  <input type="checkbox" :checked="selectedStyleIds.includes(style.id)" class="chip-input" @change="toggleStyle(style.id)" />
                  <span>{{ selectedStyleIds.includes(style.id) ? '✓' : '+' }}</span>
                  <span class="chip-label">{{ style.label }}</span>
                </label>
              </div>
            </div>
            <!-- 想玩的類型（有勾選清單的城市改用上方「這趟最想做的事」） -->
            <div v-if="!isCustomDestination && !mustDoOptions.length" class="space-y-2.5 pt-4 border-t border-[#DCE5EC]">
              <p class="text-[11px] text-[#7B91A1]">
                想玩的類型（可複選）
              </p>
              <div class="flex min-h-[76px] flex-wrap content-start gap-2 sm:min-h-[40px]">
                <label
                  v-for="tag in cityAvailableTags"
                  :key="`adv-tag-${tag.id}`"
                  class="chip"
                >
                  <input
                    type="checkbox"
                    :checked="selectedInterestIds.includes(tag.id)"
                    class="chip-input"
                    @change="toggleInterestTag(tag.id)"
                  />
                  <span>{{ selectedInterestIds.includes(tag.id) ? '✓' : '+' }}</span>
                  <span class="chip-label">{{ tag.label }}</span>
                  <span
                    v-if="tag.seasonalBadge"
                    class="badge badge-success badge-pill badge-sm"
                  >
                    {{ tag.seasonalBadge }}
                  </span>
                </label>
              </div>
            </div>

            <!-- 同行成員 -->
            <div class="space-y-2.5 pt-4 border-t border-[#DCE5EC]">
              <p class="text-[11px] text-[#7B91A1]">
                同行成員（自動調整每日步調）
              </p>
              <div class="grid grid-cols-1 sm:grid-cols-2 rounded-xl border border-[#DCE5EC] bg-white overflow-hidden">
                <div
                  v-for="row in familyRows"
                  :key="row.key"
                  class="flex h-11 items-center justify-between gap-3 px-3.5 border-b border-[#EDF2F5] sm:odd:border-r"
                >
                  <p class="whitespace-nowrap text-[13px] text-[#1E3240]">
                    {{ row.label }}
                  </p>
                  <div class="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      class="rounded-full border border-[#D7E1E8] bg-[#F4F7F9] hover:border-[#1E3240] font-mono-num disabled:opacity-30 btn-h-sm btn-icon-sm"
                      :disabled="familyMembers[row.key] === 0 || familyRec.totalMembers <= 1"
                      :aria-label="`減少${row.label}`"
                      @click="adjustMember(row.key, -1)"
                    >
                      −
                    </button>
                    <span class="font-mono-num w-5 text-center text-[13px] text-[#1E3240]">{{ familyMembers[row.key] }}</span>
                    <button
                      type="button"
                      class="rounded-full border border-[#D7E1E8] bg-[#F4F7F9] hover:border-[#1E3240] font-mono-num btn-h-sm btn-icon-sm"
                      :aria-label="`增加${row.label}`"
                      @click="adjustMember(row.key, 1)"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- 選填細項：必去口袋、住宿、已知班機。自訂城市沒有內建地點可搜，
                 只留當地路線與班機時間（班機不先填，首尾日會用 14:00 估算排） -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-[#DCE5EC]">
              <!-- 必去口袋 -->
              <div v-if="!isCustomDestination" class="space-y-2">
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
                    class="chip chip-sm"
                  >
                    <span class="chip-label">{{ item.place.name.replace(/（.*?）/g, '') }}</span>
                    <button type="button" class="chip-remove" :aria-label="`移除${item.place.name}`" @click="removeWishlistPlace(item.place.id)">×</button>
                  </span>
                </div>
              </div>

              <!-- 當地路線：一日遊、Pass 路線不排航班和住宿 -->
              <label class="flex items-start gap-2.5 rounded-xl border border-[#D7E1E8] bg-white px-3 py-2.5">
                <input v-model="localRoute" type="checkbox" class="mt-0.5 h-4 w-4 shrink-0 accent-[#4A6B5D]">
                <span class="min-w-0">
                  <span class="block font-medium text-[#1E3240]">只排當地（一日遊、Pass 路線）</span>
                  <span class="block text-[11px] text-[#7B91A1]">不排航班和住宿，人已經在當地或從別的城市過來玩</span>
                </span>
              </label>

              <!-- 下榻飯店 -->
              <div v-if="!localRoute && !isCustomDestination" class="space-y-2">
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
                  class="rounded-xl bg-[#E3ECE6]/70 border border-[#C5D8CC] px-3 py-2 text-[#1E3240] min-w-0 break-words"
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

              <!-- 班機時間（選填）：問了才排得準首尾日；還沒訂可跳過 -->
              <div v-if="!localRoute" class="space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-[#5D7485]">班機時間（選填）</span>
                </div>
                <div class="grid grid-cols-2 gap-2">
                  <label class="block">
                    <span class="mb-1 block text-[11px] text-[#7B91A1]">去程抵達</span>
                    <Time24Input
                      v-model="flightArrivalTime"
                     
                     
                      class="input input-sm w-full"
                      aria-label="去程抵達時間"
                    />
                  </label>
                  <label class="block">
                    <span class="mb-1 block text-[11px] text-[#7B91A1]">回程起飛</span>
                    <Time24Input
                      v-model="flightDepartureTime"
                     
                     
                      class="input input-sm w-full"
                      aria-label="回程起飛時間"
                    />
                  </label>
                </div>
                <p class="text-[11px] text-[#7B91A1]">還沒訂機票？先選大概時段估算（訂好再改）：</p>
                <FlightPresetPicker :arrival="flightArrivalTime" :departure="flightDepartureTime" @pick="(a, d) => { flightArrivalTime = a; flightDepartureTime = d }" />
              </div>
            </div>
            </div>
          </div>

          <!-- 主行動：選完目的地、日期、喜好，一路往下按產生 -->
          <div class="mx-auto mt-3 max-w-4xl">
            <button
              type="button"
              :disabled="generatingTrip"
              class="btn btn-brand btn-pill btn-lg w-full btn-h-lg"
              @click="handleWizardGenerate"
            >
              {{ generatingTrip ? '規劃中...' : isCustomDestination ? `開始建立${selectedCityMeta.shortName}行程` : `依喜好排${selectedCityMeta.shortName}行程` }}
            </button>
            <p v-if="isCustomDestination" class="mt-1.5 text-center text-xs text-[#7B91A1]">自訂城市會自動挑知名景點與餐廳排進行程</p>
            <button
              type="button"
              class="mt-0.5 flex h-8 w-full items-center justify-center gap-1 text-xs text-[#5D7485] transition-colors hover:text-[#1E3240]"
              @click="startBlankTrip()"
            >
              或從空白開始排
              <ArrowRightIcon />
            </button>
          </div>

      </div>
    </section>

    <!-- 我的行程入口：有存過行程才出現，一眼看到全部 -->
    <section v-if="myTrips.length > 0" class="max-w-5xl mx-auto px-5 sm:px-8 pt-5 sm:pt-8">
      <div
        class="flex items-center justify-between gap-x-3 rounded-2xl border border-[#C5D8CC] bg-[#E3ECE6]/55 px-4 py-2.5 sm:flex-wrap sm:gap-y-2 sm:px-5 sm:py-3"
      >
        <p class="flex min-w-0 items-baseline gap-1 text-sm text-[#1E3240]">
          <span class="shrink-0 font-bold">我的行程（{{ myTrips.length }} 份）</span>
          <span class="min-w-0 break-words text-[#5D7485]">
            <span class="hidden sm:inline">· 最近編輯：</span><span class="sm:hidden">· </span>{{ myTrips[0].title }}
          </span>
        </p>
        <NuxtLink
          to="/my-trips"
          class="inline-flex h-9 shrink-0 items-center gap-1 text-sm font-medium text-[#4A6B5D] transition-colors hover:text-[#1E3240]"
        >
          <span class="sm:hidden">查看全部</span><span class="hidden sm:inline">查看全部我的行程</span>
          <ArrowRightIcon />
        </NuxtLink>
      </div>
    </section>

    <!-- ==================== 2. 精選行程誌（手機一欄、桌機兩兩一排） ==================== -->
    <section id="itineraries" class="max-w-5xl mx-auto px-5 sm:px-8 py-10 sm:py-16">
      <div class="mb-5 space-y-4 sm:mb-8 sm:space-y-5">
        <div class="space-y-1">
          <p class="text-xs text-[#4A6B5D] font-medium">
            可直接複製的行程攻略
          </p>
          <h2 class="text-2xl sm:text-[28px] text-[#1E3240]">
            沒想法？直接複製別人的
          </h2>
        </div>

        <ItineraryFilters
          :itineraries="allItineraries || PUBLIC_ITINERARIES"
          :filters="filters"
          @update:filters="filters = $event"
        />
      </div>

      <div v-if="!filteredItineraries.length" class="py-14 text-center">
        <p class="text-sm text-[#5D7485]">
          目前沒有符合這個篩選組合的行程，換個地區或天數看看。
        </p>
        <button
          v-if="hasActiveItineraryFilters(filters)"
          type="button"
          class="mt-4 inline-flex items-center rounded-full border border-[#1E3240] px-6 font-medium text-[#1E3240] transition-colors hover:bg-[#1E3240] hover:text-white btn-h-md"
          @click="clearFilters"
        >
          清除全部篩選
        </button>
      </div>

      <!-- 全部行程同一種卡：手機一欄、桌機兩兩一排（不要寬幅主打、不要三欄） -->
      <div class="grid min-w-0 grid-cols-1 md:grid-cols-2 gap-6">
        <ItineraryCard
          v-for="(trip, idx) in filteredItineraries"
          :key="trip.slug"
          :trip="trip"
          :index="idx"
          compact
          class="min-w-0"
        />
      </div>
      <div class="mt-8 text-center">
        <NuxtLink
          to="/itinerary"
          class="inline-flex items-center rounded-full border border-[#1E3240] px-6 font-medium text-[#1E3240] transition-colors hover:bg-[#1E3240] hover:text-white btn-h-md"
        >
          看全部行程 →
        </NuxtLink>
      </div>

    </section>
  </div>
</template>
