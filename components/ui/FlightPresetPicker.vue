<script setup lang="ts">
// 航班時段快速選擇（首頁／彈窗／規劃器共用一份）
import { FLIGHT_TIME_PRESETS } from '~/utils/flightPresets'
defineProps<{ arrival?: string; departure?: string }>()
const emit = defineEmits<{ (e: 'pick', arrival: string, departure: string): void }>()
</script>

<template>
  <div class="flex flex-wrap gap-1.5">
    <button
      v-for="preset in FLIGHT_TIME_PRESETS"
      :key="preset.id"
      type="button"
      class="rounded-full border px-2.5 py-1 text-[11px] font-medium"
      :class="arrival === preset.arrival && departure === preset.departure ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#385347]' : 'border-[#D7E1E8] bg-white text-[#5D7485] hover:border-[#4A6B5D]/50'"
      @click="emit('pick', preset.arrival, preset.departure)"
    >
      {{ preset.label }} {{ preset.arrival }}／{{ preset.departure }}
    </button>
  </div>
</template>
