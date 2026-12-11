<script setup lang="ts">
export interface SanityAlertItem {
  id: string;
  level: "error" | "warn";
  title: string;
  detail: string;
  stopIdx?: number;
}

defineProps<{
  alerts: SanityAlertItem[];
}>();

const emit = defineEmits<{
  (e: "jump-stop", stopIdx: number): void;
}>();
</script>

<template>
  <div
    v-if="alerts.length > 0"
    class="paper-panel px-4 py-3 text-xs space-y-2"
    role="alert"
    aria-live="polite"
  >
    <div class="flex items-center justify-between gap-2 pb-1.5 border-b border-[#EDF2F6]">
      <span class="text-[11px] font-semibold text-[#1E3240]">
        行程檢查 · {{ alerts.length }} 項待確認
      </span>
    </div>
    <ul class="divide-y divide-[#F0F4F7]">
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
        <button
          v-if="typeof alert.stopIdx === 'number'"
          type="button"
          class="shrink-0 text-[11px] text-[#5D7485] hover:text-[#1E3240] underline underline-offset-4 pt-0.5"
          @click="emit('jump-stop', alert.stopIdx)"
        >
          查看
        </button>
      </li>
    </ul>
  </div>
</template>
