<script setup lang="ts">
export interface SanityAlertItem {
  id: string;
  level: "error" | "warn";
  title: string;
  detail: string;
  stopIdx?: number;
  removeStopIdx?: number;
}

defineProps<{
  alerts: SanityAlertItem[];
}>();

import { ref } from "vue";
const expanded = ref(false);
const emit = defineEmits<{
  (e: "jump-stop", stopIdx: number): void;
  (e: "remove-stop", stopIdx: number): void;
}>();
</script>

<template>
  <div
    v-if="alerts.length > 0"
    class="paper-panel scroll-mt-20 px-4 py-2 text-xs"
    role="alert"
    aria-live="polite"
  >
    <button type="button" class="flex min-h-9 w-full items-center justify-between gap-2 py-1 text-left leading-snug" :aria-expanded="expanded" @click="expanded = !expanded">
      <span class="min-w-0 break-words text-[11px] font-semibold text-[#1E3240]">
        ⚠ {{ alerts[0].title }}<span v-if="alerts.length > 1" class="font-normal text-[#7B91A1]">・共 {{ alerts.length }} 項待確認</span>
      </span>
      <span class="shrink-0 text-[11px] text-[#7B91A1]">{{ expanded ? "收合" : "查看" }}</span>
    </button>
    <ul v-if="expanded" class="mt-1 divide-y divide-[#F0F4F7] border-t border-[#EDF2F6] pt-1">
      <li
        v-for="alert in alerts"
        :key="alert.id"
        class="py-2 first:pt-0.5 last:pb-0 flex items-start justify-between gap-3"
      >
        <div class="flex items-start gap-2.5 min-w-0">
          <span
            class="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0"
            :class="alert.level === 'error' ? 'bg-[#B84A27]' : 'bg-[#B45309]'"
            aria-hidden="true"
          />
          <div class="min-w-0 space-y-0.5">
            <p
              v-if="alerts.length > 1"
              class="font-medium"
              :class="alert.level === 'error' ? 'text-[#9A3E20]' : 'text-[#1E3240]'"
            >
              {{ alert.title }}
            </p>
            <p class="text-[11px] text-[#5D7485] leading-relaxed">
              {{ alert.detail }}
            </p>
          </div>
        </div>
        <div class="shrink-0 flex items-center gap-2 pt-0.5">
          <button
            v-if="typeof alert.removeStopIdx === 'number'"
            type="button"
            class="text-[11px] font-medium text-[#B84A27] hover:text-[#9A3E20] underline underline-offset-4"
            @click="emit('remove-stop', alert.removeStopIdx)"
          >
            移除此站
          </button>
          <button
            v-else-if="typeof alert.stopIdx === 'number'"
            type="button"
            class="text-[11px] text-[#5D7485] hover:text-[#1E3240] underline underline-offset-4"
            @click="emit('jump-stop', alert.stopIdx)"
          >
            查看
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>
