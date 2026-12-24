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

<!-- 手機一排四格（只放步驟號＋短名，不佔掉半個螢幕）；桌機維持完整標題。
     ✓ 只標「填了東西」的步驟：02 有班機或住宿、03 有景點（01 一定有目的地，不標） -->
<template>
<button
  v-for="item in steps"
  :key="`step-tab-${item.step}`"
  type="button"
  class="relative flex flex-col items-center justify-start rounded-xl border px-1 py-1.5 text-center transition-all sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-3 sm:py-2.5 sm:text-left"
  :class="
    plannerStep === item.step
      ? 'bg-[#1E3240] text-white border-[#1E3240] shadow-xs'
      : 'bg-[#F4F7F9]/70 text-[#566C7C] border-[#D7E1E8] hover:border-[#7B91A1] hover:bg-white'
  "
  :aria-current="plannerStep === item.step ? 'step' : undefined"
  @click="$emit('select', item.step)"
>
  <div class="w-full min-w-0 sm:w-auto">
    <p
      class="text-mini font-mono-num"
      :class="plannerStep === item.step ? 'text-[#A8C4D4]' : 'text-[#8FA4B3]'"
    >
      <span class="hidden sm:inline">STEP </span>0{{ item.step }}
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
    class="absolute right-1 top-1 h-3.5 w-3.5 sm:static sm:h-5 sm:w-5 shrink-0 rounded-full flex items-center justify-center"
    :class="
      plannerStep === item.step
        ? 'bg-[#4A6B5D] text-white'
        : 'bg-[#E3ECE6] text-[#4A6B5D]'
    "
    aria-label="已填"
  >
    <svg aria-hidden="true" viewBox="0 0 12 12" class="h-2 w-2 sm:h-2.5 sm:w-2.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.2 5 8.5l4.5-5" /></svg>
  </span>
</button></template>
