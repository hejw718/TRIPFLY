<script setup lang="ts">
import type { FlightTimelineEvent } from '~/utils/flightTimeline'

// 時間序裡的航班事件：精簡單行輕條，跟景點站區隔、不佔掉過多第一屏高度。
defineProps<{ event: FlightTimelineEvent }>()
</script>

<template>
  <div
    class="flex items-start gap-2.5 rounded-xl border border-dashed border-[#4A6B5D]/45 bg-[#DCEFE0]/45 px-3 py-2"
    :aria-label="`${event.title} ${event.airline || ''} ${event.flightNo || ''} ${event.detail}`"
  >
    <span
      class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[#385347]"
      aria-hidden="true"
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
      </svg>
    </span>

    <div class="min-w-0 flex-1 space-y-0.5">
      <div class="flex flex-wrap items-baseline justify-between gap-x-2">
        <p class="text-desc font-bold text-[#3D2C24]">
          <span>{{ event.title }}</span>
          <span v-if="event.airline || event.flightNo" class="ml-1.5 font-medium text-[#385347]">
            {{ [event.airline, event.flightNo].filter(Boolean).join(' ') }}
          </span>
          <span v-if="event.detail" class="ml-1.5 font-normal text-[#54473F]">・{{ event.detail }}</span>
        </p>
        <p v-if="event.departTime && event.arriveTime" class="text-mini font-mono-num font-bold text-[#3D2C24]">
          {{ event.departTime }}–{{ event.arriveTime }}
        </p>
      </div>
      <p v-if="event.deadlineText" class="text-mini text-[#736862]">
        {{ event.deadlineText }}
      </p>
    </div>
  </div>
</template>
