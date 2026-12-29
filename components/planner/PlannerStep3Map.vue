<script setup lang="ts">
// 第 3 步右欄地圖：真實街道地圖；有更順路線且開啟預覽時，畫建議路線並疊上原路線對比。
// 從 pages/planner/[id].vue 拆出，行為不變。
import type { Place, PlannerState } from "~/types/travel";
import type { ComputedDelayStop } from "~/utils/scheduleDelay";

const props = defineProps<{
  dayNumber: number;
  places: Place[];
  delayedStops: ComputedDelayStop[];
  /** 地圖改畫建議路線（原路線當對比） */
  showOptimized: boolean;
  optimizedPlaces: Place[];
  transportMode: PlannerState["transportMode"];
}>();

const emit = defineEmits<{
  selectPlace: [place: Place, index: number];
}>();

const dayLabel = computed(() => `DAY ${String(props.dayNumber).padStart(2, "0")}`);
</script>

<template>
  <div>
    <MapRouteMapPreview
      :places="showOptimized ? optimizedPlaces : places"
      :compare-places="showOptimized ? places : undefined"
      :stay-minutes-by-index="showOptimized ? undefined : delayedStops.map((s) => s.stayMinutes)"
      :title="showOptimized ? `${dayLabel} 動線差異對比` : `${dayLabel} 即時動線`"
      :travel-mode="transportMode"
      compact-links
      hero-card
      @select-place="(place, index) => emit('selectPlace', place, index)"
    />
  </div>
</template>
