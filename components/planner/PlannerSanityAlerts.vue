<script setup lang="ts">
export interface SanityAlertItem {
  id: string;
  level: "error" | "warn";
  title: string;
  detail: string;
  stopIdx?: number;
  removeStopIdx?: number;
  items?: Array<{ label: string; text: string; stopIdx?: number }>;
  tip?: string;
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
    class="text-desc paper-panel scroll-mt-20 px-4 py-2"
    role="alert"
    aria-live="polite"
  >
    <button type="button" class="flex min-h-9 w-full items-center justify-between gap-2 py-1 text-left leading-snug" :aria-expanded="expanded" @click="expanded = !expanded">
      <span class="text-desc min-w-0 break-words font-semibold text-[#1E3240]">
        ⚠ {{ alerts[0].title }}<span v-if="alerts.length > 1" class="font-normal text-[#566C7C]">・共 {{ alerts.length }} 項待確認</span>
      </span>
      <span class="text-desc shrink-0 text-[#566C7C]">{{ expanded ? "收合" : "查看" }}</span>
    </button>
    <ul v-if="expanded" class="mt-1 divide-y divide-[#F0F4F7] border-t border-[#EDF2F6] pt-1">
      <li
        v-for="alert in alerts"
        :key="alert.id"
        class="py-2 first:pt-0.5 last:pb-0 flex items-start justify-between gap-3"
      >
        <div class="flex min-w-0 flex-1 items-start gap-2.5">
          <span
            class="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0"
            :class="alert.level === 'error' ? 'bg-[#B84A27]' : 'bg-[#B45309]'"
            aria-hidden="true"
          />
          <div class="min-w-0 flex-1 space-y-1">
            <p
              v-if="alerts.length > 1"
              class="font-medium"
              :class="alert.level === 'error' ? 'text-[#9A3E20]' : 'text-[#1E3240]'"
            >
              {{ alert.title }}
            </p>
            <!-- 有分項就一行一項（名稱在左、狀況在右／下），建議放最後；沒有分項才顯示整段說明 -->
            <template v-if="alert.items?.length">
              <ul class="space-y-1">
                <li v-for="(item, i) in alert.items" :key="i" class="flex items-start justify-between gap-3">
                  <span class="min-w-0">
                    <span class="block text-[#1E3240]">{{ item.label }}</span>
                    <span class="block text-[#566C7C]">{{ item.text }}</span>
                  </span>
                  <button
                    v-if="typeof item.stopIdx === 'number'"
                    type="button"
                    class="shrink-0 text-[#566C7C] underline underline-offset-4 hover:text-[#1E3240]"
                    @click="emit('jump-stop', item.stopIdx)"
                  >
                    看這站
                  </button>
                </li>
              </ul>
              <p v-if="alert.tip" class="text-[#385347]">→ {{ alert.tip }}</p>
            </template>
            <p v-else class="text-desc text-[#566C7C]">
              {{ alert.detail }}
            </p>
          </div>
        </div>
        <div class="shrink-0 flex items-center gap-2 pt-0.5">
          <button
            v-if="typeof alert.removeStopIdx === 'number'"
            type="button"
            class="text-desc font-medium text-[#B84A27] hover:text-[#9A3E20] underline underline-offset-4"
            @click="emit('remove-stop', alert.removeStopIdx)"
          >
            移除此站
          </button>
          <button
            v-else-if="typeof alert.stopIdx === 'number' && !alert.items?.length"
            type="button"
            class="text-desc text-[#566C7C] hover:text-[#1E3240] underline underline-offset-4"
            @click="emit('jump-stop', alert.stopIdx)"
          >
            查看
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>
