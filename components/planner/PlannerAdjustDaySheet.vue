<script setup lang="ts">
import CloseIcon from "~/components/ui/CloseIcon.vue";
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
  /** 這天還沒定位的站數：有的話順不順還不知道，不說「已經很順」 */
  unlocatedCount?: number;
  /** 可以整天對調的其他天（早上出發、晚上住宿都一樣） */
  daySwapTargets: Array<{ dayNumber: number; title: string }>;
  /** 自動排的行程：手機版在最下面放「整趟重排」（桌機在底部天數列，手機那裡要滑才看得到） */
  canRegenerate?: boolean;
}>();
defineEmits<{
  close: [];
  "slim-move": [idx: number];
  "slim-remove": [idx: number];
  "swap-batch": [];
  "rain-swap": [];
  reorder: [];
  "day-swap": [dayNumber: number];
  regenerate: [];
}>();
</script>

<template>
<!-- 調整今日選單 -->
<BottomSheet  :open="open" label="調整今日" panel-class="max-h-[92dvh] overflow-y-auto p-5 sm:max-w-lg" @close="$emit('close')">
    <!-- 鎖背景捲動是用全域 touchmove preventDefault，可捲區要標 data-scroll-lock-allow 放行，
         不然手機上這張 sheet 自己滑不動（面板是 max-h-[92dvh] overflow-y-auto） -->
    <div data-scroll-lock-allow>
    <div class="flex items-center justify-between">
      <p class="text-card font-bold text-[#3D2C24]">調整今日</p>
      <button type="button" class="btn-icon-md btn-close" aria-label="關閉" @click="$emit('close')"><CloseIcon :size="18" /></button>
    </div>
    <div class="mt-3 space-y-2">
      <template v-if="overfull && slimCandidates.length">
        <p class="text-card font-semibold text-[#B84A27]">幫我瘦身（今天排到 {{ dayEndLabel }}）</p>
        <div v-for="c in slimCandidates" :key="c.idx" class="rounded-xl border border-[#EDE6DA] p-3 space-y-2">
          <p class="text-desc font-medium text-[#3D2C24]">{{ c.name }}</p>
          <div class="flex flex-wrap gap-2">
            <button v-if="emptiestOtherDay" type="button" class="text-desc rounded-full border border-[#4A6B5D]/40 px-3 py-1.5 font-medium text-[#4A6B5D]" @click="$emit('slim-move', c.idx)">
              移到 D{{ emptiestOtherDay.dayNumber }}・預計結束縮短至 {{ c.endAfterLabel }}
            </button>
            <button type="button" class="text-desc rounded-full border border-[#DDD3C4] px-3 py-1.5 font-medium text-[#B84A27]" @click="$emit('slim-remove', c.idx)">
              直接移除・預計結束縮短至 {{ c.endAfterLabel }}
            </button>
          </div>
        </div>
      </template>
      <button
        v-if="swapBatchCount > 0"
        type="button"
        class="w-full rounded-xl border border-[#DDD3C4] p-3 text-left hover:border-[#4A6B5D]/50"
        @click="$emit('swap-batch')"
      >
        <span class="text-desc block font-medium text-[#3D2C24]">換一批今天的景點</span>
        <span class="text-desc mt-0.5 block text-[#736862]">保留住宿、機場與鎖定站，其餘 {{ swapBatchCount }} 站換成同區順路景點</span>
      </button>
      <button
        v-if="rainSwapCount > 0"
        type="button"
        class="w-full rounded-xl border border-[#DDD3C4] p-3 text-left hover:border-[#4A6B5D]/50"
        @click="$emit('rain-swap')"
      >
        <span class="text-desc block font-medium text-[#3D2C24]">下雨天換室內</span>
        <span class="text-desc mt-0.5 block text-[#736862]">戶外站換成同區室內景點，餐食與鎖定站保留，可復原</span>
      </button>
      <button
        v-if="hasRouteImprovement"
        type="button"
        class="w-full rounded-xl border border-[#DDD3C4] p-3 text-left hover:border-[#4A6B5D]/50"
        @click="$emit('reorder')"
      >
        <span class="text-desc block font-medium text-[#3D2C24]">只重排順路順序</span>
        <span class="text-desc mt-0.5 block text-[#736862]">景點不變，換順序少走一點路</span>
      </button>
      <div v-if="daySwapTargets.length" class="rounded-xl border border-[#DDD3C4] p-3" data-testid="day-swap">
        <p class="text-desc font-medium text-[#3D2C24]">跟別天整天對調</p>
        <p class="text-desc mt-0.5 text-[#736862]">住宿不變，景點、餐廳、出發時間和備註整天交換，可復原</p>
        <div class="mt-2 space-y-1.5">
          <button
            v-for="d in daySwapTargets"
            :key="d.dayNumber"
            type="button"
            class="text-desc flex w-full items-center gap-2 rounded-xl border border-[#DDD3C4] px-3 py-2 text-left hover:border-[#4A6B5D]/50 hover:bg-[#FAF8F3]"
            :data-testid="`day-swap-${d.dayNumber}`"
            @click="$emit('day-swap', d.dayNumber)"
          >
            <span class="shrink-0 font-semibold text-[#3D2C24]">D{{ d.dayNumber }}</span>
            <span class="min-w-0 flex-1 truncate text-[#736862]">{{ d.title }}</span>
            <span class="shrink-0 rounded-full border border-[#4A6B5D]/40 px-2.5 py-0.5 font-medium text-[#4A6B5D]">對調</span>
          </button>
        </div>
      </div>
      <!-- 只說狀態；「換一批」上面就有按鈕，不再寫一次 -->
      <p v-if="!overfull && !hasRouteImprovement && !unlocatedCount && swapBatchCount > 0" class="text-desc text-[#736862]">今天順序已經很順、時間也走得完。</p>
      <!-- 整趟的動作跟上面「今天」的分開：隔一條線、標題寫明換掉每一天 -->
      <div v-if="canRegenerate" class="border-t border-[#EDE6DA] pt-3 sm:hidden">
        <button
          type="button"
          class="w-full rounded-xl border border-[#DDD3C4] p-3 text-left hover:border-[#4A6B5D]/50"
          data-testid="regenerate-trip-sheet"
          @click="$emit('regenerate')"
        >
          <span class="text-desc block font-medium text-[#3D2C24]">↻ 整趟重排</span>
          <span class="text-desc mt-0.5 block text-[#736862]">D1 到最後一天全部換一組新的排法</span>
        </button>
      </div>
    </div>
    </div>
</BottomSheet>
</template>
