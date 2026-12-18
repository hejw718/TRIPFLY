<script setup lang="ts">
import BottomSheet from "~/components/ui/BottomSheet.vue";

defineProps<{
  open: boolean;
  overfull: boolean;
  dayEndLabel: string;
  slimCandidates: Array<{ idx: number; name: string; endAfterLabel: string }>;
  emptiestOtherDay: { dayNumber: number } | null;
  swapBatchCount: number;
  rainSwapCount: number;
  hasRouteImprovement: boolean;
}>();
defineEmits<{
  close: [];
  "slim-move": [idx: number];
  "slim-remove": [idx: number];
  "swap-batch": [];
  "rain-swap": [];
  reorder: [];
}>();
</script>

<template>
<!-- 調整今日選單 -->
<BottomSheet  :open="open" label="調整今日" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="$emit('close')">
    <div class="flex items-center justify-between">
      <p class="text-card font-bold text-[#1E3240]">調整今日</p>
      <button type="button" class="text-[#8FA4B3]" aria-label="關閉" @click="$emit('close')">×</button>
    </div>
    <div class="mt-3 space-y-2">
      <template v-if="overfull && slimCandidates.length">
        <p class="text-card font-semibold text-[#B84A27]">幫我瘦身（今天排到 {{ dayEndLabel }}）</p>
        <div v-for="c in slimCandidates" :key="c.idx" class="rounded-xl border border-[#E6EEF3] p-3 space-y-2">
          <p class="text-desc font-medium text-[#1E3240]">{{ c.name }}</p>
          <div class="flex flex-wrap gap-2">
            <button v-if="emptiestOtherDay" type="button" class="text-desc rounded-full border border-[#4A6B5D]/40 px-3 py-1.5 font-medium text-[#385347]" @click="$emit('slim-move', c.idx)">
              移到 D{{ emptiestOtherDay.dayNumber }}・預計結束縮短至 {{ c.endAfterLabel }}
            </button>
            <button type="button" class="text-desc rounded-full border border-[#D7E1E8] px-3 py-1.5 font-medium text-[#B84A27]" @click="$emit('slim-remove', c.idx)">
              直接移除・預計結束縮短至 {{ c.endAfterLabel }}
            </button>
          </div>
        </div>
      </template>
      <button
        v-if="swapBatchCount > 0"
        type="button"
        class="w-full rounded-xl border border-[#D7E1E8] p-3 text-left hover:border-[#4A6B5D]/50"
        @click="$emit('swap-batch')"
      >
        <span class="text-desc block font-medium text-[#1E3240]">換一批今天的景點</span>
        <span class="text-desc mt-0.5 block text-[#7B91A1]">保留住宿、機場與鎖定站，其餘 {{ swapBatchCount }} 站換成同區順路景點</span>
      </button>
      <button
        v-if="rainSwapCount > 0"
        type="button"
        class="w-full rounded-xl border border-[#D7E1E8] p-3 text-left hover:border-[#4A6B5D]/50"
        @click="$emit('rain-swap')"
      >
        <span class="text-desc block font-medium text-[#1E3240]">下雨天換室內</span>
        <span class="text-desc mt-0.5 block text-[#7B91A1]">戶外站換成同區室內景點，餐食與鎖定站保留，可復原</span>
      </button>
      <button
        v-if="hasRouteImprovement"
        type="button"
        class="w-full rounded-xl border border-[#D7E1E8] p-3 text-left hover:border-[#4A6B5D]/50"
        @click="$emit('reorder')"
      >
        <span class="text-desc block font-medium text-[#1E3240]">只重排順路順序</span>
        <span class="text-desc mt-0.5 block text-[#7B91A1]">景點不變，換順序少走一點路</span>
      </button>
      <p v-if="!overfull && !hasRouteImprovement" class="text-desc text-[#7B91A1]">今天順序已經很順、時間也走得完，不想去的站可以換一批。</p>
    </div>
</BottomSheet>
</template>
