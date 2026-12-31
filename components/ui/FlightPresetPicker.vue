<script setup lang="ts">
// 航班大概時間（建立問答／規劃器共用一份）：去程、回程各一個下拉，省空間。
// arrival = 去程抵達當地時間，departure = 回程當地起飛時間；訂好票再到班機細節改實際時間。
// unset：規劃器用，沒選時顯示「還沒決定」，不假裝是 14:00，也不會選了一邊就把另一邊填成 14:00
const props = defineProps<{ arrival?: string; departure?: string; unset?: boolean }>()
const emit = defineEmits<{ (e: 'pick', arrival: string, departure: string): void }>()

const ARRIVAL_OPTIONS = [
  { value: '06:00', label: '清晨 06:00' },
  { value: '09:00', label: '早上 09:00' },
  { value: '12:00', label: '中午 12:00' },
  { value: '14:00', label: '下午 14:00' },
  { value: '17:00', label: '傍晚 17:00' },
  { value: '19:00', label: '晚上 19:00' },
] as const
const DEPARTURE_OPTIONS = [
  { value: '09:00', label: '早上 09:00' },
  { value: '12:00', label: '中午 12:00' },
  { value: '14:00', label: '下午 14:00' },
  { value: '17:00', label: '傍晚 17:00' },
  { value: '19:00', label: '晚上 19:00' },
  { value: '21:00', label: '夜晚 21:00' },
] as const

// 已填的實際時間不在選項裡時多一項顯示它，不會被下拉默默改掉
const optionsWithCurrent = (
  options: readonly { value: string; label: string }[],
  current?: string,
) =>
  current && !options.some((o) => o.value === current)
    ? [{ value: current, label: `目前 ${current}` }, ...options]
    : [...options]

const arrivalOptions = computed(() => optionsWithCurrent(ARRIVAL_OPTIONS, props.arrival))
const departureOptions = computed(() => optionsWithCurrent(DEPARTURE_OPTIONS, props.departure))

const fallback = computed(() => (props.unset ? '' : '14:00'))
function pickArrival(event: Event) {
  emit('pick', (event.target as HTMLSelectElement).value, props.departure || fallback.value)
}
function pickDeparture(event: Event) {
  emit('pick', props.arrival || fallback.value, (event.target as HTMLSelectElement).value)
}
</script>

<template>
  <div class="grid grid-cols-2 gap-2">
    <label class="block">
      <span class="text-label mb-1 block text-[#736862]">去程大概抵達</span>
      <select
        aria-label="去程大概抵達時間"
        class="text-body input input-sm w-full"
        :value="arrival || fallback"
        :class="{ 'text-[#736862]': !arrival }"
        @change="pickArrival"
      >
        <option v-if="unset && !arrival" value="" disabled>還沒決定</option>
        <option v-for="option in arrivalOptions" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
    </label>
    <label class="block">
      <span class="text-label mb-1 block text-[#736862]">回程大概起飛</span>
      <select
        aria-label="回程大概起飛時間"
        class="text-body input input-sm w-full"
        :value="departure || fallback"
        :class="{ 'text-[#736862]': !departure }"
        @change="pickDeparture"
      >
        <option v-if="unset && !departure" value="" disabled>還沒決定</option>
        <option v-for="option in departureOptions" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
    </label>
  </div>
</template>
