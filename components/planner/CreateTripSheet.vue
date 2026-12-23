<script setup lang="ts">
// 建立新行程先選方式：依喜好自動排（依同行成員＋想玩的類型＋目的地，
// 自動產出順路行程，不是複製範本）、我已經有行程（貼上來檢查）或空白開始。
// 手機底部彈窗、桌機置中視窗；首頁選目的地＋日期的流程不經過這裡，不多一道手續。
import ChevronIcon from '~/components/ui/ChevronIcon.vue'
import MustDoPicker from '~/components/planner/MustDoPicker.vue'
import HotelBasePicker from '~/components/planner/HotelBasePicker.vue'
import SecondCityPicker from '~/components/planner/SecondCityPicker.vue'
import type { BaseCityId } from '~/data/cityCombos'
import Time24Input from '~/components/ui/Time24Input.vue'
import CitySuggestInput from '~/components/ui/CitySuggestInput.vue'
import FlightPresetPicker from '~/components/ui/FlightPresetPicker.vue'
import ArrowRightIcon from '~/components/ui/ArrowRightIcon.vue'
import { AUTO_TRIP_CITIES, TRAVEL_STYLES } from '~/utils/autoGenerateTrip'
import { FLIGHT_TIME_PRESETS } from '~/utils/flightPresets'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const step = ref<'choose' | 'auto'>('choose')
const closeButtonRef = ref<HTMLButtonElement | null>(null)
let previouslyFocused: HTMLElement | null = null

const {
  familyRows,
  selectedCity,
  isCustomDestination,
  customDestination,
  customDestinationInputRef,
  startDate,
  selectedDays,
  travelMonth,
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
  localRoute,
  familyRec,
  cityAvailableTags,
  selectedCityMeta,
  generating,
  selectCity,
  selectCustomDestination,
  scrollCustomInputIntoView,
  selectDays,
  adjustMember,
  toggleInterestTag,
  toggleMustDo,
  toggleStyle,
  resetForm: resetAutoForm,
  startBlank: runStartBlank,
  startPasteCheck: runStartPasteCheck,
  generateTrip
} = useTripCreator({
  initialCity: 'busan',
  initialDays: 3,
  syncCityWithRecommendation: false
})

function close() {
  emit('close')
}

function onKeydown(event: KeyboardEvent) {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    if (step.value === 'auto') step.value = 'choose'
    else close()
  }
}

watch(
  () => props.open,
  async (open) => {
    if (!import.meta.client) return
    if (open) {
      step.value = 'choose'
      resetAutoForm()
      previouslyFocused = document.activeElement as HTMLElement | null
      document.addEventListener('keydown', onKeydown)
      lockBodyScroll()
      await nextTick()
      closeButtonRef.value?.focus({ preventScroll: true })
    } else {
      document.removeEventListener('keydown', onKeydown)
      unlockBodyScroll()
      previouslyFocused?.focus?.({ preventScroll: true })
      previouslyFocused = null
    }
  }
)

onBeforeUnmount(() => {
  if (!import.meta.client) return
  document.removeEventListener('keydown', onKeydown)
  if (props.open) unlockBodyScroll()
})

function startBlank() {
  runStartBlank({ track: true, beforeNavigate: close })
}

function startPasteCheck() {
  runStartPasteCheck({ beforeNavigate: close })
}

async function generateAutoTrip() {
  await generateTrip({ analyticsMode: 'auto_sheet', beforeNavigate: close })
}
</script>

<template>
  <Teleport to="body">
   <Transition name="sheet">
    <div
      v-if="open"
      class="fixed inset-0 z-[70] flex items-end justify-center bg-[#1E3240]/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      @click.self="close"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="建立新行程"
        class="flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-xl sm:max-w-lg sm:rounded-3xl"
      >
        <!-- 標頭 -->
        <div class="flex items-center gap-2 px-5 pt-5 pb-3">
          <button
            v-if="step === 'auto'"
            type="button"
            class="btn-icon-sm inline-flex shrink-0 items-center justify-center rounded-full border border-[#D7E1E8] bg-white text-[#3C5464] transition-colors hover:border-[#1E3240]"
            aria-label="回到建立方式選擇"
            @click="step = 'choose'"
          >
            <span class="inline-flex rotate-90"><ChevronIcon /></span>
          </button>
          <h2 class="text-section font-editorial flex-1 font-bold text-[#1E3240]">
            {{ step === 'choose' ? '建立新行程' : '依喜好自動排' }}
          </h2>
          <button
            ref="closeButtonRef"
            type="button"
            class="btn-icon-sm inline-flex shrink-0 items-center justify-center rounded-full border border-[#D7E1E8] bg-white text-[#3C5464] transition-colors hover:border-[#1E3240]"
            aria-label="關閉"
            @click="close"
          >
            <svg
              aria-hidden="true"
              class="h-3.5 w-3.5"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            >
              <path d="m2 2 10 10M12 2 2 12" />
            </svg>
          </button>
        </div>

        <!-- 第一步：選建立方式 -->
        <div v-if="step === 'choose'" class="space-y-3 px-5 pb-6">
          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-2xl border border-[#B9CFC2] bg-[#EFF5F1] px-4 py-4 text-left transition-colors hover:border-[#4A6B5D]"
            @click="step = 'auto'"
          >
            <span class="flex-1">
              <span class="text-card block font-semibold text-[#1E3240]">
                依喜好自動排
              </span>
              <span class="text-desc mt-0.5 block text-[#5D7485]">
                選目的地、同行成員和想玩的類型，依你們的步調自動產出順路行程。
              </span>
            </span>
            <span class="inline-flex -rotate-90 text-[#4A6B5D]">
              <ChevronIcon />
            </span>
          </button>

          <button
            type="button"
            data-testid="create-paste-check"
            class="flex w-full items-center gap-3 rounded-2xl border border-[#D7E1E8] bg-white px-4 py-4 text-left transition-colors hover:border-[#1E3240]"
            @click="startPasteCheck"
          >
            <span class="flex-1">
              <span class="text-card block font-semibold text-[#1E3240]">
                我已經有行程，貼上來檢查
              </span>
              <span class="text-desc mt-0.5 block text-[#5D7485]">
                貼上自己排好的行程，照你的時間、住宿和巴士建好，幫你看哪天太趕、哪段接不上。
              </span>
            </span>
            <span class="inline-flex text-[#5D7485]">
              <ArrowRightIcon />
            </span>
          </button>

          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-2xl border border-[#D7E1E8] bg-white px-4 py-4 text-left transition-colors hover:border-[#1E3240]"
            @click="startBlank"
          >
            <span class="flex-1">
              <span class="text-card block font-semibold text-[#1E3240]">
                空白開始
              </span>
              <span class="text-desc mt-0.5 block text-[#5D7485]">
                自己選目的地和天數，一站一站慢慢排。
              </span>
            </span>
            <span class="inline-flex text-[#5D7485]">
              <ArrowRightIcon />
            </span>
          </button>

          <p class="text-desc pt-1 text-center text-[#7B91A1]">
            免登入就能排，登入後換手機也找得到。
          </p>
        </div>

        <!-- 第二步：依喜好自動排的條件 -->
        <template v-else>
          <div data-scroll-lock-allow class="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pb-5">
            <p class="text-desc rounded-lg bg-[#E3ECE6]/75 px-3 py-2 text-[#385347]">
              先往下滑選旅遊風格和想玩的類型，選好再按最下方產生，排出來會更合喜好。
            </p>
            <!-- 目的地 -->
            <div class="space-y-2">
              <p class="text-card font-bold text-[#1E3240]">選目的地</p>
              <div class="grid grid-cols-4 gap-1.5" role="group" aria-label="選擇目的地">
                <button
                  v-for="city in AUTO_TRIP_CITIES"
                  :key="city.id"
                  type="button"
                  class="text-desc h-11 rounded-xl border transition-colors"
                  :class="
                    !isCustomDestination && selectedCity === city.id
                      ? 'border-[#4A6B5D] bg-[#E3ECE6] font-bold text-[#1E3240]'
                      : 'border-[#DCE5EC] bg-[#F4F7F9] text-[#5D7485]'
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
              <div v-if="isCustomDestination">
                <label for="sheet-custom-destination" class="sr-only">輸入想去的國家或城市</label>
                <CitySuggestInput input-id="sheet-custom-destination" v-model="customDestination" @enter="generateAutoTrip" />
                <p class="text-desc mt-1.5 text-[#7B91A1]">
                  輸入城市後會自動幫你挑知名景點與餐廳排進行程，進去再自己調整。
                </p>
              </div>
            </div>

            <!-- 日期與天數 -->
            <div class="grid grid-cols-2 gap-3">
              <div class="min-w-0">
                <label for="sheet-date" class="text-label block text-[#7B91A1]">出發日期</label>
                <input
                  id="sheet-date"
                  v-model="startDate"
                  type="date"
                  class="text-body input input-md mt-1 w-full min-w-0 px-3 font-mono-num"
                />
              </div>
              <div class="min-w-0">
                <label for="sheet-days" class="text-label block text-[#7B91A1]">天數</label>
                <select
                  id="sheet-days"
                  :value="selectedDays"
                  class="text-body select mt-1 w-full min-w-0 px-3 pr-8 font-mono-num"
                  @change="selectDays(Number(($event.target as HTMLSelectElement).value))"
                >
                  <option v-for="d in 14" :key="d" :value="d">
                    {{ d }} 天 {{ Math.max(0, d - 1) }} 夜
                  </option>
                </select>
              </div>
            </div>

            <!-- 同行成員 -->
            <div class="space-y-2.5">
              <p class="text-card font-bold text-[#1E3240]">
                同行成員
                <span class="text-desc ml-1 font-normal text-[#7B91A1]">自動調整每日步調</span>
              </p>
              <div class="divide-y divide-[#EDF2F5] overflow-hidden rounded-xl border border-[#DCE5EC] bg-white">
                <div
                  v-for="row in familyRows"
                  :key="row.key"
                  class="flex h-12 items-center justify-between gap-3 px-3.5"
                >
                  <p class="text-desc whitespace-nowrap text-[#1E3240]">
                    {{ row.label }}
                  </p>
                  <div class="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      class="btn-h-sm btn-icon-sm rounded-full border border-[#D7E1E8] bg-[#F4F7F9] font-mono-num transition-colors hover:border-[#1E3240] disabled:opacity-30"
                      :disabled="familyMembers[row.key] === 0 || familyRec.totalMembers <= 1"
                      :aria-label="`減少${row.label}`"
                      @click="adjustMember(row.key, -1)"
                    >
                      −
                    </button>
                    <span class="text-desc font-mono-num w-5 text-center text-[#1E3240]">{{ familyMembers[row.key] }}</span>
                    <button
                      type="button"
                      class="btn-h-sm btn-icon-sm rounded-full border border-[#D7E1E8] bg-[#F4F7F9] font-mono-num transition-colors hover:border-[#1E3240]"
                      :aria-label="`增加${row.label}`"
                      @click="adjustMember(row.key, 1)"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- 當地路線：一日遊、Pass 路線不排航班和住宿 -->
            <label class="flex items-start gap-2.5 rounded-xl border border-[#D7E1E8] bg-white px-3 py-2.5">
              <input v-model="localRoute" type="checkbox" class="mt-0.5 h-4 w-4 shrink-0 accent-[#4A6B5D]">
              <span class="min-w-0">
                <span class="text-body block font-medium text-[#1E3240]">只排當地（一日遊、Pass 路線）</span>
                <span class="text-desc block text-[#7B91A1]">不排航班和住宿，人已經在當地或從別的城市過來玩</span>
              </span>
            </label>

            <!-- 班機時間（選填） -->
            <div v-if="!localRoute" class="space-y-2.5">
              <div class="flex items-center justify-between">
                <p class="text-card font-bold text-[#1E3240]">
                  班機時間
                  <span class="text-desc ml-1 font-normal text-[#7B91A1]">選填，排首尾日用</span>
                </p>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <label class="block">
                  <span class="text-label mb-1 block text-[#7B91A1]">去程抵達</span>
                  <Time24Input v-model="flightArrivalTime" class="input input-sm w-full" aria-label="去程抵達時間" />
                </label>
                <label class="block">
                  <span class="text-label mb-1 block text-[#7B91A1]">回程起飛</span>
                  <Time24Input v-model="flightDepartureTime" class="input input-sm w-full" aria-label="回程起飛時間" />
                </label>
              </div>
              <div class="space-y-1.5">
                <p class="text-desc text-[#7B91A1]">還沒訂機票？先選大概時段估算（訂好再改）：</p>
                <FlightPresetPicker :arrival="flightArrivalTime" :departure="flightDepartureTime" @pick="(a, d) => { flightArrivalTime = a; flightDepartureTime = d }" />
              </div>
            </div>

            <!-- 再去一個城市（陸路接得上的組合，3 天以上） -->
            <SecondCityPicker
              v-if="cityPartners.length"
              :city-name="firstCityName"
              :partners="cityPartners"
              :second-city="secondCity"
              :first-nights="firstCityNights"
              :second-nights="secondCityNights"
              @select="(id) => selectSecondCity(id as BaseCityId | null)"
              @adjust="adjustFirstCityNights"
            />

            <!-- 進出機場與住宿安排（北海道、四國 5 天以上） -->
            <HotelBasePicker
              v-if="multiBaseCity"
              :city="multiBaseCity"
              :days="selectedDays"
              :arrival-code="arrivalAirportCode"
              :departure-code="departureAirportCode"
              :choice="effectiveHotelSwitch"
              @update:arrival-code="setArrivalAirport"
              @update:departure-code="setDepartureAirport"
              @choose="chooseHotelSwitch"
            />

            <!-- 旅遊風格 -->
            <div class="space-y-2.5">
              <p class="text-card font-bold text-[#1E3240]">
                旅遊風格
                <span class="text-desc ml-1 font-normal text-[#7B91A1]">可複選，影響步調與景點</span>
              </p>
              <div class="flex flex-wrap gap-2">
                <label v-for="style in TRAVEL_STYLES" :key="style.id" class="chip">
                  <input type="checkbox" :checked="selectedStyleIds.includes(style.id)" class="chip-input" @change="toggleStyle(style.id)" />
                  <span>{{ selectedStyleIds.includes(style.id) ? '✓' : '+' }}</span>
                  <span class="chip-label">{{ style.label }}</span>
                </label>
              </div>
            </div>

            <!-- 這趟最想做的事（東京、京阪神、首爾）；其他城市維持「想玩的類型」 -->
            <MustDoPicker
              v-if="mustDoOptions.length"
              :options="mustDoOptions"
              :selected-ids="selectedMustDoIds"
              :days="selectedDays"
              :city-name="selectedCityMeta.shortName"
              :local-route="localRoute"
              :multi-city="isMultiCity"
              @toggle="toggleMustDo"
            />
            <!-- 想玩的類型 -->
            <div v-else-if="!isCustomDestination" class="space-y-2.5">
              <p class="text-card font-bold text-[#1E3240]">
                {{ selectedCityMeta.shortName }} {{ travelMonth }} 月想玩的類型
                <span class="text-desc ml-1 font-normal text-[#7B91A1]">可複選</span>
              </p>
              <div class="flex flex-wrap gap-2">
                <label
                  v-for="tag in cityAvailableTags"
                  :key="tag.id"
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
          </div>

          <!-- 產生按鈕固定在底部，不用滑到底 -->
          <div class="border-t border-[#E6EEF3] px-5 py-3.5">
            <button
              type="button"
              :disabled="generating"
              class="btn btn-brand btn-pill btn-lg btn-h-lg w-full"
              @click="generateAutoTrip"
            >
              {{ generating ? '規劃中...' : isCustomDestination ? `開始建立${selectedCityMeta.shortName}行程` : `依喜好排${selectedCityMeta.shortName}行程` }}
            </button>
          </div>
        </template>
      </div>
    </div>
   </Transition>
  </Teleport>
</template>
