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
import TripKindPicker from '~/components/ui/TripKindPicker.vue'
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
  localRoute,
  cityAvailableTags,
  selectedCityMeta,
  tripCityId,
  selectedWishlist,
  selectedHotel,
  canPickHotel,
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
  <div class="space-y-6">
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

    <!-- 以下每一區都攤開：同一種標題（text-card 粗體）＋內容，用間距分區，不包卡片也不收合。
         2026-12-28 拿掉「喜好設定」「班機與住宿」兩個收合區：收起來的東西使用者會整區跳過，
         班機、飯店、交通方式沒填，進去才發現要一天一天改。順序照「對整趟影響多大」排。 -->

    <!-- 出發日期｜回程日期：有日期的人不用自己算天數，下面自動寫「共 N 天 N−1 夜」 -->
    <section class="text-left">
      <h2 class="text-card font-bold text-[#1E3240]">日期</h2>
      <TripDateRangeField
        class="mt-2"
        :id-prefix="id('trip')"
        :start-date="startDate"
        :days="selectedDays"
        @update:start-date="(v) => { startDate = v }"
        @update:days="selectDays"
      />
    </section>

    <!-- 行程類型：決定下面要不要問班機和飯店，所以排在班機前面（跟第 2 步同一個元件） -->
    <section class="text-left">
      <h2 class="text-card font-bold text-[#1E3240]">行程類型</h2>
      <TripKindPicker class="mt-2" :local="localRoute" @update:local="(v) => { localRoute = v }" />
    </section>

    <!-- 班機與飯店：已經訂好的人第一眼看到截圖按鈕，一按連日期都填好；還沒訂的人選大概時段 -->
    <section v-if="!localRoute" class="space-y-3 text-left">
      <h2 class="text-card font-bold text-[#1E3240]">班機與飯店 <span class="text-desc font-normal text-[#566C7C]">選填，填了首尾兩天排得準</span></h2>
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
      <!-- 讀了截圖時間就是真的，不用再估 -->
      <template v-if="!bookingImport">
        <p class="text-desc text-[#566C7C]">還沒訂機票？先選大概時段估算（訂好再改）：</p>
        <FlightPresetPicker :arrival="flightArrivalTime" :departure="flightDepartureTime" @pick="(a, d) => { flightArrivalTime = a; flightDepartureTime = d }" />
      </template>

      <!-- 下榻飯店：兩個城市各放一間暫定住宿，不給填；截圖讀到飯店就用截圖的 -->
      <div v-if="canPickHotel && !bookingImport?.hotels.length" class="space-y-1">
        <div class="flex items-center justify-between">
          <p class="text-label text-[#566C7C]">下榻飯店</p>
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
    </section>

    <!-- 主要移動方式：會影響每一天的排法 -->
    <section v-if="!isCustomDestination" class="text-left">
      <h2 class="text-card font-bold text-[#1E3240]">怎麼移動</h2>
      <TransportModePicker class="mt-2" :model-value="transportMode" @update:model-value="selectTransportMode" />
    </section>

    <!-- 再去一個城市（陸路接得上的組合，3 天以上）：元件自己有同樣的標題 -->
    <section v-if="cityPartners.length" class="text-left">
      <SecondCityPicker
        :city-name="firstCityName"
        :partners="cityPartners"
        :second-city="secondCity"
        :first-nights="firstCityNights"
        :second-nights="secondCityNights"
        @select="(cityId) => selectSecondCity(cityId as BaseCityId | null)"
        @adjust="adjustFirstCityNights"
      />
    </section>

    <!-- 進出機場與住宿安排（北海道、四國 5 天以上） -->
    <section v-if="multiBaseCity" class="text-left">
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
    </section>

    <p v-if="stayHint" class="text-desc text-left text-[#566C7C]">{{ stayHint }}</p>

    <!-- 這趟最想做的事：具體地點用勾的（東京、京阪神、首爾） -->
    <section v-if="mustDoOptions.length" class="text-left">
      <MustDoPicker
        :options="mustDoOptions"
        :selected-ids="selectedMustDoIds"
        :days="selectedDays"
        :city-name="selectedCityMeta.shortName"
        :local-route="localRoute"
        :multi-city="isMultiCity"
        @toggle="toggleMustDo"
      />
      <!-- 「看全部地點」：勾進必去口袋，跟下面的搜尋框同一份狀態 -->
      <button
        type="button"
        class="mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#B9C9D4] bg-white text-label text-[#566C7C] transition-colors hover:border-[#7B91A1] hover:text-[#1E3240]"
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
    </section>

    <!-- 同行成員：影響每天的步調 -->
    <section class="text-left">
      <h2 class="text-card font-bold text-[#1E3240]">同行成員 <span class="text-desc font-normal text-[#566C7C]">自動調整每天的步調</span></h2>
      <div class="mt-2 grid grid-cols-1 overflow-hidden rounded-xl border border-[#DCE5EC] bg-white sm:grid-cols-2">
        <div
          v-for="row in familyRows"
          :key="row.key"
          class="flex h-11 items-center justify-between gap-3 border-b border-[#EDF2F5] px-3.5 sm:odd:border-r"
        >
          <p class="text-desc whitespace-nowrap text-[#1E3240]">{{ row.label }} <span class="text-mini text-[#566C7C]">{{ row.ages }}</span></p>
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
    </section>

    <!-- 旅遊風格（多選＝chips） -->
    <section class="text-left">
      <h2 class="text-card font-bold text-[#1E3240]">旅遊風格 <span class="text-desc font-normal text-[#566C7C]">選填，可複選</span></h2>
      <div class="mt-2 flex flex-wrap gap-2">
        <label v-for="style in TRAVEL_STYLES" :key="`style-${style.id}`" class="chip">
          <input type="checkbox" :checked="selectedStyleIds.includes(style.id)" class="chip-input" @change="toggleStyle(style.id)" />
          <span>{{ selectedStyleIds.includes(style.id) ? '✓' : '+' }}</span>
          <span class="chip-label">{{ style.label }}</span>
        </label>
      </div>
    </section>

    <!-- 想玩的類型（有勾選清單的城市用上面「這趟最想做的事」，不重複問） -->
    <section v-if="!isCustomDestination && !mustDoOptions.length" class="text-left">
      <h2 class="text-card font-bold text-[#1E3240]">{{ travelMonth }} 月想玩的類型 <span class="text-desc font-normal text-[#566C7C]">選填，可複選</span></h2>
      <div class="mt-2 flex flex-wrap content-start gap-2">
        <label v-for="tag in cityAvailableTags" :key="`tag-${tag.id}`" class="chip">
          <input type="checkbox" :checked="selectedInterestIds.includes(tag.id)" class="chip-input" @change="toggleInterestTag(tag.id)" />
          <span>{{ selectedInterestIds.includes(tag.id) ? '✓' : '+' }}</span>
          <span class="chip-label">{{ tag.label }}</span>
          <span v-if="tag.seasonalBadge" class="badge badge-success badge-pill badge-sm">{{ tag.seasonalBadge }}</span>
        </label>
      </div>
    </section>

    <!-- 必去口袋：自訂城市沒有內建地點可搜；已選的 chips 放這裡（勾選清單、看全部、搜尋都進同一份） -->
    <section v-if="!isCustomDestination" class="text-left">
      <h2 class="text-card font-bold text-[#1E3240]">必去口袋景點 <span class="text-desc font-normal text-[#566C7C]">選填，一定會排進去</span></h2>
      <PlaceAutocomplete
        class="mt-2"
        :city-id="tripCityId"
        :city-label="selectedCityMeta.shortName"
        :exclude-ids="selectedWishlist.map((item) => item.place.id)"
        :placeholder="`搜尋${selectedCityMeta.shortName}必去地點...`"
        @select="addWishlistPlace"
      />
      <div v-if="selectedWishlist.length > 0" class="flex flex-wrap gap-1.5 pt-2">
        <span v-for="item in selectedWishlist" :key="`wish-${item.place.id}`" class="chip chip-sm">
          <span class="chip-label">{{ item.place.name.replace(/（.*?）/g, '') }}</span>
          <button type="button" class="chip-remove" :aria-label="`移除${item.place.name}`" @click="removeWishlistPlace(item.place.id)">×</button>
        </span>
      </div>
    </section>
  </div>
</template>
