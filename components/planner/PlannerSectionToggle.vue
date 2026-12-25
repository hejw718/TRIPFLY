<script setup lang="ts">
// Step 2 各區共用的收合標題列：標題 ＋ 現況摘要 ＋ 箭頭。
// 抽成元件是為了讓四個區塊不可能長得不一樣。
// action slot 放在按鈕外（例如「清除航班」），避免 button 裡包 button。
import ChevronIcon from "~/components/ui/ChevronIcon.vue";

defineProps<{
  label: string;
  summary: string;
  open: boolean;
  /** 接在標題後的小字，例如「（選填）」 */
  hint?: string;
}>();

const emit = defineEmits<{ (e: "toggle"): void }>();
</script>

<template>
  <div class="flex items-center justify-between gap-2">
    <button
      type="button"
      class="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
      :aria-expanded="open"
      @click="emit('toggle')"
    >
      <span class="text-card min-w-0 font-bold text-[#1E3240]">
        {{ label }}<span v-if="hint" class="text-desc ml-1 font-normal text-[#566C7C]">{{ hint }}</span>
      </span>
      <span class="flex shrink-0 items-center gap-1.5">
        <span class="text-desc text-[#566C7C]">{{ summary }}</span>
        <ChevronIcon :open="open" />
      </span>
    </button>
    <slot name="action" />
  </div>
</template>
