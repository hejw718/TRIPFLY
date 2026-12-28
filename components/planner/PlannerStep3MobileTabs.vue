<script setup lang="ts">
// 手機／平板專屬第 3 步分頁列（無框底線切換：時間軸｜地圖預覽，右側 ＋加景點）。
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
  class="lg:hidden sticky top-[65px] sm:top-[73px] z-20 w-full min-w-0 max-w-full bg-[#FAF8F3]/95 backdrop-blur-sm border-b border-[#DDD3C4] px-1 pt-1 scroll-mt-[73px] sm:scroll-mt-[81px]"
>
  <div class="flex items-center justify-between gap-2">
    <div class="flex items-center gap-5">
      <button
        type="button"
        class="relative pb-2 text-desc transition-colors"
        :class="tab === 'timeline' ? 'font-bold text-[#3D2C24]' : 'font-medium text-[#736862] hover:text-[#3D2C24]'"
        @click="emit('select', 'timeline')"
      >
        時間軸 ({{ stopCount }})
        <span v-if="tab === 'timeline'" class="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#4A6B5D]" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="relative pb-2 text-desc transition-colors"
        :class="tab === 'map' ? 'font-bold text-[#3D2C24]' : 'font-medium text-[#736862] hover:text-[#3D2C24]'"
        @click="emit('select', 'map')"
      >
        地圖預覽
        <span v-if="tab === 'map'" class="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#4A6B5D]" aria-hidden="true" />
      </button>
    </div>

    <button
      v-if="showPlacesTab"
      type="button"
      class="relative pb-2 text-desc font-bold transition-colors"
      :class="tab === 'places' ? 'text-[#3D2C24]' : 'text-[#4A6B5D] hover:underline'"
      @click="emit('select', 'places')"
    >
      ＋ 加景點
      <span v-if="tab === 'places'" class="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#4A6B5D]" aria-hidden="true" />
    </button>
  </div>
</div>
</template>
