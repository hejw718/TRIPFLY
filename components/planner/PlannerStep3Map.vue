<script setup lang="ts">
// 第 3 步右欄地圖：旅途模式是手繪風互動時間地圖（依當地時間與滑桿移動小頭像），
// 行前規劃是真實街道地圖；有更順路線且開啟預覽時，畫建議路線並疊上原路線對比。
// 從 pages/planner/[id].vue 拆出，行為不變。
import type { Place, PlannerState } from "~/types/travel";
import type { ComputedDelayStop, JourneyDateContext } from "~/utils/scheduleDelay";

// 懶載入：進到旅途模式才載 chunk
const HandDrawnJourneyMap = defineAsyncComponent(() => import("~/components/map/HandDrawnJourneyMap.vue"));

const props = defineProps<{
  mode: "planning" | "ontrip";
  dayNumber: number;
  places: Place[];
  delayedStops: ComputedDelayStop[];
  /** 地圖改畫建議路線（原路線當對比） */
  showOptimized: boolean;
  optimizedPlaces: Place[];
  transportMode: PlannerState["transportMode"];
  activeMinutes: number;
  previewMinutes: number | null;
  tzLabel: string;
  journeyContext?: JourneyDateContext;
}>();

const emit = defineEmits<{
  "update:previewMinutes": [minutes: number | null];
  selectStop: [index: number];
  selectPlace: [place: Place, index: number];
}>();

const dayLabel = computed(() => `DAY ${String(props.dayNumber).padStart(2, "0")}`);
</script>

<template>
  <div>
    <HandDrawnJourneyMap
      v-if="mode === 'ontrip'"
      :stops="delayedStops"
      :active-minutes="activeMinutes"
      :is-preview-mode="previewMinutes !== null"
      :tz-label="tzLabel"
      :day-number="dayNumber"
      :journey-context="journeyContext"
      @update:preview-minutes="emit('update:previewMinutes', $event)"
      @select-stop="emit('selectStop', $event)"
    />

    <MapRouteMapPreview
      v-if="mode === 'planning'"
      :places="showOptimized ? optimizedPlaces : places"
      :compare-places="showOptimized ? places : undefined"
      :stay-minutes-by-index="showOptimized ? undefined : delayedStops.map((s) => s.stayMinutes)"
      :title="showOptimized ? `${dayLabel} 動線差異對比` : `${dayLabel} 即時動線`"
      :travel-mode="transportMode"
      @select-place="(place, index) => emit('selectPlace', place, index)"
    />
  </div>
</template>
