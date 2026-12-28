<script setup lang="ts">
// 建立行程的條件表單：首頁和「我的行程」新增彈窗共用這一份，順序、摺疊、字級都一樣。
// 狀態在外層 useTripCreator（provide TRIP_CREATOR_KEY），這裡只呈現；
// 產生按鈕、空白開始留給外層（首頁跟著表單往下、彈窗固定在底部）。
import { computed, inject, ref } from 'vue'
import MustDoPicker from '~/components/planner/MustDoPicker.vue'
import HotelBasePicker from '~/components/planner/HotelBasePicker.vue'
import SecondCityPicker from '~/components/planner/SecondCityPicker.vue'
import Time24Input from '~/components/ui/Time24Input.vue'
import CitySuggestInput from '~/components/ui/CitySuggestInput.vue'
import FlightPresetPicker from '~/components/ui/FlightPresetPicker.vue'
import TripDateRangeField from '~/components/ui/TripDateRangeField.vue'
import TransportModePicker from '~/components/ui/TransportModePicker.vue'
import BookingImportSheet from '~/components/planner/BookingImportSheet.vue'
import TripCreatorSection from '~/components/planner/TripCreatorSection.vue'
import PlaceAutocomplete from '~/components/place/PlaceAutocomplete.vue'
import WishPlaceBrowserSheet from '~/components/planner/WishPlaceBrowserSheet.vue'
import CityEditorialIllustration from '~/components/visual/CityEditorialIllustration.vue'
import { TRIP_CREATOR_KEY } from '~/composables/useTripCreator'
import type { BaseCityId } from '~/data/cityCombos'
import { multiBaseCityFor, MULTI_BASE_MIN_DAYS } from '~/data/multiBaseCities'
import type { Place } from '~/types/travel'
import { AUTO_TRIP_CITIES, TRAVEL_STYLES } from '~/utils/autoGenerateTrip'

const props = defineProps<{
  /** 輸入框 id 前綴（首頁、彈窗同時存在時不重複） */
  idPrefix: string
  /** 桌機改用城市插畫卡（首頁） */
  illustrated?: boolean
}>()
defineEmits<{ submit: [] }>()

const creator = inject(TRIP_CREATOR_KEY)
if (!creator) throw new Error('TripCreatorForm 要放在 provide(TRIP_CREATOR_KEY) 底下')
const {
  familyRows,
  selectedCity,
  isCustomDestination,
  customDestination,
  startDate,
  selectedDays,
  travelMonth,
  familyMembers,
  familyRec,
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
  arrivalAirportCode,
  departureAirportCode,
  effectiveHotelSwitch,
  effectiveBaseStays,
  updateBaseStays,
  baseRegionSightCounts,
  flightArrivalTime,
  flightDepartureTime,
  flightTimeTouched,
  localRoute,
  cityAvailableTags,
  selectedCityMeta,
  tripCityId,
  selectedWishlist,
  selectedHotel,
  canPickHotel,
  preferenceTags,
  selectCity,
  selectCustomDestination,
  selectDays,
  selectSecondCity,
  adjustFirstCityNights,
  setArrivalAirport,
  setDepartureAirport,
  chooseHotelSwitch,
  adjustMember,
  toggleInterestTag,
  toggleStyle,
  toggleMustDo,
  addWishlistPlace,
  removeWishlistPlace,
  selectHotel,
  clearHotel,
  transportMode,
  selectTransportMode,
  bookingImport,
  bookingImportSummary,
  applyCreatorBookingImport,
  clearCreatorBookingImport
} = creator

// 訂位截圖：跟規劃器第 2 步同一個匯入視窗，建立時天數跟著截圖改
const showBookingImport = ref(false)
function onBookingImport(sel: Parameters<typeof applyCreatorBookingImport>[0]) {
  applyCreatorBookingImport(sel)
  showBookingImport.value = false
}

const showPreferences = ref(false)
const showTripFacts = ref(false)

// 收合時的現況：沒填就寫「未填」，使用者不展開也知道還缺什麼。
// 這是拆兩塊的重點：藏起來沒關係，藏得讓人以為沒東西要填才是問題。
const tripFactTags = computed<string[]>(() => {
  if (localRoute.value) return ['只排當地，不排航班住宿']
  if (bookingImport.value) return ['已讀訂位截圖']
  const tags = [`班機：${flightTimeTouched.value ? '已填' : '午去午回估算'}`]
  if (canPickHotel.value) tags.push(`飯店：${selectedHotel.value ? '已選' : '未填'}`)
  return tags
})
// 住宿卡沒出現時講原因，不要讓人猜：天數不夠／選了第二城
const multiBaseCapable = computed(() =>
  !isCustomDestination.value && !localRoute.value ? multiBaseCityFor(selectedCity.value) : null)
const stayHint = computed(() => {
  if (!multiBaseCapable.value || multiBaseCity.value) return ''
  if (isMultiCity.value) return '兩個城市的行程照兩城分晚數，不再另外選中途過夜的地方。'
  if (selectedDays.value < MULTI_BASE_MIN_DAYS) {
    const places = multiBaseCapable.value.regions.slice(1).map((r) => r.label).join('、')
    return `${MULTI_BASE_MIN_DAYS} 天以上可以選中途換飯店，住${places}。`
  }
  return ''
})
const id = (name: string) => `${props.idPrefix}-${name}`
const cardClass = 'rounded-[20px] border border-[#D7E1E8] bg-white p-4 text-left sm:p-5'
// 「看全部地點」：搜尋框要先知道搜什麼，這個是用看的。自動生成用不到池子裡
// 大部分的地點（東京 82 個只用到 36 個），勾選清單每城也只有 5–9 項，
// 剩下的既不會自動排到、清單裡也沒有。勾進必去口袋就一定會排。
const browseOpen = ref(false)
function toggleWishPlace(place: Place) {
  if (selectedWishlist.value.some((item) => item.place.id === place.id)) removeWishlistPlace(place.id)
  else addWishlistPlace(place, false)
}
</script>

<template>
  <div class="space-y-3">
    <!-- 目的地 -->
    <div class="text-left">
      <h2 class="text-card font-bold text-[#1E3240]">選目的地</h2>
      <div
        class="mt-2 grid grid-cols-4 gap-1.5"
        :class="illustrated ? 'sm:hidden' : ''"
        role="group"
        aria-label="選擇目的地"
      >
        <button
          v-for="city in AUTO_TRIP_CITIES"
          :key="`chip-${city.id}`"
          type="button"
          class="text-desc h-11 rounded-xl border transition-colors"
          :class="
            !isCustomDestination && selectedCity === city.id
              ? 'border-[#4A6B5D] bg-[#E3ECE6] font-bold text-[#1E3240]'
              : 'border-[#DCE5EC] bg-[#F4F7F9] text-[#566C7C]'
          "
          :aria-pressed="!isCustomDestination && selectedCity === city.id"
          @click="selectCity(city.id)"
        >
          {{ city.shortName }}
        </button>
        <button
          type="button"
          class="text-desc col-span-2 h-11 rounded-xl border border-dashed transition-colors"
          :class="isCustomDestination ? 'border-[#4A6B5D] bg-[#E3ECE6] font-bold text-[#1E3240]' : 'border-[#4A6B5D]/60 bg-white text-[#4A6B5D]'"
          :aria-pressed="isCustomDestination"
          @click="selectCustomDestination"
        >
          ＋ 其他國家
        </button>
      </div>
      <!-- 桌機：城市插畫卡 -->
      <div v-if="illustrated" class="mt-2.5 hidden gap-2.5 sm:grid sm:grid-cols-5 lg:grid-cols-9" role="group" aria-label="選擇目的地">
        <button
          v-for="city in AUTO_TRIP_CITIES"
          :key="`card-${city.id}`"
          type="button"
          class="group flex h-full flex-col rounded-xl border p-1.5 text-left transition-all"
          :class="
            !isCustomDestination && selectedCity === city.id
              ? 'border-[#4A6B5D] bg-[#E3ECE6]/70 ring-1 ring-[#4A6B5D]/40'
              : 'border-[#DCE5EC] bg-[#F4F7F9]/50 hover:border-[#7B91A1] hover:bg-white'
          "
          :aria-pressed="!isCustomDestination && selectedCity === city.id"
          @click="selectCity(city.id)"
        >
          <div class="aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#E6EEF3] bg-white">
            <CityEditorialIllustration :city-id="city.id" variant="mini" />
          </div>
          <div class="mt-auto flex items-baseline justify-between gap-1 px-1 pb-0.5 pt-1.5">
            <span class="text-label min-w-0 break-words text-[#1E3240]">{{ city.shortName }}</span>
            <span class="text-mini font-mono-num text-[#566C7C]">{{ city.code }}</span>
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
            <span class="text-label min-w-0 break-words text-[#1E3240]">其他國家</span>
            <span class="text-mini text-[#566C7C]">＋</span>
          </div>
        </button>
      </div>
      <!-- 其他國家：輸入想去的國家或城市 -->
      <div v-if="isCustomDestination" class="mt-2.5">
        <label :for="id('custom-destination')" class="sr-only">輸入想去的國家或城市</label>
        <CitySuggestInput :input-id="id('custom-destination')" v-model="customDestination" @enter="$emit('submit')" />
        <p class="text-desc mt-1.5 text-[#566C7C]">輸入城市後會自動挑知名景點與餐廳排進行程，進去再自己調整。</p>
      </div>
    </div>

    <!-- 出發日期｜回程日期：有日期的人不用自己算天數，下面自動寫「共 N 天 N−1 夜」 -->
    <div class="text-left">
      <h2 class="text-card font-bold text-[#1E3240]">日期</h2>
      <TripDateRangeField
        class="mt-2"
        :id-prefix="id('trip')"
        :start-date="startDate"
        :days="selectedDays"
        @update:start-date="(v) => { startDate = v }"
        @update:days="selectDays"
      />
    </div>

    <!-- 主要移動方式：會影響每一天的排法，直接擺出來，不收進選填區（容易略過，進去才發現要一天一天改） -->
    <div v-if="!isCustomDestination" class="text-left">
      <h2 class="text-card font-bold text-[#1E3240]">怎麼移動</h2>
      <TransportModePicker class="mt-2" :model-value="transportMode" @update:model-value="selectTransportMode" />
    </div>

    <!-- 行程類型：只排當地會關掉航班、住宿與機場安排，是決定整趟形狀的選擇，
         放在日期天數下面直接看得到，不要藏進「班機與住宿」的收合區 -->
    <label class="flex cursor-pointer items-start gap-2.5 rounded-[20px] border border-[#D7E1E8] bg-white px-4 py-3.5">
      <input v-model="localRoute" type="checkbox" class="mt-0.5 h-4 w-4 shrink-0 accent-[#4A6B5D]">
      <span class="min-w-0">
        <span class="text-body block font-medium text-[#1E3240]">只排當地（一日遊、Pass 路線）</span>
        <span class="text-desc block text-[#566C7C]">不排航班和住宿，人已經在當地或從別的城市過來玩</span>
      </span>
    </label>

    <!-- 再去一個城市（陸路接得上的組合，3 天以上）：決定整趟去哪，放在最前面 -->
    <div v-if="cityPartners.length" :class="cardClass">
      <SecondCityPicker
        :city-name="firstCityName"
        :partners="cityPartners"
        :second-city="secondCity"
        :first-nights="firstCityNights"
        :second-nights="secondCityNights"
        @select="(cityId) => selectSecondCity(cityId as BaseCityId | null)"
        @adjust="adjustFirstCityNights"
      />
    </div>

    <!-- 進出機場與住宿安排（北海道、四國 5 天以上） -->
    <div v-if="multiBaseCity" :class="cardClass">
      <HotelBasePicker
        :city="multiBaseCity"
        :days="selectedDays"
        :arrival-code="arrivalAirportCode"
        :departure-code="departureAirportCode"
        :choice="effectiveHotelSwitch"
        :stays="effectiveBaseStays"
        :sight-counts="baseRegionSightCounts"
        :hotel-filled="Boolean(selectedHotel)"
        @update:arrival-code="setArrivalAirport"
        @update:departure-code="setDepartureAirport"
        @choose="chooseHotelSwitch"
        @update-stays="updateBaseStays"
      />
    </div>

    <p v-if="stayHint" class="text-desc px-1 text-[#566C7C]">{{ stayHint }}</p>

    <!-- 這趟最想做的事：具體地點用勾的，不用展開就看得到（東京、京阪神、首爾） -->
    <div v-if="mustDoOptions.length" :class="cardClass">
      <MustDoPicker
        :options="mustDoOptions"
        :selected-ids="selectedMustDoIds"
        :days="selectedDays"
        :city-name="selectedCityMeta.shortName"
        :local-route="localRoute"
        :multi-city="isMultiCity"
        @toggle="toggleMustDo"
      />
      <!-- 「看全部地點」要放在不用展開就看得到的地方：之前放在收合的「喜好設定」區裡，
           使用者看得到勾選清單、看不到這個入口，等於沒做。勾進必去口袋，跟搜尋框同一份狀態。 -->
      <button
        type="button"
        class="mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[#B9C9D4] bg-white text-label text-[#566C7C] transition-colors hover:border-[#7B91A1] hover:text-[#1E3240]"
        @click="browseOpen = true"
      >
        看全部 {{ selectedCityMeta.shortName }}地點<template v-if="selectedWishlist.length">（必去口袋已選 {{ selectedWishlist.length }} 處）</template>
      </button>
      <WishPlaceBrowserSheet
        :open="browseOpen"
        :city-id="tripCityId"
        :city-label="selectedCityMeta.shortName"
        :selected-ids="selectedWishlist.map((item) => item.place.id)"
        @close="browseOpen = false"
        @toggle="toggleWishPlace"
      />
      <div v-if="selectedWishlist.length > 0" class="flex flex-wrap gap-1.5 pt-2">
        <span v-for="item in selectedWishlist" :key="`wish-card-${item.place.id}`" class="chip chip-sm">
          <span class="chip-label">{{ item.place.name.replace(/（.*?）/g, '') }}</span>
          <button type="button" class="chip-remove" :aria-label="`移除${item.place.name}`" @click="removeWishlistPlace(item.place.id)">×</button>
        </span>
      </div>
    </div>

    <!-- 兩塊皆預設收合，共用 TripCreatorSection，收合時用小標籤看得到現況。
         為什麼要拆：原本七樣東西全擠在一個叫「喜好設定」的收合區，
         使用者看到「喜好」兩個字就整區跳過，連帶把班機和飯店也跳過了。 -->
    <TripCreatorSection
      title="喜好設定"
      badge="選填"
      :subtitle="mustDoOptions.length || isCustomDestination ? '風格・同行成員，選了排得更準' : '風格・類型・同行成員，選了排得更準'"
      :open="showPreferences"
      :tags="preferenceTags"
      testid="preferences-toggle"
      @toggle="showPreferences = !showPreferences"
    >
      <template #icon>
          <svg class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3.5 13.8 9l5.7 2-5.7 2L12 18.5 10.2 13l-5.7-2 5.7-2L12 3.5Z" />
            <path d="M19 3v3M17.5 4.5h3M5 17v3M3.5 18.5h3" />
          </svg>
      </template>
        <!-- 旅遊風格 -->
        <div class="space-y-2">
          <p class="text-label text-[#566C7C]">旅遊風格（可複選，影響步調與景點）</p>
          <div class="flex flex-wrap gap-2">
            <label v-for="style in TRAVEL_STYLES" :key="`style-${style.id}`" class="chip">
              <input type="checkbox" :checked="selectedStyleIds.includes(style.id)" class="chip-input" @change="toggleStyle(style.id)" />
              <span>{{ selectedStyleIds.includes(style.id) ? '✓' : '+' }}</span>
              <span class="chip-label">{{ style.label }}</span>
            </label>
          </div>
        </div>

        <!-- 想玩的類型（有勾選清單的城市改用上方「這趟最想做的事」） -->
        <div v-if="!isCustomDestination && !mustDoOptions.length" class="space-y-2 border-t border-[#DCE5EC] pt-4">
          <p class="text-label text-[#566C7C]">{{ selectedCityMeta.shortName }} {{ travelMonth }} 月想玩的類型（可複選）</p>
          <div class="flex flex-wrap content-start gap-2">
            <label v-for="tag in cityAvailableTags" :key="`tag-${tag.id}`" class="chip">
              <input type="checkbox" :checked="selectedInterestIds.includes(tag.id)" class="chip-input" @change="toggleInterestTag(tag.id)" />
              <span>{{ selectedInterestIds.includes(tag.id) ? '✓' : '+' }}</span>
              <span class="chip-label">{{ tag.label }}</span>
              <span v-if="tag.seasonalBadge" class="badge badge-success badge-pill badge-sm">{{ tag.seasonalBadge }}</span>
            </label>
          </div>
        </div>

        <!-- 同行成員 -->
        <div class="space-y-2 border-t border-[#DCE5EC] pt-4">
          <p class="text-label text-[#566C7C]">同行成員（自動調整每日步調）</p>
          <div class="grid grid-cols-1 overflow-hidden rounded-xl border border-[#DCE5EC] bg-white sm:grid-cols-2">
            <div
              v-for="row in familyRows"
              :key="row.key"
              class="flex h-11 items-center justify-between gap-3 border-b border-[#EDF2F5] px-3.5 sm:odd:border-r"
            >
              <p class="text-desc whitespace-nowrap text-[#1E3240]">{{ row.label }}</p>
              <div class="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  class="btn-h-sm btn-icon-sm rounded-full border border-[#D7E1E8] bg-[#F4F7F9] font-mono-num hover:border-[#1E3240] disabled:opacity-30"
                  :disabled="familyMembers[row.key] === 0 || familyRec.totalMembers <= 1"
                  :aria-label="`減少${row.label}`"
                  @click="adjustMember(row.key, -1)"
                >
                  −
                </button>
                <span class="text-desc font-mono-num w-5 text-center text-[#1E3240]">{{ familyMembers[row.key] }}</span>
                <button
                  type="button"
                  class="btn-h-sm btn-icon-sm rounded-full border border-[#D7E1E8] bg-[#F4F7F9] font-mono-num hover:border-[#1E3240]"
                  :aria-label="`增加${row.label}`"
                  @click="adjustMember(row.key, 1)"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 必去口袋：自訂城市沒有內建地點可搜 -->
        <div v-if="!isCustomDestination" class="space-y-2 border-t border-[#DCE5EC] pt-4">
          <div class="flex items-center justify-between">
            <p class="text-label text-[#566C7C]">必去口袋景點（選填）</p>
            <span v-if="selectedWishlist.length > 0" class="text-label font-mono-num text-[#4A6B5D]">已選 {{ selectedWishlist.length }} 處</span>
          </div>
          <PlaceAutocomplete
            :city-id="tripCityId"
            :city-label="selectedCityMeta.shortName"
            :exclude-ids="selectedWishlist.map((item) => item.place.id)"
            :placeholder="`搜尋${selectedCityMeta.shortName}必去地點...`"
            @select="addWishlistPlace"
          />
          <!-- 已選 chips 在上方勾選清單卡片裡（不用展開就看得到、能移除），這裡不重複一份 -->
        </div>

    </TripCreatorSection>

    <TripCreatorSection
      title="班機與住宿"
      badge="選填"
      subtitle="班機・飯店，填了首尾兩天才排得準"
      :open="showTripFacts"
      :tags="tripFactTags"
      testid="trip-facts-toggle"
      @toggle="showTripFacts = !showTripFacts"
    >
      <template #icon>
          <svg class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3.4 11.2 20.3 3.7a.6.6 0 0 1 .8.8l-7.5 16.9a.6.6 0 0 1-1.1 0L9.8 14 3.4 11.3a.6.6 0 0 1 0-.1Z" />
            <path d="M20.6 4.1 9.8 14" />
          </svg>
      </template>
        <!-- 已經訂好了：上傳訂位截圖，一次填好日期、班機、飯店（跟規劃器第 2 步同一套） -->
        <div v-if="!localRoute" class="space-y-2">
          <button
            v-if="!bookingImport"
            type="button"
            class="text-body flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#4A6B5D]/40 bg-[#F1F6F3] font-medium text-[#2F4A3E] transition-colors hover:border-[#4A6B5D]"
            data-testid="creator-booking-import"
            @click="showBookingImport = true"
          >
            <span aria-hidden="true">📷</span> 已經訂好了？用訂位截圖自動填
          </button>
          <div v-else class="rounded-xl border border-[#4A6B5D]/30 bg-[#F1F6F3] px-3 py-2 text-[#2F4A3E]" data-testid="creator-booking-summary">
            <div class="flex items-start justify-between gap-2">
              <p class="text-label">已讀訂位截圖，建好行程後自動填進去</p>
              <button type="button" class="text-label shrink-0 text-[#566C7C] underline hover:text-[#1E3240]" @click="clearCreatorBookingImport">不要用</button>
            </div>
            <ul class="text-desc mt-1 space-y-0.5">
              <li v-for="line in bookingImportSummary" :key="line" class="break-words">{{ line }}</li>
            </ul>
          </div>
          <BookingImportSheet
            :open="showBookingImport"
            :applying="false"
            :start-date="startDate"
            :days-count="selectedDays"
            adjust-days
            @close="showBookingImport = false"
            @apply="onBookingImport"
          />
        </div>

        <!-- 下榻飯店：兩個城市各放一間暫定住宿，不給填；截圖讀到飯店就用截圖的 -->
        <div v-if="canPickHotel && !bookingImport?.hotels.length" class="space-y-2">
          <div class="flex items-center justify-between">
            <p class="text-label text-[#566C7C]">下榻飯店（選填）</p>
            <button v-if="selectedHotel" type="button" class="text-label text-[#566C7C] underline hover:text-[#1E3240]" @click="clearHotel">清除</button>
          </div>
          <div v-if="selectedHotel" class="text-desc min-w-0 break-words rounded-xl border border-[#C5D8CC] bg-[#E3ECE6]/70 px-3 py-2 text-[#1E3240]">
            {{ selectedHotel.name }}
          </div>
          <PlaceAutocomplete
            v-else
            :city-id="selectedCity"
            :city-label="selectedCityMeta.shortName"
            :placeholder="`搜尋${selectedCityMeta.shortName}飯店...`"
            @select="selectHotel"
          />
        </div>

        <!-- 班機時間（選填）：問了才排得準首尾日；還沒訂可跳過 -->
        <div v-if="!localRoute" class="space-y-2">
          <p class="text-label text-[#566C7C]">班機時間（選填，排首尾日用）</p>
          <div class="grid grid-cols-2 gap-2">
            <label class="block">
              <span class="text-label mb-1 block text-[#566C7C]">去程抵達</span>
              <Time24Input v-model="flightArrivalTime" class="input input-sm w-full rounded-xl" aria-label="去程抵達時間" />
            </label>
            <label class="block">
              <span class="text-label mb-1 block text-[#566C7C]">回程起飛</span>
              <Time24Input v-model="flightDepartureTime" class="input input-sm w-full rounded-xl" aria-label="回程起飛時間" />
            </label>
          </div>
          <p class="text-desc text-[#566C7C]">還沒訂機票？先選大概時段估算（訂好再改）：</p>
          <FlightPresetPicker :arrival="flightArrivalTime" :departure="flightDepartureTime" @pick="(a, d) => { flightArrivalTime = a; flightDepartureTime = d }" />
        </div>
    </TripCreatorSection>
  </div>
</template>
