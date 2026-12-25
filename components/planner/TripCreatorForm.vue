<script setup lang="ts">
// 建立行程的條件表單：首頁和「我的行程」新增彈窗共用這一份，順序、摺疊、字級都一樣。
// 狀態在外層 useTripCreator（provide TRIP_CREATOR_KEY），這裡只呈現；
// 產生按鈕、空白開始留給外層（首頁跟著表單往下、彈窗固定在底部）。
import { inject, ref } from 'vue'
import MustDoPicker from '~/components/planner/MustDoPicker.vue'
import HotelBasePicker from '~/components/planner/HotelBasePicker.vue'
import SecondCityPicker from '~/components/planner/SecondCityPicker.vue'
import Time24Input from '~/components/ui/Time24Input.vue'
import CitySuggestInput from '~/components/ui/CitySuggestInput.vue'
import FlightPresetPicker from '~/components/ui/FlightPresetPicker.vue'
import ChevronIcon from '~/components/ui/ChevronIcon.vue'
import PlaceAutocomplete from '~/components/place/PlaceAutocomplete.vue'
import CityEditorialIllustration from '~/components/visual/CityEditorialIllustration.vue'
import { TRIP_CREATOR_KEY } from '~/composables/useTripCreator'
import type { BaseCityId } from '~/data/cityCombos'
import { AUTO_TRIP_CITIES, TRAVEL_STYLES, TRIP_DAYS_MAX } from '~/utils/autoGenerateTrip'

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
  flightArrivalTime,
  flightDepartureTime,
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
  clearHotel
} = creator

const showPreferences = ref(false)
const id = (name: string) => `${props.idPrefix}-${name}`
const cardClass = 'rounded-[20px] border border-[#D7E1E8] bg-white p-4 text-left sm:p-5'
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

    <!-- 日期與天數 -->
    <div class="rounded-[20px] border border-[#C9D6DF] bg-white p-2 shadow-[0_14px_40px_-24px_rgba(30,50,64,0.22)]">
      <div class="grid grid-cols-2 items-center divide-x divide-[#E6EEF3]">
        <div class="px-3 py-2 sm:px-5 sm:py-2.5">
          <label :for="id('date')" class="text-label block text-[#566C7C]">出發日期</label>
          <input
            :id="id('date')"
            v-model="startDate"
            type="date"
            class="text-body mt-0.5 h-9 w-full cursor-pointer bg-transparent font-mono-num text-[#1E3240] focus:outline-none"
          />
        </div>
        <div class="px-3 py-2 sm:px-5 sm:py-2.5">
          <label :for="id('days')" class="text-label block text-[#566C7C]">天數</label>
          <div class="relative">
            <select
              :id="id('days')"
              :value="selectedDays"
              class="text-body mt-0.5 h-9 w-full min-w-0 cursor-pointer appearance-none bg-transparent pl-0.5 pr-6 font-mono-num text-[#1E3240] focus:outline-none"
              @change="selectDays(Number(($event.target as HTMLSelectElement).value))"
            >
              <option v-for="d in TRIP_DAYS_MAX" :key="d" :value="d">{{ d }} 天 {{ d - 1 }} 夜</option>
            </select>
            <ChevronIcon class="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[#566C7C]" />
          </div>
        </div>
      </div>
    </div>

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
        @update:arrival-code="setArrivalAirport"
        @update:departure-code="setDepartureAirport"
        @choose="chooseHotelSwitch"
      />
    </div>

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
    </div>

    <!-- 喜好（選填）：預設收合，收合時用小標籤看得到選了什麼 -->
    <div class="overflow-hidden rounded-[20px] border border-[#CFE0D6] bg-gradient-to-br from-[#EFF6F1] via-[#F5FAF6] to-white text-left shadow-[0_2px_14px_rgba(74,107,93,0.07)]">
      <button
        type="button"
        class="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/50 sm:px-5"
        :aria-expanded="showPreferences"
        data-testid="preferences-toggle"
        @click="showPreferences = !showPreferences"
      >
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#4A6B5D]/10 text-[#4A6B5D]" aria-hidden="true">
          <svg class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3.5 13.8 9l5.7 2-5.7 2L12 18.5 10.2 13l-5.7-2 5.7-2L12 3.5Z" />
            <path d="M19 3v3M17.5 4.5h3M5 17v3M3.5 18.5h3" />
          </svg>
        </span>
        <span class="min-w-0 flex-1">
          <span class="flex items-center gap-2">
            <span class="text-card font-semibold text-[#1E3240]">喜好設定</span>
            <span class="text-mini rounded-full bg-white/80 px-2 py-px font-medium text-[#4A6B5D] ring-1 ring-[#CFE0D6]">選填</span>
          </span>
          <span class="text-desc mt-0.5 block text-[#6B8577]">
            {{ mustDoOptions.length || isCustomDestination ? '風格・同行成員・班機' : '風格・類型・同行成員・班機' }}，選了排得更準
          </span>
          <span v-if="!showPreferences && preferenceTags.length" class="mt-2 flex max-h-[52px] flex-wrap gap-1 overflow-hidden">
            <span v-for="tag in preferenceTags" :key="tag" class="text-label rounded-full bg-white px-2 py-0.5 text-[#4A6B5D] ring-1 ring-[#D9E7DE]">{{ tag }}</span>
          </span>
        </span>
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#4A6B5D] shadow-sm ring-1 ring-[#D9E7DE]"><ChevronIcon :open="showPreferences" /></span>
      </button>

      <div v-if="showPreferences" class="space-y-4 border-t border-[#DCE9E0] bg-white/60 px-4 pb-4 pt-4 sm:px-5 sm:pb-5">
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
          <div v-if="selectedWishlist.length > 0" class="flex flex-wrap gap-1.5 pt-1">
            <span v-for="item in selectedWishlist" :key="`wish-${item.place.id}`" class="chip chip-sm">
              <span class="chip-label">{{ item.place.name.replace(/（.*?）/g, '') }}</span>
              <button type="button" class="chip-remove" :aria-label="`移除${item.place.name}`" @click="removeWishlistPlace(item.place.id)">×</button>
            </span>
          </div>
        </div>

        <!-- 當地路線：一日遊、Pass 路線不排航班和住宿 -->
        <label class="flex items-start gap-2.5 rounded-xl border border-[#D7E1E8] bg-white px-3 py-2.5">
          <input v-model="localRoute" type="checkbox" class="mt-0.5 h-4 w-4 shrink-0 accent-[#4A6B5D]">
          <span class="min-w-0">
            <span class="text-body block font-medium text-[#1E3240]">只排當地（一日遊、Pass 路線）</span>
            <span class="text-desc block text-[#566C7C]">不排航班和住宿，人已經在當地或從別的城市過來玩</span>
          </span>
        </label>

        <!-- 下榻飯店：兩個城市各放一間暫定住宿，不給填 -->
        <div v-if="canPickHotel" class="space-y-2">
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
      </div>
    </div>
  </div>
</template>
