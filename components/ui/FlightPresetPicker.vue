<script setup lang="ts">
// 航班時段快速選擇（建立問答／規劃器共用一份）。
// 每個時間前面放早上／白天／晚上的小圖，一眼分得出早去晚回這種組合。
import { FLIGHT_TIME_PRESETS } from '~/utils/flightPresets'
defineProps<{ arrival?: string; departure?: string }>()
const emit = defineEmits<{ (e: 'pick', arrival: string, departure: string): void }>()

/** 11 點前早上、17 點前白天、之後晚上 */
const periodOf = (time: string): 'morning' | 'day' | 'night' => {
  const h = Number(time.slice(0, 2))
  return h < 11 ? 'morning' : h < 17 ? 'day' : 'night'
}
const PERIOD_LABEL = { morning: '早上', day: '白天', night: '晚上' } as const
</script>

<template>
  <!-- 兩欄：窄的卡片裡一行一顆會拉很長 -->
  <div class="grid grid-cols-2 gap-1.5">
    <button
      v-for="preset in FLIGHT_TIME_PRESETS"
      :key="preset.id"
      type="button"
      class="rounded-xl border px-2.5 py-1.5 text-left"
      :class="arrival === preset.arrival && departure === preset.departure ? 'border-[#4A6B5D] bg-[#DCEFE0] text-[#385347]' : 'border-[#DDD3C4] bg-white text-[#736862] hover:border-[#4A6B5D]/50'"
      @click="emit('pick', preset.arrival, preset.departure)"
    >
      <span class="text-desc block font-medium">{{ preset.label }}</span>
      <span class="text-label flex items-center gap-1 font-mono-num">
        <template v-for="(time, i) in [preset.arrival, preset.departure]" :key="i">
          <span v-if="i" aria-hidden="true">／</span>
          <svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" role="img" :aria-label="PERIOD_LABEL[periodOf(time)]">
            <template v-if="periodOf(time) === 'morning'">
              <path d="M3 11.5a5 5 0 0 1 10 0M1.5 11.5h13M8 3.5v1.5M3.6 6.1l1 1M12.4 6.1l-1 1" />
            </template>
            <template v-else-if="periodOf(time) === 'day'">
              <circle cx="8" cy="8" r="3" />
              <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" />
            </template>
            <template v-else>
              <path d="M12.5 10A5.5 5.5 0 0 1 6 3.5a5.5 5.5 0 1 0 6.5 6.5Z" />
            </template>
          </svg>
          <span>{{ time }}</span>
        </template>
      </span>
    </button>
  </div>
</template>
