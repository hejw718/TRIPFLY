<script setup lang="ts">
defineProps<{
  steps: Array<{ step: 1 | 2 | 3 | 4; short: string; title: string }>;
  plannerStep: number;
  hasFlight: boolean;
  hasHotel: boolean;
  hasStops: boolean;
}>();
defineEmits<{ select: [step: 1 | 2 | 3 | 4] }>();
</script>

<!-- 手機短名稱不切字（PLANNER_STEPS 的 short 最多 4 個字）。
     手機壓成單行緊湊步進（省高度、不佔半屏）；桌機維持完整兩行標題。
     ✓ 只標「填了東西」的步驟：02 有班機或住宿、03 有景點 -->
<template>
<button
  v-for="item in steps"
  :key="`step-tab-${item.step}`"
  type="button"
  class="relative flex items-center justify-center gap-1 border-b-2 px-1.5 h-9 sm:h-auto sm:justify-between sm:gap-2 sm:px-3 sm:py-2.5 text-center sm:text-left transition-colors"
  :class="
    plannerStep === item.step
      ? 'border-[#3D2C24] font-black text-[#3D2C24]'
      : 'border-transparent text-[#736862] hover:text-[#3D2C24]'
  "
  :aria-current="plannerStep === item.step ? 'step' : undefined"
  @click="$emit('select', item.step)"
>
  <div class="flex items-center gap-1 min-w-0 sm:block sm:w-auto">
    <p
      class="text-mini font-mono-num shrink-0"
      :class="plannerStep === item.step ? 'font-bold text-[#4A6B5D]' : 'text-[#736862]'"
    >
      <span class="sm:hidden">{{ item.step }}</span>
      <span class="hidden sm:inline">STEP 0{{ item.step }}</span>
    </p>
    <p class="text-mini sm:text-label font-semibold min-w-0 truncate leading-tight sm:whitespace-normal sm:break-words sm:mt-0.5">
      <span class="sm:hidden">{{ item.short }}</span>
      <span class="hidden sm:inline">{{ item.title }}</span>
    </p>
  </div>
  <span
    v-if="
      (item.step === 2 && (hasFlight || hasHotel)) ||
      (item.step === 3 && hasStops)
    "
    class="hidden sm:flex h-5 w-5 shrink-0 rounded-full items-center justify-center"
    :class="
      plannerStep === item.step
        ? 'bg-[#233034] text-[#FAF8F3]'
        : 'bg-[#DCEFE0] text-[#4A6B5D]'
    "
    aria-label="已填"
  >
    <svg aria-hidden="true" viewBox="0 0 12 12" class="h-2.5 w-2.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.2 5 8.5l4.5-5" /></svg>
  </span>
</button>
</template>
