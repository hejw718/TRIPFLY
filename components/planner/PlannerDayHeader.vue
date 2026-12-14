<script setup lang="ts">
import Time24Input from "~/components/ui/Time24Input.vue";

defineProps<{
  dayNumber: number;
  dateLabel?: string;
  stopCount: number;
  hasStops: boolean;
  ticketTrialCount: number;
  hasDay: boolean;
  startTime: string;
  readonly: boolean;
}>();
defineEmits<{
  "open-ticket-sheet": [];
  "update:startTime": [value: string];
  "duplicate-day": [];
  "add-day": [];
}>();
</script>

<template>
<div class="paper-panel w-full min-w-0 max-w-full px-3.5 sm:px-4 py-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 scroll-mt-32">
  <div class="flex w-full min-w-0 max-w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-1">
    <span class="whitespace-nowrap text-sm font-bold text-[#1E3240]">D{{ dayNumber }}</span>
    <span v-if="dateLabel" class="whitespace-nowrap text-xs text-[#7B91A1]">{{ dateLabel }}</span>
    <span class="whitespace-nowrap text-xs text-[#7B91A1]">{{ stopCount }} 站</span>
    <span class="min-w-0 flex-1"></span>
    <button
      v-if="hasStops"
      type="button"
      class="h-[38px] shrink-0 whitespace-nowrap rounded-full px-3 border border-[#4A6B5D]/40 bg-[#E3ECE6] text-[13px] text-[#385347] font-medium hover:bg-[#D5E4DA] transition-colors"
      @click="$emit('open-ticket-sheet')"
    >
      票券試算<template v-if="ticketTrialCount > 0">（{{ ticketTrialCount }}）</template>
    </button>
  </div>

  <div class="flex w-full min-w-0 max-w-full flex-wrap items-center gap-2 sm:w-auto">
    <label
      v-if="hasDay"
      class="h-[38px] shrink-0 flex items-center gap-2 rounded-full bg-[#F4F7F9] border border-[#D7E1E8] px-3 font-mono-num text-[11px] text-[#5D7485]"
      title="設定本日第一站開始時間（精準到分鐘；D1 預設同步去程班機落地時間）"
    >
      <span class="whitespace-nowrap shrink-0">D{{ dayNumber }} 開跑</span>
      <Time24Input
        :model-value="startTime"
        :disabled="readonly"
        aria-label="開跑時間（24 小時制）"
        class="w-[52px] rounded-full bg-transparent text-center text-[13px] font-semibold text-[#1E3240] outline-none"
        @update:model-value="$emit('update:startTime', $event)"
      />
    </label>
    <button
      v-if="!readonly && stopCount > 0"
      type="button"
      class="h-[38px] shrink-0 whitespace-nowrap rounded-full px-3 border border-[#D7E1E8] bg-[#F4F7F9] text-[13px] text-[#5D7485] hover:border-[#4A6B5D] hover:text-[#4A6B5D] transition-colors"
      @click="$emit('duplicate-day')"
    >
      複製今天
    </button>
    <button
      v-if="!readonly"
      type="button"
      class="h-[38px] shrink-0 whitespace-nowrap rounded-full px-3 border border-dashed border-[#C9D6DF] text-[13px] text-[#5D7485] hover:border-[#1E3240] hover:text-[#1E3240] transition-colors"
      @click="$emit('add-day')"
    >
      + 新增一天
    </button>
  </div>
</div>
</template>
