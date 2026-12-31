<script setup lang="ts">
import CloseIcon from '~/components/ui/CloseIcon.vue'
import AppIcon from '~/components/ui/AppIcon.vue'
// 「依喜好自動排」問答式：一次問一題，像有人在幫你規劃。2026-12-28 取代一整頁的表單。
// 為什麼改：攤開成一頁十一區，手機要滑很久，第一次用的人一路滑到底直接按產生，
// 交通、班機還是會被略過。一題一題問，每題都會看到；有預設的點一下就過。
// 規則：
// - 目的地、日期一定會問；之後每題都有預設，隨時可以按「直接幫我排」。
// - 每一題都按「下一題」才換題，點選項只是選（2026-12-28 統一：原本單選題點了自動跳，
//   有的題要按、有的不用，使用者抓不到規則；點錯也會被帶走）。
// - 答過的題目變成上方小標籤，點了回去改；改完直接回總覽。
// - 最後一頁總覽，確認後才排。
// 狀態都在 useTripCreator（provide TRIP_CREATOR_KEY），這裡只管第幾題。
import { computed, inject, ref, watch } from 'vue'
import MustDoPicker from '~/components/planner/MustDoPicker.vue'
import HotelBasePicker from '~/components/planner/HotelBasePicker.vue'
import SecondCityPicker from '~/components/planner/SecondCityPicker.vue'
import BookingImportSheet from '~/components/planner/BookingImportSheet.vue'
import WishPlaceBrowserSheet from '~/components/planner/WishPlaceBrowserSheet.vue'
import PlaceAutocomplete from '~/components/place/PlaceAutocomplete.vue'
import Time24Input from '~/components/ui/Time24Input.vue'
import CitySuggestInput from '~/components/ui/CitySuggestInput.vue'
import FlightPresetPicker from '~/components/ui/FlightPresetPicker.vue'
import { interestTagsWithoutStyleDuplicates, isMergedStyleChecked } from '~/data/interestTags'
import DateRangeCalendar from '~/components/ui/DateRangeCalendar.vue'
import TransportModePicker from '~/components/ui/TransportModePicker.vue'
import { TRIP_CREATOR_KEY } from '~/composables/useTripCreator'
import { useVisualViewport } from '~/composables/useVisualViewport'
const { keyboardOpen } = useVisualViewport()
import type { BaseCityId } from '~/data/cityCombos'
import { multiBaseCityFor, MULTI_BASE_MIN_DAYS } from '~/data/multiBaseCities'
import type { Place } from '~/types/travel'
import { AUTO_TRIP_CITIES, TRAVEL_STYLES } from '~/utils/autoGenerateTrip'
import { formatPartyLabel } from '~/utils/partyLabel'
import { returnDateFor } from '~/utils/tripDateRange'
import { CITY_ILLUSTRATIONS, OTHER_DESTINATION_ILLUSTRATION } from '~/data/cityIllustrations'

const emit = defineEmits<{ submit: []; exit: [] }>()

const creator = inject(TRIP_CREATOR_KEY)
if (!creator) throw new Error('TripCreatorWizard 要放在 provide(TRIP_CREATOR_KEY) 底下')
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
  generating,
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
  clearCreatorBookingImport,
  userTouchedDays
} = creator
const { trackEvent } = useAnalytics()

type StepId = 'dest' | 'dates' | 'booked' | 'party' | 'move' | 'route' | 'wants' | 'review'

// 機票飯店訂好了嗎：訂好了（截圖或自己填）／還沒（抓大概時段）／只排當地
type BookedChoice = 'booked' | 'notyet' | 'local'
const bookedChoice = ref<BookedChoice | null>(localRoute.value ? 'local' : bookingImport.value ? 'booked' : null)
function chooseBooked(choice: BookedChoice) {
  bookedChoice.value = choice
  localRoute.value = choice === 'local'
}

// 第二城／進出機場只在用得到時多問一題（天數夠、城市有組合或多據點）
const showRouteStep = computed(() => cityPartners.value.length > 0 || Boolean(multiBaseCity.value))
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

const steps = computed<StepId[]>(() => [
  'dest',
  'dates',
  'booked',
  'party',
  ...(isCustomDestination.value ? [] : (['move'] as StepId[])),
  ...(showRouteStep.value ? (['route'] as StepId[]) : []),
  'wants',
  'review'
])
const current = ref<StepId>('dest')
const visited = ref<Set<StepId>>(new Set(['dest']))
/** 從總覽點回來改：答完直接回總覽，不用把後面每題再走一次 */
const editingFromReview = ref(false)
const stepIndex = computed(() => Math.max(0, steps.value.indexOf(current.value)))
// 題目被拿掉（例如天數改短，第二城那題消失）就退回前一題還在的
watch(steps, (list) => {
  if (!list.includes(current.value)) current.value = list[Math.min(stepIndex.value, list.length - 1)]
})

function goTo(id: StepId) {
  current.value = id
  visited.value.add(id)
  trackEvent('trip_wizard_step', { step: id })
}
function next() {
  if (!canContinue.value) return
  // 看過日期那題就算答了：後面加小孩、長輩不能再偷偷改天數（familyRec 只在沒答過時建議天數）
  if (current.value === 'dates') userTouchedDays.value = true
  if (editingFromReview.value) {
    editingFromReview.value = false
    goTo('review')
    return
  }
  const list = steps.value
  const target = list[Math.min(stepIndex.value + 1, list.length - 1)]
  if (target) goTo(target)
}
/** 標頭的返回：第一題再按就回到「選建立方式」 */
function back() {
  if (editingFromReview.value) {
    editingFromReview.value = false
    goTo('review')
    return
  }
  if (stepIndex.value === 0) emit('exit')
  else goTo(steps.value[stepIndex.value - 1])
}
defineExpose({ back })

function editFromReview(id: StepId) {
  editingFromReview.value = true
  goTo(id)
}

const canContinue = computed(() => {
  if (current.value === 'dest' && isCustomDestination.value) return Boolean(customDestination.value.trim())
  return true
})
// 目的地、日期一定要看過；之後才給「直接幫我排」
const canShortcut = computed(() => stepIndex.value >= 2 && current.value !== 'review')


const showBookingImport = ref(false)
function onBookingImport(sel: Parameters<typeof applyCreatorBookingImport>[0]) {
  applyCreatorBookingImport(sel)
  showBookingImport.value = false
}

const browseOpen = ref(false)
function toggleWishPlace(place: Place) {
  if (selectedWishlist.value.some((item) => item.place.id === place.id)) removeWishlistPlace(place.id)
  else addWishlistPlace(place, false)
}

// ── 每題的答案（上方小標籤、總覽共用同一份文字） ──
const shortDate = (d: string) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : '')
const MODE_LABEL = { transit: '大眾運輸', car: '自駕', taxi: '計程車' } as const
const answers = computed<Record<StepId, string>>(() => {
  const wants: string[] = []
  if (selectedMustDoIds.value.length) wants.push(`最想做 ${selectedMustDoIds.value.length} 項`)
  const extraTypeCount = interestTagsWithoutStyleDuplicates(cityAvailableTags.value).filter((t) => selectedInterestIds.value.includes(t.id)).length
  if (!isCustomDestination.value && extraTypeCount) wants.push(`類型 ${extraTypeCount} 項`)
  const styleLabels = TRAVEL_STYLES.filter((s) => isMergedStyleChecked(s.id, selectedStyleIds.value, selectedInterestIds.value)).map((s) => s.label)
  if (styleLabels.length) wants.push(styleLabels.join('、'))
  if (selectedWishlist.value.length) wants.push(`必去 ${selectedWishlist.value.length} 處`)
  return {
    dest: selectedCityMeta.value.shortName,
    dates: `${shortDate(startDate.value)}–${shortDate(returnDateFor(startDate.value, selectedDays.value))}・${selectedDays.value} 天`,
    booked: localRoute.value
      ? '只排當地'
      : bookingImport.value
        ? '已讀訂位截圖'
        : `抵達 ${flightArrivalTime.value}・回程 ${flightDepartureTime.value}${bookedChoice.value === 'booked' ? '' : '（估）'}${selectedHotel.value ? `・住 ${selectedHotel.value.name}` : ''}`,
    party: formatPartyLabel(familyMembers) || '2位大人',
    move: MODE_LABEL[transportMode.value],
    route: isMultiCity.value
      ? `${firstCityName.value} ${firstCityNights.value} 晚・${selectedCityMeta.value.shortName.split('＋')[1] || ''} ${secondCityNights.value} 晚`
      : multiBaseCity.value
        ? effectiveHotelSwitch.value === 'switch' ? '中途換飯店' : '住同一間'
        : `只去${firstCityName.value}`,
    wants: wants.join('・') || '交給我們排',
    review: ''
  }
})
const STEP_TITLE: Record<StepId, string> = {
  dest: '目的地',
  dates: '日期',
  booked: '機票飯店',
  party: '同行成員',
  move: '怎麼移動',
  route: '城市和住宿',
  wants: '最想做的事',
  review: ''
}
/**
 * 上方小標籤用的短寫法：單排塞得下（東京・5 天・14:00 進出・2大1小），不把題目往下擠。
 * 完整說法在總覽頁（answers）。
 */
const chipText = computed<Record<StepId, string>>(() => {
  const m = familyMembers
  const young = m.teens + m.kids + m.toddlers
  const party = `${m.adults}大${m.seniors ? `${m.seniors}長輩` : ''}${young ? `${young}小` : ''}`
  const arr = flightArrivalTime.value
  const dep = flightDepartureTime.value
  return {
    ...answers.value,
    dates: `${selectedDays.value} 天`,
    booked: localRoute.value ? '只排當地' : bookingImport.value ? '已訂・截圖' : arr === dep ? `${arr} 進出` : `${arr} 到・${dep} 回`,
    party,
    route: isMultiCity.value ? selectedCityMeta.value.shortName : multiBaseCity.value ? (effectiveHotelSwitch.value === 'switch' ? '換飯店' : '住一間') : `只去${firstCityName.value}`
  }
})
/** 上方小標籤：目前這題之前答過的（總覽頁本身就列全部，不再重複） */
const answeredChips = computed<StepId[]>(() =>
  current.value === 'review' ? [] : steps.value.filter((id, i) => i < stepIndex.value && visited.value.has(id))
)

const primaryLabel = computed(() => {
  if (generating.value) return '規劃中...'
  if (current.value === 'review') return isCustomDestination.value ? `開始建立${selectedCityMeta.value.shortName}行程` : `依喜好排${selectedCityMeta.value.shortName}行程`
  if (editingFromReview.value) return '回到總覽'
  return current.value === 'wants' ? '看總覽' : '下一題'
})
function primary() {
  if (current.value === 'review') emit('submit')
  else next()
}
function shortcut() {
  trackEvent('trip_wizard_shortcut', { from: current.value })
  emit('submit')
}
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <!-- 進度：一格一題 -->
    <div class="px-5" aria-hidden="true">
      <div class="flex gap-1">
        <span
          v-for="(id, i) in steps"
          :key="`bar-${id}`"
          class="h-1 flex-1 rounded-full transition-colors"
          :class="i <= stepIndex ? 'bg-[#4A6B5D]' : 'bg-[#EDE6DA]'"
        />
      </div>
    </div>

    <div data-scroll-lock-allow class="flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-3 text-left" data-testid="wizard-body">
      <!-- 答過的題目：點了回去改 -->
      <!-- 一排就好：塞不下就左右滑，不長成好幾排把題目往下推 -->
      <div v-if="answeredChips.length" class="-mx-5 mb-4 flex gap-1.5 no-scrollbar overflow-x-auto px-5" data-testid="wizard-answers">
        <button
          v-for="id in answeredChips"
          :key="`chip-${id}`"
          type="button"
          class="text-label shrink-0 whitespace-nowrap rounded-full border border-[#DDD3C4] bg-[#FAF8F3] px-2.5 py-1 text-[#54473F] hover:border-[#4A6B5D]"
          :aria-label="`改${STEP_TITLE[id]}：${answers[id]}`"
          @click="goTo(id)"
        >
          {{ chipText[id] }}
        </button>
      </div>

      <Transition name="wizard-q" mode="out-in">
        <!-- 1 目的地 -->
        <section v-if="current === 'dest'" key="dest" data-testid="wizard-dest">
          <h3 class="text-section font-bold text-[#3D2C24]">想去哪裡？</h3>
          <!-- 城市插畫卡：看圖找城市比讀字快。插畫清單在 data/cityIllustrations.ts；還沒有圖的城市只放名字，
               名字撐滿卡片置中（同一排卡片等高，不留空白圖框） -->
          <div class="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="選擇目的地">
            <button
              v-for="city in AUTO_TRIP_CITIES"
              :key="city.id"
              type="button"
              class="flex flex-col overflow-hidden rounded-xl border text-left transition-colors"
              :class="!isCustomDestination && selectedCity === city.id ? 'border-[#4A6B5D] bg-[#DCEFE0] ring-1 ring-[#4A6B5D]/40' : 'border-[#E3DACB] bg-[#FAF8F3] hover:border-[#93877C]'"
              :aria-pressed="!isCustomDestination && selectedCity === city.id"
              :data-testid="`dest-${city.id}`"
              @click="selectCity(city.id)"
            >
              <img
                v-if="CITY_ILLUSTRATIONS[city.id]"
                :src="CITY_ILLUSTRATIONS[city.id]"
                alt=""
                width="420"
                height="315"
                decoding="async"
                class="block aspect-[4/3] w-full object-contain px-1.5 pt-1.5"
              />
              <span
                class="flex flex-1 items-center justify-center px-2 py-1.5 text-center"
                :class="[
                  CITY_ILLUSTRATIONS[city.id] ? 'text-desc' : 'text-card',
                  !isCustomDestination && selectedCity === city.id ? 'font-bold text-[#3D2C24]' : 'text-[#54473F]'
                ]"
              >{{ city.shortName }}</span>
            </button>
            <button
              type="button"
              class="flex flex-col overflow-hidden rounded-xl border border-dashed text-left transition-colors"
              :class="isCustomDestination ? 'border-[#4A6B5D] bg-[#DCEFE0] ring-1 ring-[#4A6B5D]/40' : 'border-[#4A6B5D]/60 bg-[#FAF8F3] hover:border-[#4A6B5D]'"
              :aria-pressed="isCustomDestination"
              data-testid="dest-custom"
              @click="selectCustomDestination"
            >
              <img
                :src="OTHER_DESTINATION_ILLUSTRATION"
                alt=""
                width="420"
                height="315"
                decoding="async"
                class="block aspect-[4/3] w-full object-contain px-1.5 pt-1.5"
              />
              <span class="text-desc block px-2 py-1.5 text-center" :class="isCustomDestination ? 'font-bold text-[#3D2C24]' : 'text-[#4A6B5D]'">其他國家</span>
            </button>
          </div>
          <div v-if="isCustomDestination" class="mt-3">
            <label for="wizard-custom-destination" class="sr-only">輸入想去的國家或城市</label>
            <CitySuggestInput input-id="wizard-custom-destination" v-model="customDestination" @enter="next" />
            <p class="text-desc mt-1.5 text-[#736862]">會自動挑知名景點和餐廳，進去再調整。</p>
          </div>
        </section>

        <!-- 2 日期 -->
        <section v-else-if="current === 'dates'" key="dates" data-testid="wizard-dates">
          <h3 class="text-section font-bold text-[#3D2C24]">哪天出發、哪天回來？</h3>
          <DateRangeCalendar
            class="mt-3"
            :start-date="startDate"
            :days="selectedDays"
            @update:start-date="(v) => { startDate = v }"
            @update:days="selectDays"
          />
        </section>

        <!-- 3 機票飯店 -->
        <section v-else-if="current === 'booked'" key="booked" class="space-y-3" data-testid="wizard-booked">
          <h3 class="text-section font-bold text-[#3D2C24]">機票和飯店訂好了嗎？</h3>
          <div class="grid gap-1.5" role="radiogroup" aria-label="機票和飯店訂好了嗎">
            <button
              v-for="opt in ([
                { id: 'booked', label: '訂好了', hint: '傳訂位截圖自動填，或自己填時間和飯店' },
                { id: 'notyet', label: '還沒訂', hint: '先估時段，之後可改' },
                { id: 'local', label: '只排當地', hint: '一日遊、Pass 路線，不排航班住宿' }
              ] as const)"
              :key="opt.id"
              type="button"
              role="radio"
              :aria-checked="bookedChoice === opt.id"
              class="text-desc min-h-11 rounded-xl border px-3 py-2 text-left transition-colors"
              :class="bookedChoice === opt.id ? 'border-[#4A6B5D] bg-[#DCEFE0] font-bold text-[#3D2C24]' : 'border-[#E3DACB] bg-[#FAF8F3] text-[#736862]'"
              :data-testid="`booked-${opt.id}`"
              @click="chooseBooked(opt.id)"
            >
              <span class="block">{{ opt.label }}</span>
              <span class="text-mini block font-normal text-[#736862]">{{ opt.hint }}</span>
            </button>
          </div>

          <!-- 訂好了：截圖最快；沒截圖自己填 -->
          <div v-if="bookedChoice === 'booked'" class="space-y-3 pt-1">
            <button
              v-if="!bookingImport"
              type="button"
              class="text-body flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#4A6B5D]/40 bg-[#F1F6F3] font-medium text-[#2F4A3E] transition-colors hover:border-[#4A6B5D]"
              data-testid="creator-booking-import"
              @click="showBookingImport = true"
            >
              <AppIcon name="camera" :size="16" />用訂位截圖自動填
            </button>
            <div v-else class="rounded-xl border border-[#4A6B5D]/30 bg-[#F1F6F3] px-3 py-2 text-[#2F4A3E]" data-testid="creator-booking-summary">
              <div class="flex items-start justify-between gap-2">
                <p class="text-label">已讀訂位截圖，建好行程後自動填進去</p>
                <button type="button" class="text-label shrink-0 text-[#736862] underline hover:text-[#3D2C24]" @click="clearCreatorBookingImport">不要用</button>
              </div>
              <ul class="text-desc mt-1 space-y-0.5">
                <li v-for="line in bookingImportSummary" :key="line" class="break-words">{{ line }}</li>
              </ul>
            </div>
            <template v-if="!bookingImport">
              <p class="text-label text-[#736862]">沒有截圖？自己填：</p>
              <div class="grid grid-cols-2 gap-2">
                <label class="block">
                  <span class="text-label mb-1 block text-[#736862]">去程抵達</span>
                  <Time24Input v-model="flightArrivalTime" class="input input-sm w-full rounded-xl" aria-label="去程抵達時間" />
                </label>
                <label class="block">
                  <span class="text-label mb-1 block text-[#736862]">回程起飛</span>
                  <Time24Input v-model="flightDepartureTime" class="input input-sm w-full rounded-xl" aria-label="回程起飛時間" />
                </label>
              </div>
              <div v-if="canPickHotel" class="space-y-1">
                <div class="flex items-center justify-between">
                  <p class="text-label text-[#736862]">下榻飯店</p>
                  <button v-if="selectedHotel" type="button" class="text-label text-[#736862] underline hover:text-[#3D2C24]" @click="clearHotel">清除</button>
                </div>
                <div v-if="selectedHotel" class="text-desc min-w-0 break-words rounded-xl border border-[#C5D8CC] bg-[#DCEFE0]/70 px-3 py-2 text-[#3D2C24]">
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
            </template>
          </div>

          <!-- 還沒訂：抓大概時段 -->
          <div v-else-if="bookedChoice === 'notyet'" class="space-y-2 pt-1">
            <p class="text-label text-[#736862]">大概什麼時段的班機？</p>
            <FlightPresetPicker :arrival="flightArrivalTime" :departure="flightDepartureTime" @pick="(a, d) => { flightArrivalTime = a; flightDepartureTime = d }" />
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
        </section>

        <!-- 4 同行成員 -->
        <section v-else-if="current === 'party'" key="party" data-testid="wizard-party">
          <h3 class="text-section font-bold text-[#3D2C24]">跟誰去？</h3>
          <p class="text-desc mt-1 text-[#736862]">有阿公阿嬤會避開階梯多的站。</p>
          <div class="mt-3 divide-y divide-[#EDE6DA] overflow-hidden rounded-xl border-[1.5px] border-[#DDD3C4] bg-white">
            <div
              v-for="row in familyRows"
              :key="row.key"
              class="flex h-11 items-center justify-between gap-3 px-3.5"
            >
              <p class="text-desc whitespace-nowrap text-[#3D2C24]">{{ row.label }} <span v-if="row.ages" class="text-mini text-[#736862]">{{ row.ages }}</span></p>
              <div class="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  class="btn-line btn-icon-sm font-mono-num disabled:opacity-30"
                  :disabled="familyMembers[row.key] === 0 || familyRec.totalMembers <= 1"
                  :aria-label="`減少${row.label}`"
                  @click="adjustMember(row.key, -1)"
                >
                  −
                </button>
                <span class="text-desc font-mono-num w-5 text-center text-[#3D2C24]">{{ familyMembers[row.key] }}</span>
                <button
                  type="button"
                  class="btn-line btn-icon-sm font-mono-num disabled:opacity-30"
                  :aria-label="`增加${row.label}`"
                  @click="adjustMember(row.key, 1)"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- 5 怎麼移動（預設照目的地） -->
        <section v-else-if="current === 'move'" key="move" data-testid="wizard-move">
          <h3 class="text-section font-bold text-[#3D2C24]">在{{ selectedCityMeta.shortName }}怎麼移動？</h3>
          <TransportModePicker class="mt-3" illustrated :model-value="transportMode" @update:model-value="selectTransportMode" />
        </section>

        <!-- 6 城市和住宿（用得到才問） -->
        <section v-else-if="current === 'route'" key="route" class="space-y-6" data-testid="wizard-route">
          <h3 class="text-section font-bold text-[#3D2C24]">城市和住宿怎麼安排？</h3>
          <SecondCityPicker
            v-if="cityPartners.length"
            :city-name="firstCityName"
            :partners="cityPartners"
            :second-city="secondCity"
            :first-nights="firstCityNights"
            :second-nights="secondCityNights"
            @select="(cityId) => selectSecondCity(cityId as BaseCityId | null)"
            @adjust="adjustFirstCityNights"
          />
          <HotelBasePicker
            v-if="multiBaseCity"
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
          <p v-if="stayHint" class="text-desc text-[#736862]">{{ stayHint }}</p>
        </section>

        <!-- 7 這趟想怎麼玩：風格（偏好）＋想做的事/必去地點（必排）合併成一區 -->
        <section v-else-if="current === 'wants'" key="wants" data-testid="wizard-wants">
          <div>
            <h3 class="text-section font-bold text-[#3D2C24]">這趟想怎麼玩？</h3>
            <p class="text-desc mt-1 text-[#736862]">可以不選，交給我們排。</p>
          </div>

          <div class="mt-4 rounded-2xl border border-[#E3DACB] bg-[#FFFDF9] p-4">
            <!-- 上：想多排什麼（偏好，影響整趟怎麼排）。風格跟類型重複的三組只顯示風格，規則見 data/interestTags.ts；
                 季節、在地特色類型跟規劃器第 1 步給一樣的選項（偏好；下面「一定排進去」是指定地點，不是同一件事） -->
            <p class="text-label font-bold text-[#4A6B5D]">想多排什麼 <span class="font-normal text-[#736862]">可複選</span></p>
            <div class="mt-2 flex flex-wrap gap-1.5" data-testid="wizard-prefs">
              <label v-for="style in TRAVEL_STYLES" :key="`style-${style.id}`" class="chip [height:36px] [min-height:36px]">
                <input type="checkbox" :checked="isMergedStyleChecked(style.id, selectedStyleIds, selectedInterestIds)" class="chip-input" @change="toggleStyle(style.id)" />
                <span aria-hidden="true">{{ isMergedStyleChecked(style.id, selectedStyleIds, selectedInterestIds) ? '✓' : '＋' }}</span>
                <span class="chip-label">{{ style.label }}</span>
              </label>
              <template v-if="!isCustomDestination">
                <label v-for="tag in interestTagsWithoutStyleDuplicates(cityAvailableTags)" :key="`tag-${tag.id}`" class="chip [height:36px] [min-height:36px]">
                  <input type="checkbox" :checked="selectedInterestIds.includes(tag.id)" class="chip-input" @change="toggleInterestTag(tag.id)" />
                  <span aria-hidden="true">{{ selectedInterestIds.includes(tag.id) ? '✓' : '＋' }}</span>
                  <span class="chip-label">{{ tag.label }}</span>
                  <span v-if="tag.seasonalBadge" class="badge badge-success badge-pill badge-sm">{{ tag.seasonalBadge }}</span>
                </label>
              </template>
            </div>

            <div class="my-4 border-t border-dashed border-[#E3DACB]" />

            <!-- 下：勾了必排進去 -->
            <p class="text-label font-bold text-[#4A6B5D]">一定排進去 <span class="font-normal text-[#736862]">勾了就排，其他天自動補</span></p>

            <div v-if="mustDoOptions.length" class="mt-2">
              <MustDoPicker
                embedded
                :options="mustDoOptions"
                :selected-ids="selectedMustDoIds"
                :days="selectedDays"
                :city-name="selectedCityMeta.shortName"
                :local-route="localRoute"
                :multi-city="isMultiCity"
                @toggle="toggleMustDo"
              />
              <button
                type="button"
                class="mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#B9C9D4] bg-white text-label text-[#736862] transition-colors hover:border-[#93877C] hover:text-[#3D2C24]"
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
            </div>

            <div v-if="!isCustomDestination" class="mt-3">
              <p class="text-desc text-[#736862]">必去地點</p>
              <PlaceAutocomplete
                class="mt-1.5"
                :city-id="tripCityId"
                :city-label="selectedCityMeta.shortName"
                :exclude-ids="selectedWishlist.map((item) => item.place.id)"
                :placeholder="`搜尋${selectedCityMeta.shortName}必去地點...`"
                @select="addWishlistPlace"
              />
              <div v-if="selectedWishlist.length > 0" class="flex flex-wrap gap-1.5 pt-2">
                <span v-for="item in selectedWishlist" :key="`wish-${item.place.id}`" class="chip chip-sm">
                  <span class="chip-label">{{ item.place.name.replace(/（.*?）/g, '') }}</span>
                  <button type="button" class="chip-remove" :aria-label="`移除${item.place.name}`" @click="removeWishlistPlace(item.place.id)"><CloseIcon :size="14" /></button>
                </span>
              </div>
            </div>
          </div>
        </section>

        <!-- 8 總覽：每一列點了回去改 -->
        <section v-else key="review" data-testid="wizard-review">
          <h3 class="text-section font-bold text-[#3D2C24]">確認一下，就幫你排</h3>
          <ul class="mt-3 divide-y divide-[#EDE6DA] overflow-hidden rounded-xl border-[1.5px] border-[#DDD3C4] bg-white">
            <li v-for="id in steps.filter((s) => s !== 'review')" :key="`review-${id}`">
              <button
                type="button"
                class="flex min-h-11 w-full items-center gap-3 px-3.5 py-2 text-left hover:bg-[#FAF8F3]"
                :data-testid="`review-${id}`"
                @click="editFromReview(id)"
              >
                <span class="text-label w-20 shrink-0 text-[#736862]">{{ STEP_TITLE[id] }}</span>
                <span class="text-desc min-w-0 flex-1 break-words text-[#3D2C24]">{{ answers[id] }}</span>
                <span class="text-label shrink-0 text-[#4A6B5D]">改</span>
              </button>
            </li>
          </ul>
        </section>
      </Transition>
    </div>

    <!-- 底部：主要按鈕固定；鍵盤打開時壓縮內距但維持可見可點 -->
    <div
      class="flex shrink-0 items-center gap-3 border-t border-[#EDE6DA] bg-white px-5"
      :class="keyboardOpen ? 'py-2' : 'py-3.5'"
    >
      <button
        v-if="canShortcut && !keyboardOpen"
        type="button"
        class="text-desc shrink-0 text-[#736862] underline underline-offset-2 hover:text-[#3D2C24]"
        :disabled="generating"
        data-testid="wizard-shortcut"
        @click="shortcut"
      >
        直接幫我排
      </button>
      <button
        type="button"
        :disabled="generating || !canContinue"
        class="btn-ink doodle-press flex-1 text-body"
        :class="keyboardOpen ? 'h-10' : 'h-12'"
        data-testid="wizard-primary"
        @click="primary"
      >
        {{ primaryLabel }}
      </button>
    </div>
  </div>
</template>

<style scoped>
/* 換題只用純 opacity 淡入淡出，避免 iOS Safari 搭配外層捲動／鍵盤調整時 transform 產生殘影疊加 */
.wizard-q-enter-active,
.wizard-q-leave-active {
  transition: opacity 0.14s ease;
}
.wizard-q-enter-from,
.wizard-q-leave-to {
  opacity: 0;
}
@media (prefers-reduced-motion: reduce) {
  .wizard-q-enter-active,
  .wizard-q-leave-active {
    transition: none;
  }
}
</style>
