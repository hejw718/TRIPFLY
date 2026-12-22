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
  meetupText?: string;
  transportMode?: string;
}>();
defineEmits<{
  "open-ticket-sheet": [];
  "update:startTime": [value: string];
  "duplicate-day": [];
  "add-day": [];
  "open-meetup": [];
  "update:transportMode": [value: string];
}>();
</script>

<template>
<div class="paper-panel w-full min-w-0 max-w-full px-3.5 sm:px-4 py-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 scroll-mt-32">
  <div class="flex w-full min-w-0 max-w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-1">
    <span class="text-card whitespace-nowrap font-bold text-[#1E3240]">D{{ dayNumber }}</span>
    <span v-if="dateLabel" class="text-desc whitespace-nowrap text-[#7B91A1]">{{ dateLabel }}</span>
    <span class="text-desc whitespace-nowrap text-[#7B91A1]">{{ stopCount }} 站</span>
    <span class="min-w-0 flex-1"></span>
    <button
      v-if="hasStops"
      type="button"
      class="text-desc h-[38px] shrink-0 whitespace-nowrap rounded-full px-3 border border-[#4A6B5D]/40 bg-[#E3ECE6] text-[#385347] font-medium hover:bg-[#D5E4DA] transition-colors"
      @click="$emit('open-ticket-sheet')"
    >
      票券試算<template v-if="ticketTrialCount > 0">（{{ ticketTrialCount }}）</template>
    </button>
  </div>

  <div class="flex w-full min-w-0 max-w-full flex-wrap items-center gap-2 sm:w-auto">
    <label
      v-if="hasDay"
      class="text-mini h-[38px] shrink-0 flex items-center gap-2 rounded-full bg-[#F4F7F9] border border-[#D7E1E8] px-3 font-mono-num text-[#5D7485]"
      title="設定本日第一站開始時間（精準到分鐘；D1 預設同步去程班機落地時間）"
    >
      <span class="whitespace-nowrap shrink-0"><span class="hidden sm:inline">D{{ dayNumber }} </span>開跑</span>
      <Time24Input
        :model-value="startTime"
        :disabled="readonly"
        aria-label="開跑時間（24 小時制）"
        class="text-body w-[52px] rounded-full bg-transparent text-center font-semibold text-[#1E3240] outline-none"
        @update:model-value="$emit('update:startTime', $event)"
      />
    </label>
    <button
      v-if="hasDay && (!readonly || meetupText)"
      type="button"
      data-testid="meetup-button"
      :disabled="readonly"
      :title="meetupText ? `D${dayNumber} ${meetupText}` : '設定這天幾點、在哪裡集合（會顯示在出門手冊最上面）'"
      class="text-desc h-[38px] min-w-[8rem] max-w-full flex-1 truncate whitespace-nowrap rounded-full px-3 transition-colors disabled:cursor-default sm:min-w-0 sm:flex-none sm:shrink"
      :class="meetupText
        ? 'border border-[#4A6B5D]/40 bg-[#E3ECE6] text-[#385347] font-medium enabled:hover:bg-[#D5E4DA]'
        : 'border border-dashed border-[#C9D6DF] text-[#5D7485] hover:border-[#4A6B5D] hover:text-[#4A6B5D]'"
      @click="$emit('open-meetup')"
    >
      📍 {{ meetupText || "＋ 集合時間地點" }}
    </button>
    <!-- 手機：交通方式一組分段按鈕佔滿一排的左邊，複製今天在右；新增一天交給底部天數列的「＋ 一天」 -->
    <div v-if="hasDay" class="flex h-[38px] min-w-[13.5rem] flex-1 items-center gap-0.5 rounded-full border border-[#D7E1E8] bg-[#F4F7F9] p-0.5 sm:min-w-0 sm:flex-none" role="group" aria-label="這天的主要移動方式">
      <button v-for="m in [{id:'transit',label:'大眾運輸'},{id:'car',label:'自駕'},{id:'taxi',label:'計程車'}]" :key="m.id" type="button" :disabled="readonly"
        class="text-desc h-full min-w-0 flex-1 whitespace-nowrap rounded-full px-2.5 transition-colors sm:flex-none"
        :class="transportMode === m.id ? 'bg-[#1E3240] text-white' : 'text-[#5D7485] enabled:hover:text-[#1E3240]'"
        :aria-pressed="transportMode === m.id"
        @click="$emit('update:transportMode', m.id)">{{ m.label }}</button>
    </div>
    <button
      v-if="!readonly && stopCount > 0"
      type="button"
      class="text-desc h-[38px] shrink-0 whitespace-nowrap rounded-full px-3 border border-[#D7E1E8] bg-[#F4F7F9] text-[#5D7485] hover:border-[#4A6B5D] hover:text-[#4A6B5D] transition-colors"
      @click="$emit('duplicate-day')"
    >
      複製今天
    </button>
    <button
      v-if="!readonly"
      type="button"
      class="text-desc hidden h-[38px] shrink-0 whitespace-nowrap rounded-full px-3 border border-dashed border-[#C9D6DF] text-[#5D7485] hover:border-[#1E3240] hover:text-[#1E3240] transition-colors sm:inline-block"
      @click="$emit('add-day')"
    >
      + 新增一天
    </button>
  </div>
</div>
</template>
