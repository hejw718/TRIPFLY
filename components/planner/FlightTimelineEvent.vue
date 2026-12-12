<script setup lang="ts">
import type { FlightTimelineEvent } from '~/utils/flightTimeline'

// 時間序裡的航班事件：飛機圖示＋虛線框，跟景點站區隔，不編號、不算站數。
defineProps<{ event: FlightTimelineEvent }>()
</script>

<template>
  <div
    class="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-3 rounded-2xl border border-dashed border-[#4A6B5D]/50 bg-[#E3ECE6]/45 px-4 py-3"
    :aria-label="`${event.title} ${event.airline || ''} ${event.flightNo || ''} ${event.detail}`"
  >
    <span
      class="flex h-8 w-8 items-center justify-center rounded-full border border-[#4A6B5D]/40 bg-white text-[#385347]"
      aria-hidden="true"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
      </svg>
    </span>

    <div class="grid min-w-0 content-start gap-y-1">
      <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3">
        <p class="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm font-bold leading-6 text-[#1E3240]">
          <span class="whitespace-nowrap">{{ event.title }}</span>
          <span
            v-if="event.airline || event.flightNo"
            class="min-w-0 break-words font-medium text-[#385347]"
          >
            {{ [event.airline, event.flightNo].filter(Boolean).join(' ') }}
          </span>
        </p>
        <p
          v-if="event.departTime || event.arriveTime"
          class="font-mono-num whitespace-nowrap text-right text-sm font-bold leading-6 text-[#1E3240]"
        >
          <template v-if="event.departTime && event.arriveTime">{{ event.departTime }}–{{ event.arriveTime }}</template>
          <template v-else>{{ event.departTime || event.arriveTime }}</template>
        </p>
      </div>

      <p v-if="event.detail" class="min-w-0 break-words text-xs leading-relaxed text-[#3C5464] sm:text-[13px]">
        {{ event.detail }}
      </p>
      <p v-if="event.deadlineText" class="min-w-0 break-words text-xs leading-relaxed text-[#5D7485]">
        {{ event.deadlineText }}
      </p>
    </div>
  </div>
</template>
