<script setup lang="ts">
// 航班時段快速選擇（首頁／彈窗／規劃器共用一份）
import { FLIGHT_TIME_PRESETS } from '~/utils/flightPresets'
defineProps<{ arrival?: string; departure?: string }>()
const emit = defineEmits<{ (e: 'pick', arrival: string, departure: string): void }>()
</script>

<template>
  <!-- 兩欄：窄的卡片裡一行一顆會拉很長 -->
  <div class="grid grid-cols-2 gap-1.5">
    <button
      v-for="preset in FLIGHT_TIME_PRESETS"
      :key="preset.id"
      type="button"
      class="rounded-xl border px-2.5 py-1.5 text-left"
      :class="arrival === preset.arrival && departure === preset.departure ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#385347]' : 'border-[#D7E1E8] bg-white text-[#566C7C] hover:border-[#4A6B5D]/50'"
      @click="emit('pick', preset.arrival, preset.departure)"
    >
      <span class="text-desc block font-medium">{{ preset.label }}</span>
      <span class="text-label block font-mono-num">{{ preset.arrival }}／{{ preset.departure }}</span>
    </button>
  </div>
</template>
