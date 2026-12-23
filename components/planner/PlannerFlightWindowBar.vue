<script setup lang="ts">
// 班機時間窗與趕機風險檢查條（第 1 天與最後一天，有風險才顯示）。從 pages/planner/[id].vue 拆出。
import type { evaluateDayFlightWindow } from "~/utils/routeMath";

defineProps<{
  check: ReturnType<typeof evaluateDayFlightWindow>;
}>();
</script>

<template>
<div
  v-if="check.active && check.status !== 'ok'"
  class="text-desc border px-4 py-3 space-y-1"
  :class="
    check.status === 'warn'
      ? 'bg-[#FDF6F3] border-[#B84A27]/40 border-l-[3px] border-l-[#B84A27]'
      : 'bg-[#FCF6EC] border-[#B45309]/40 border-l-[3px] border-l-[#B45309]'
  "
>
  <div class="flex flex-wrap items-baseline justify-between gap-2">
    <span
      class="font-mono-num font-semibold"
      :class="check.status === 'warn' ? 'text-[#B84A27]' : 'text-[#B45309]'"
    >
      {{ check.roleLabel }}
    </span>
    <span class="text-desc font-mono-num text-[#566C7C]">
      {{ check.timelineText }}
    </span>
  </div>
  <p v-if="check.message" class="text-[#3C5464]">{{ check.message }}</p>
</div>
</template>
