<script setup lang="ts">
// 手機／平板專屬第 3 步分頁列（時間軸｜地圖｜加景點）。黏在頁首下方，
// 要維持是第 3 步容器的直接子元素 sticky 才黏得住；頁面切分頁時捲到這裡，用 expose 的 el。
// 從 pages/planner/[id].vue 拆出，行為不變。
export type Step3Tab = "timeline" | "map" | "places";

defineProps<{
  tab: Step3Tab;
  stopCount: number;
  /** 當天還沒排站或唯讀時不顯示「＋加景點」，避免與空狀態卡內的按鈕重複 */
  showPlacesTab: boolean;
}>();

const emit = defineEmits<{
  select: [tab: Step3Tab];
}>();

const root = ref<HTMLElement | null>(null);
defineExpose({ el: root });
</script>

<template>
<div
  ref="root"
  class="lg:hidden sticky top-[65px] sm:top-[73px] z-20 w-full min-w-0 max-w-full py-1.5 bg-[#F4F7F9]/95 backdrop-blur-sm scroll-mt-[73px] sm:scroll-mt-[81px]"
>
  <div
    class="text-desc grid gap-1 rounded-full border border-[#D7E1E8] bg-white p-[3px] font-medium shadow-sm"
    :class="showPlacesTab ? 'grid-cols-3' : 'grid-cols-2'"
  >
    <button
      type="button"
      class="h-8 rounded-full transition-colors"
      :class="
        tab === 'timeline'
          ? 'bg-[#1E3240] text-white'
          : 'text-[#566C7C] hover:text-[#1E3240]'
      "
      @click="emit('select', 'timeline')"
    >
      時間軸 ({{ stopCount }})
    </button>
    <button
      type="button"
      class="h-8 rounded-full transition-colors"
      :class="
        tab === 'map'
          ? 'bg-[#1E3240] text-white'
          : 'text-[#566C7C] hover:text-[#1E3240]'
      "
      @click="emit('select', 'map')"
    >
      地圖預覽
    </button>
    <button
      v-if="showPlacesTab"
      type="button"
      class="h-8 rounded-full transition-colors"
      :class="
        tab === 'places'
          ? 'bg-[#4A6B5D] text-white'
          : 'text-[#566C7C] hover:text-[#1E3240]'
      "
      @click="emit('select', 'places')"
    >
      ＋ 加景點
    </button>
  </div>
</div>
</template>
