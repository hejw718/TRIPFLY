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

<template>
<button
  v-for="item in steps"
  :key="`step-tab-${item.step}`"
  type="button"
  class="rounded-xl border px-3 py-2.5 text-left transition-all flex items-center justify-between gap-2"
  :class="
    plannerStep === item.step
      ? 'bg-[#1E3240] text-white border-[#1E3240] shadow-xs'
      : 'bg-[#F4F7F9]/70 text-[#5D7485] border-[#D7E1E8] hover:border-[#7B91A1] hover:bg-white'
  "
  @click="$emit('select', item.step)"
>
  <div class="min-w-0">
    <p
      class="text-mini font-mono-num"
      :class="plannerStep === item.step ? 'text-[#A8C4D4]' : 'text-[#8FA4B3]'"
    >
      STEP 0{{ item.step }}
    </p>
    <p class="text-label font-semibold min-w-0 break-words mt-0.5">
      {{ item.title }}
    </p>
  </div>
  <span
    v-if="
      (item.step === 1 && hasFlight) ||
      (item.step === 2 && hasHotel) ||
      (item.step === 3 && hasStops)
    "
    class="shrink-0 h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold"
    :class="
      plannerStep === item.step
        ? 'bg-[#4A6B5D] text-white'
        : 'bg-[#E3ECE6] text-[#4A6B5D]'
    "
  >
    ✓
  </span>
</button></template>
