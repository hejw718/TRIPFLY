<script setup lang="ts">
import AppIcon from "~/components/ui/AppIcon.vue";
export interface SanityAlertItem {
  id: string;
  level: "error" | "warn";
  title: string;
  detail: string;
  stopIdx?: number;
  removeStopIdx?: number;
  items?: Array<{ label: string; text: string; stopIdx?: number }>;
  tip?: string;
  action?: { key: "rain-swap"; label: string };
  source?: string;
}

const props = defineProps<{
  alerts: SanityAlertItem[];
  /** 嵌在當日摘要卡內時，不另外套獨立白卡外框 */
  embedded?: boolean;
}>();

import { computed, ref } from "vue";
// 標題後面直接接建議（「2 站營業時間對不上，調順序或縮短停留」），不另佔一行
const headline = (a: SanityAlertItem) => (a.tip ? `${a.title}，${a.tip}` : a.title);
const expanded = ref(false);
const collapsedActions = computed(() => props.alerts.filter((a) => a.action));
const emit = defineEmits<{
  (e: "jump-stop", stopIdx: number): void;
  (e: "remove-stop", stopIdx: number): void;
  (e: "action", key: "rain-swap"): void;
}>();
</script>

<template>
  <div
    v-if="alerts.length > 0"
    class="text-desc scroll-mt-20"
    :class="embedded ? 'mt-2 border-t border-dashed border-[#D9CFC0] pt-1.5' : 'paper-panel px-4 py-2'"
    role="alert"
    aria-live="polite"
  >
    <div class="flex items-center gap-2">
      <button type="button" class="flex min-h-9 min-w-0 flex-1 items-center justify-between gap-2 py-1 text-left leading-snug" :aria-expanded="expanded" @click="expanded = !expanded">
        <span class="text-desc min-w-0 break-words font-semibold text-[#3D2C24]">
          <AppIcon name="warning" :size="14" class="text-[#B84A27]" /> {{ alerts.length > 1 ? `這天有 ${alerts.length} 件事要注意` : headline(alerts[0]) }}
        </span>
        <span class="text-desc shrink-0 text-[#736862]">{{ expanded ? "收合" : "查看" }}</span>
      </button>
      <!-- 收合時一鍵處理（下雨換室內）也露出來，不用先展開 -->
      <template v-if="!expanded">
        <button
          v-for="alert in collapsedActions"
          :key="alert.id"
          type="button"
          class="text-desc shrink-0 rounded-full border border-[#4A6B5D]/50 bg-white px-3 py-1 font-medium text-[#385347] hover:bg-[#DCEFE0]"
          :data-testid="`alert-action-${alert.action!.key}`"
          @click="emit('action', alert.action!.key)"
        >
          {{ alert.action!.label }}
        </button>
      </template>
    </div>
    <ul v-if="expanded" class="mt-1 divide-y divide-[#F4F0E8] border-t border-[#F2EDE4] pt-1">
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
              :class="alert.level === 'error' ? 'text-[#9A3E20]' : 'text-[#3D2C24]'"
            >
              {{ headline(alert) }}
            </p>
            <!-- 分項：寫成一句「站名：問題」，問題上色讓眼睛先看到；整行點了跳到那站 -->
            <ul v-if="alert.items?.length" class="space-y-0.5">
              <li v-for="(item, i) in alert.items" :key="i">
                <button
                  v-if="typeof item.stopIdx === 'number'"
                  type="button"
                  class="flex w-full items-start gap-2 rounded-lg py-0.5 text-left hover:bg-[#FAF8F3]"
                  @click="emit('jump-stop', item.stopIdx)"
                >
                  <span class="min-w-0 flex-1"><span class="text-[#736862]">{{ item.label }}：</span><span class="inline-block font-medium" :class="alert.level === 'error' ? 'text-[#9A3E20]' : 'text-[#8A4A0C]'">{{ item.text }}</span></span>
                  <span class="shrink-0 text-[#736862]" aria-hidden="true">›</span>
                </button>
                <p v-else class="py-0.5"><span class="text-[#736862]">{{ item.label }}：</span><span class="inline-block font-medium" :class="alert.level === 'error' ? 'text-[#9A3E20]' : 'text-[#8A4A0C]'">{{ item.text }}</span></p>
              </li>
            </ul>
            <p v-if="!alert.items?.length && alert.detail" class="text-desc text-[#736862]">
              {{ alert.detail }}
            </p>
            <p v-if="alert.source" class="text-mini text-[#736862]">{{ alert.source }}</p>
          </div>
        </div>
        <div class="shrink-0 flex items-center gap-2 pt-0.5">
          <button
            v-if="alert.action"
            type="button"
            class="text-desc rounded-full border border-[#4A6B5D]/50 bg-white px-3 py-1 font-medium text-[#385347] hover:bg-[#DCEFE0]"
            :data-testid="`alert-action-${alert.action.key}`"
            @click="emit('action', alert.action.key)"
          >
            {{ alert.action.label }}
          </button>
          <button
            v-else-if="typeof alert.removeStopIdx === 'number'"
            type="button"
            class="text-desc font-medium text-[#B84A27] hover:text-[#9A3E20] underline underline-offset-4"
            @click="emit('remove-stop', alert.removeStopIdx)"
          >
            移除此站
          </button>
          <button
            v-else-if="typeof alert.stopIdx === 'number' && !alert.items?.length"
            type="button"
            class="text-desc text-[#736862] hover:text-[#3D2C24] underline underline-offset-4"
            @click="emit('jump-stop', alert.stopIdx)"
          >
            看這站
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>
