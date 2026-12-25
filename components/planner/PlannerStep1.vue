<script setup lang="ts">
// STEP 1：目的地、日期與移動方式（自規劃器主檔拆出）
import { AUTO_TRIP_CITIES, TRAVEL_STYLES, TRIP_DAYS_MAX } from '~/utils/autoGenerateTrip'
import CitySuggestInput from '~/components/ui/CitySuggestInput.vue'
import ChevronIcon from '~/components/ui/ChevronIcon.vue'
import SecondCityPicker from '~/components/planner/SecondCityPicker.vue'
import { MULTI_CITY_MIN_DAYS, comboIdFor, comboParts, comboPartners } from '~/data/cityCombos'
import { getAvailableInterestTags } from '~/data/interestTags'
import { mustDoOptionsFor } from '~/data/mustDoOptions'
import type { Place, PlannerState } from '~/types/travel'
import {
  getDestinationTimezoneInfo,
  resolveDestinationAirport,
  resolveDestinationProfile
} from '~/utils/destination'
const props = defineProps<{
  state: PlannerState
  readonly?: boolean
  isCustomDestination?: boolean
  customDestinationLabel?: string
  /** 名單查不到時向 AI 查詢目的地的狀態 */
  destinationLookupStatus?: 'idle' | 'loading' | 'failed'
}>()
const emit = defineEmits<{
  (e: 'toggleStyle', id: string): void
  (e: 'switchCity', id: Place['cityId']): void
  (e: 'enableCustom'): void
  (e: 'changeCustomDestination', value: string): void
  (e: 'setDays', count: number): void
  (e: 'toggleInterest', id: string): void
}>()

// 自訂目的地輸入：打完（離開輸入框或按 Enter）才送出，由規劃器決定要不要先確認
// （已排了站的行程改目的地會問要不要另開新行程）。送出後輸入框先回到目前值，
// 規劃器真的改了 state 再跟著更新。
const destDraft = ref(props.state.customDestination || '')
watch(
  () => props.state.customDestination,
  (v) => {
    destDraft.value = v || ''
  }
)
function commitDestination() {
  if (props.readonly) return
  const next = destDraft.value.trim()
  if (next === (props.state.customDestination || '').trim()) return
  emit('changeCustomDestination', next)
  destDraft.value = props.state.customDestination || ''
}

// 多城市：cityId 是「A-B」組合代號（data/cityCombos.ts），格子亮第一城，第二城在「再去一個城市」選
const firstCityId = computed(() => comboParts(props.state.cityId)?.[0] ?? props.state.cityId)
const secondCityId = computed(() => comboParts(props.state.cityId)?.[1] ?? null)
const cityShortName = (id: string) => AUTO_TRIP_CITIES.find((c) => c.id === id)?.shortName || id
const cityPartners = computed(() =>
  !props.isCustomDestination && props.state.days.length >= MULTI_CITY_MIN_DAYS
    ? comboPartners(firstCityId.value).map((p) => ({ ...p, name: cityShortName(p.cityId) }))
    : []
)
function pickCity(cityId: string) {
  // 點已選的第一城不動，免得把第二城清掉
  if (!props.isCustomDestination && cityId === firstCityId.value) return
  emit('switchCity', cityId as Place['cityId'])
}
function pickSecondCity(cityId: string | null) {
  const next = cityId ? comboIdFor(firstCityId.value, cityId) : firstCityId.value
  if (next && next !== props.state.cityId) emit('switchCity', next as Place['cityId'])
}

// 想玩的類型：跟建立表單同一份標籤來源，但顯示條件不同。
// 建立表單對有勾選清單的城市（東京、京阪神、首爾）問的是「必去」不是「類型」，
// 避免同一時間問兩次——那在建立當下是對的。
// 規劃器這裡不跟著擋：
//   1. interestIds 走的是主生成路徑 rankPlacesByInterestTags，不分城市。
//      擋掉等於讓最熱門的三個城市摸不到一個有效的控制項，
//      按「換一組」只能靠亂數，不能說「這次我想多看寺廟」。
//   2. 必去是「這幾個指定地點」，類型是「我偏好哪一類」，不是同一件事；
//      使用者這時候必去已經選完了，再給類型是補充不是重複。
const travelMonth = computed(() => {
  const m = Number(props.state.startDate?.split('-')[1])
  return Number.isNaN(m) || m < 1 || m > 12 ? 4 : m
})
/** 建立時問過必去的城市：標題下加一行，說明這裡不是要你重選 */
const hasMustDoList = computed(() => mustDoOptionsFor(props.state.cityId).length > 0)
const interestTags = computed(() => getAvailableInterestTags(travelMonth.value, props.state.cityId))

const TRANSPORT_MODES = [
  { id: 'transit', label: '大眾運輸' },
  { id: 'car', label: '自駕' },
  { id: 'taxi', label: '計程車' },
] as const

function onDaysChange(ev: Event) {
  emit('setDays', Number((ev.target as HTMLSelectElement).value))
  // 要確認才刪天數時先跳回目前天數，確認後 state 變了再跟著更新
  ;(ev.target as HTMLSelectElement).value = String(props.state.days.length)
}

// 自訂目的地解析結果：顯示「已解析：時區／機場」或「查無」提示
const customDestinationInfo = computed(() => {
  const raw = props.state.customDestination?.trim() || ''
  if (!raw) return null
  const profile = resolveDestinationProfile(raw)
  const tz = getDestinationTimezoneInfo(
    props.state.cityId,
    raw,
    props.state.startDate ? new Date(`${props.state.startDate}T12:00:00`) : new Date()
  )
  const airport = resolveDestinationAirport(props.state.cityId, raw)
  return { raw, profile, tz, airport }
})
</script>

<template>
    <!-- 跟「建立新行程」表單（components/planner/TripCreatorForm.vue）是兩份不同的表單，不是入口不同的同一份：
         重疊的只有「選目的地」與「日期天數」，那兩塊的資料來源（AUTO_TRIP_CITIES、TRIP_DAYS_MAX）已經共用，不會走鐘。
         其餘各自負責：建立表單有成員、必去、飯店、班機（那些在規劃器是 STEP 2）；
         這裡有「主要移動方式」，建立表單沒有。改版面時不用兩邊跟著改。
         這裡已經在大卡片裡，所以裡面不再套 20px 卡片（日期群組用 rounded-xl），單選一律用 rounded-xl 方塊、複選用膠囊 chip -->
    <section class="space-y-5 pb-6">
      <div class="paper-panel p-5 sm:p-6 space-y-6">
        <div>
          <h2 class="text-section font-bold text-[#1E3240]">目的地與日期</h2>
        </div>

        <!-- 目的地 -->
        <div>
          <h3 class="text-card font-bold text-[#1E3240]">選目的地</h3>
          <div class="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-9" role="group" aria-label="選擇目的地">
            <button
              v-for="city in AUTO_TRIP_CITIES"
              :key="`step1-city-${city.id}`"
              type="button"
              :disabled="readonly"
              class="text-desc h-11 rounded-xl border transition-colors"
              :class="
                !isCustomDestination && firstCityId === city.id
                  ? 'border-[#4A6B5D] bg-[#E3ECE6] font-bold text-[#1E3240]'
                  : 'border-[#DCE5EC] bg-[#F4F7F9] text-[#566C7C]'
              "
              :aria-pressed="!isCustomDestination && firstCityId === city.id"
              @click="pickCity(city.id)"
            >
              {{ city.shortName }}
            </button>
            <button
              type="button"
              :disabled="readonly"
              class="text-desc col-span-2 h-11 rounded-xl border border-dashed transition-colors sm:col-span-1"
              :class="isCustomDestination ? 'border-[#4A6B5D] bg-[#E3ECE6] font-bold text-[#1E3240]' : 'border-[#4A6B5D]/60 bg-white text-[#4A6B5D]'"
              :aria-pressed="isCustomDestination"
              @click="emit('enableCustom')"
            >
              ＋ 其他國家
            </button>
          </div>

          <!-- 其他國家：輸入想去的國家或城市；打完（Enter、選建議或離開輸入框）才送出 -->
          <div v-if="isCustomDestination" class="mt-2.5 space-y-1.5" @focusout="commitDestination">
            <label for="custom-dest-input" class="sr-only">輸入想去的國家或城市</label>
            <CitySuggestInput
              v-model="destDraft"
              input-id="custom-dest-input"
              @enter="commitDestination"
              @pick="nextTick(commitDestination)"
            />
            <p v-if="customDestinationInfo && customDestinationInfo.profile" class="text-desc text-[#385347]">
              已解析：{{ customDestinationInfo.profile.label }} ·
              {{ customDestinationInfo.tz.label
              }}<template v-if="customDestinationInfo.airport?.code">
                · {{ customDestinationInfo.airport.name }}（{{ customDestinationInfo.airport.code }}）</template
              ><span v-if="customDestinationInfo.profile.aiLookup" class="text-[#566C7C]">
                ・名單裡沒有，這是 AI 查到的資料，請確認時差與機場是否正確</span>
            </p>
            <p v-else-if="customDestinationInfo && destinationLookupStatus === 'loading'" class="text-desc text-[#566C7C]">
              名單裡沒有「{{ customDestinationInfo.raw }}」，正在查詢時區、機場與幣別…
            </p>
            <p v-else-if="customDestinationInfo" class="text-desc text-[#B84A27]">
              查無「{{ customDestinationInfo.raw }}」的時區與機場，時差與登機證將顯示「待確認」，不會沿用釜山設定；可改填國家或主要城市名（例如「紐西蘭」）。
            </p>
          </div>
        </div>

        <!-- 日期與天數 -->
        <div>
          <div class="rounded-xl border border-[#D7E1E8] bg-white">
            <div class="grid grid-cols-2 items-center divide-x divide-[#E6EEF3]">
              <div class="px-3 py-2 sm:px-5 sm:py-2.5">
                <label for="step1-date" class="text-label block text-[#566C7C]">出發日期</label>
                <input
                  id="step1-date"
                  v-model="state.startDate"
                  :disabled="readonly"
                  type="date"
                  class="text-body mt-0.5 h-9 w-full cursor-pointer bg-transparent font-mono-num text-[#1E3240] focus:outline-none"
                  @change="state.startDateIsDefault = false"
                />
              </div>
              <div class="px-3 py-2 sm:px-5 sm:py-2.5">
                <label for="step1-days" class="text-label block text-[#566C7C]">天數</label>
                <div class="relative">
                  <select
                    id="step1-days"
                    :value="state.days.length"
                    :disabled="readonly"
                    class="text-body mt-0.5 h-9 w-full min-w-0 cursor-pointer appearance-none bg-transparent pl-0.5 pr-6 font-mono-num text-[#1E3240] focus:outline-none"
                    @change="onDaysChange"
                  >
                    <option v-for="d in TRIP_DAYS_MAX" :key="d" :value="d">{{ d }} 天 {{ d - 1 }} 夜</option>
                  </select>
                  <ChevronIcon class="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-[#566C7C]" />
                </div>
              </div>
            </div>
          </div>
          <p v-if="state.startDateIsDefault" class="text-desc mt-1.5 text-[#8A5A00]" data-testid="start-date-default">你貼的行程沒寫出發日，先用預設日期，改成你的出發日就好。</p>
        </div>

        <!-- 再去一個城市（陸路接得上的組合，3 天以上）：跟建立新行程同一個元件；晚數照第 2 步的住宿 -->
        <div v-if="cityPartners.length">
          <SecondCityPicker
            :city-name="cityShortName(firstCityId)"
            :partners="cityPartners"
            :second-city="secondCityId"
            nights-hint="每個城市住幾晚，到第 2 步填住宿時決定。"
            @select="pickSecondCity"
          />
        </div>

        <!-- 旅遊風格：建立時選的帶進來，這裡可改，不用重選 -->
        <div>
          <h3 class="text-card font-bold text-[#1E3240]">旅遊風格<span class="text-desc ml-1 font-normal text-[#566C7C]">（可複選）</span></h3>
          <div class="mt-2 flex flex-wrap gap-2">
            <label v-for="style in TRAVEL_STYLES" :key="style.id" class="chip">
              <input type="checkbox" :checked="state.travelStyles?.includes(style.id)" :disabled="readonly" class="chip-input" @change="emit('toggleStyle', style.id)" />
              <span>{{ state.travelStyles?.includes(style.id) ? '✓' : '+' }}</span>
              <span class="chip-label">{{ style.label }}</span>
            </label>
          </div>
        </div>

        <!-- 想玩的類型：建立時選的帶進來，這裡可改，不用重選（跟旅遊風格一致） -->
        <div v-if="interestTags.length">
          <h3 class="text-card font-bold text-[#1E3240]">想玩的類型<span class="text-desc ml-1 font-normal text-[#566C7C]">（可複選）</span></h3>
          <p v-if="hasMustDoList" class="text-desc mt-0.5 text-[#566C7C]">你選的必去照排，這裡是其餘空檔要偏向哪一類</p>
          <div class="mt-2 flex flex-wrap gap-2">
            <label v-for="tag in interestTags" :key="`interest-${tag.id}`" class="chip">
              <input type="checkbox" :checked="state.interestIds?.includes(tag.id)" :disabled="readonly" class="chip-input" @change="emit('toggleInterest', tag.id)" />
              <span>{{ state.interestIds?.includes(tag.id) ? '✓' : '+' }}</span>
              <span class="chip-label">{{ tag.label }}</span>
              <span v-if="tag.seasonalBadge" class="badge badge-success badge-pill badge-sm">{{ tag.seasonalBadge }}</span>
            </label>
          </div>
        </div>

        <!-- 主要移動方式 -->
        <div>
          <h3 class="text-card font-bold text-[#1E3240]">主要移動方式</h3>
          <div class="mt-2 grid grid-cols-3 gap-1.5 sm:max-w-md" role="group" aria-label="主要移動方式">
            <button
              v-for="mode in TRANSPORT_MODES"
              :key="mode.id"
              type="button"
              :disabled="readonly"
              class="text-desc h-11 rounded-xl border transition-colors"
              :class="
                state.transportMode === mode.id
                  ? 'border-[#4A6B5D] bg-[#E3ECE6] font-bold text-[#1E3240]'
                  : 'border-[#DCE5EC] bg-[#F4F7F9] text-[#566C7C]'
              "
              :aria-pressed="state.transportMode === mode.id"
              @click="state.transportMode = mode.id"
            >
              {{ mode.label }}
            </button>
          </div>
        </div>
      </div>
    </section>
</template>
