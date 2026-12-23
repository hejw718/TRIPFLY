<script setup lang="ts">
// STEP 1：目的地、日期與移動方式（自規劃器主檔拆出）
import { TRAVEL_STYLES } from '~/utils/autoGenerateTrip'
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
  (e: 'addDay'): void
  (e: 'removeDay'): void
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
  const next = destDraft.value.trim()
  if (next === (props.state.customDestination || '').trim()) return
  emit('changeCustomDestination', next)
  destDraft.value = props.state.customDestination || ''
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
    <section class="space-y-5 pb-6">
      <div class="paper-panel p-5 sm:p-6 space-y-5">
        <div>
          <p class="text-mini font-mono-num text-[#4A6B5D] font-semibold">STEP 01</p>
          <h2 class="text-section font-bold text-[#1E3240] mt-0.5">選擇目的地、日期與移動方式</h2>
          <p class="text-desc text-[#566C7C] mt-1">
            先決定要去哪裡玩幾天，系統會自動套用對應的時差與交通計算規則。
          </p>
        </div>

        <!-- 旅遊風格：建立時選的帶進來，這裡可改，不用重選 -->
        <div class="space-y-2.5">
          <p class="text-desc font-medium text-[#1E3240]">旅遊風格（可複選）</p>
          <div class="flex flex-wrap gap-2">
            <label v-for="style in TRAVEL_STYLES" :key="style.id" class="chip">
              <input type="checkbox" :checked="state.travelStyles?.includes(style.id)" :disabled="readonly" class="chip-input" @change="emit('toggleStyle', style.id)" />
              <span>{{ state.travelStyles?.includes(style.id) ? '✓' : '+' }}</span>
              <span class="chip-label">{{ style.label }}</span>
            </label>
          </div>
        </div>

        <!-- 6 大熱門日韓城市 ＋ 自訂全球任何國家／城市 -->
        <div class="space-y-2.5">
          <p class="text-desc font-medium text-[#1E3240]">目的地城市（支援全世界任何國家）</p>
          <div class="grid grid-cols-3 sm:grid-cols-8 gap-2">
            <button
              v-for="city in [
                { id: 'busan', label: '釜山' },
                { id: 'seoul', label: '首爾' },
                { id: 'kansai', label: '京阪神' },
                { id: 'tokyo', label: '東京' },
                { id: 'okinawa', label: '沖繩' },
                { id: 'shikoku', label: '四國' },
                { id: 'hokkaido', label: '北海道' },
              ]"
              :key="`step1-city-${city.id}`"
              type="button"
              :disabled="readonly"
              class="btn-h-md btn-h-rect whitespace-nowrap border font-medium transition-colors"
              :class="
                !isCustomDestination && state.cityId === city.id
                  ? 'bg-[#1E3240] text-white border-[#1E3240]'
                  : 'bg-[#F4F7F9] text-[#566C7C] border-[#D7E1E8] hover:border-[#1E3240]'
              "
              @click="emit('switchCity', city.id as Place['cityId'])"
            >
              {{ city.label }}
            </button>
            <button
              type="button"
              :disabled="readonly"
              class="col-span-3 sm:col-span-1 border px-2 font-medium transition-colors btn-h-md"
              :class="
                isCustomDestination
                  ? 'bg-[#4A6B5D] text-white border-[#4A6B5D]'
                  : 'bg-white border-dashed border-[#4A6B5D]/60 text-[#4A6B5D] hover:bg-[#E3ECE6]/50'
              "
              @click="emit('enableCustom')"
            >
              ＋ 其他國家
            </button>
          </div>

          <div
            v-if="isCustomDestination"
            class="text-desc rounded-xl bg-[#E3ECE6]/45 border border-[#4A6B5D]/30 p-3 space-y-1.5"
          >
            <label for="custom-dest-input" class="block font-medium text-[#385347]">
              輸入任何想去的國家或城市（全球搜尋與 Google Maps 連結皆支援）
            </label>
            <input
              id="custom-dest-input"
              v-model="destDraft"
              :disabled="readonly"
              @change="commitDestination"
              @keydown.enter.prevent="commitDestination"
              type="text"
              placeholder="例如：泰國曼谷、越南峴港、法國巴黎、冰島、台南..."
              class="text-body input input-sm w-full"
            />
            <p
              v-if="customDestinationInfo && customDestinationInfo.profile"
              class="text-desc text-[#385347]"
            >
              已解析：{{ customDestinationInfo.profile.label }} ·
              {{ customDestinationInfo.tz.label
              }}<template v-if="customDestinationInfo.airport?.code">
                · {{ customDestinationInfo.airport.name }}（{{ customDestinationInfo.airport.code }}）</template
              ><span v-if="customDestinationInfo.profile.aiLookup" class="text-[#566C7C]">
                ・名單裡沒有，這是 AI 查到的資料，請確認時差與機場是否正確</span>
            </p>
            <p
              v-else-if="customDestinationInfo && destinationLookupStatus === 'loading'"
              class="text-desc text-[#566C7C]"
            >
              名單裡沒有「{{ customDestinationInfo.raw }}」，正在查詢時區、機場與幣別…
            </p>
            <p
              v-else-if="customDestinationInfo"
              class="text-desc text-[#B84A27]"
            >
              查無「{{ customDestinationInfo.raw }}」的時區與機場，時差與登機證將顯示「待確認」，不會沿用釜山設定；可改填國家或主要城市名（例如「紐西蘭」）。
            </p>
          </div>
        </div>

        <!-- 出發日期、天數、交通方式 -->
        <div class="text-desc grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="space-y-1.5">
            <label class="block font-medium text-[#1E3240]">出發日期<span v-if="state.startDateIsDefault" class="ml-1.5 font-normal text-[#8A5A00]" data-testid="start-date-default">（預設日期，可改）</span></label>
            <input
            aria-label="出發日期"
              v-model="state.startDate"
              :disabled="readonly"
              type="date"
              class="input input-sm w-full"
              @change="state.startDateIsDefault = false"
            />
            <p v-if="state.startDateIsDefault" class="text-desc text-[#8A5A00]">你貼的行程沒寫出發日，先用這個預設日期，改成你的出發日就好。</p>
          </div>

          <div class="space-y-1.5">
            <label class="block font-medium text-[#1E3240]">旅遊天數</label>
            <div class="flex items-center gap-2">
              <button
                type="button"
                :disabled="readonly || state.days.length <= 1"
                class="border border-[#C9D6DF] bg-white hover:border-[#1E3240] disabled:opacity-30 btn-h-sm btn-icon-sm"
                @click="emit('removeDay')"
              >
                −
              </button>
              <span class="text-card flex-1 text-center font-mono-num font-semibold text-[#1E3240]">
                {{ state.days.length }} 天
              </span>
              <button
                type="button"
                :disabled="readonly || state.days.length >= 14"
                class="border border-[#C9D6DF] bg-white hover:border-[#1E3240] disabled:opacity-30 btn-h-sm btn-icon-sm"
                @click="emit('addDay')"
              >
                +
              </button>
            </div>
          </div>

          <div class="space-y-1.5">
            <label class="block font-medium text-[#1E3240]">主要移動方式</label>
            <div class="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                :disabled="readonly"
                class="btn-h-md btn-h-rect whitespace-nowrap border font-medium transition-colors"
                :class="
                  state.transportMode === 'transit'
                    ? 'bg-[#1E3240] text-white border-[#1E3240]'
                    : 'bg-[#F4F7F9] text-[#566C7C] border-[#D7E1E8]'
                "
                @click="state.transportMode = 'transit'"
              >
                大眾運輸
              </button>
              <button
                type="button"
                :disabled="readonly"
                class="btn-h-md btn-h-rect border font-medium transition-colors"
                :class="
                  state.transportMode === 'car'
                    ? 'bg-[#1E3240] text-white border-[#1E3240]'
                    : 'bg-[#F4F7F9] text-[#566C7C] border-[#D7E1E8]'
                "
                @click="state.transportMode = 'car'"
              >
                自駕
              </button>
              <button
                type="button"
                :disabled="readonly"
                class="btn-h-md btn-h-rect border font-medium transition-colors"
                :class="
                  state.transportMode === 'taxi'
                    ? 'bg-[#1E3240] text-white border-[#1E3240]'
                    : 'bg-[#F4F7F9] text-[#566C7C] border-[#D7E1E8]'
                "
                @click="state.transportMode = 'taxi'"
              >
                計程車
              </button>
            </div>
          </div>
        </div>
      </div>


    </section>

    <!-- ==================== STEP 2：住宿與租車（選填，支援多間飯店） ==================== -->
</template>
