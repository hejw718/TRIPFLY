<script setup lang="ts">
import { formatDurationShortZh, formatDurationZh } from '~/utils/routeMath'
import type { Place } from "~/types/travel";

interface SegmentSummary {
  distanceKm: number;
  minutes: number;
}

interface OriginalSegmentItem {
  place: Place;
  index: number;
  seg: SegmentSummary | null;
  isBacktrack: boolean;
  returnLabel?: string | null;
}

interface OptimizedSegmentItem {
  place: Place;
  index: number;
  seg: SegmentSummary | null;
  moved: boolean;
  returnLabel?: string | null;
}

defineProps<{
  savedKm: number;
  savedMinutes: number;
  originalKm: number;
  optimizedKm: number;
  travelMinutes: number;
  originalScore: number;
  optimizedScore: number;
  savedPercent: number;
  optimizedWidth: number;
  previewOnMap: boolean;
  originalSegments: OriginalSegmentItem[];
  optimizedSegments: OptimizedSegmentItem[];
}>();

const emit = defineEmits<{
  (e: "toggle-preview"): void;
  (e: "show-map"): void;
  (e: "apply"): void;
  (e: "dismiss"): void;
}>();
</script>

<template>
  <div class="paper-panel scroll-mt-20 border-l-[3px] border-l-[#B84A27] p-4 space-y-3 sm:p-5 sm:space-y-4">
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <p class="font-mono-num text-[11px] font-semibold text-[#B84A27] tracking-wide">
          可少走 {{ savedKm }} 公里<template v-if="savedMinutes > 0">（約省 {{ formatDurationZh(savedMinutes) }}）</template>
        </p>
        <p class="text-xs text-[#5D7485] mt-0.5">
          <span class="hidden lg:inline">右側地圖已同步以「紅虛線＝原本、綠實線＝更順」疊加對照。</span>
          <span class="lg:hidden">切換到地圖預覽，可看原本與更順路線對照。</span>
        </p>
        <p class="text-[11px] text-[#7B91A1] mt-1">
          已納入營業時間窗、餐別時段與固定鎖定站點；自訂地點若沒有營業時間資料，套用前請先確認營業時間。
        </p>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <button
          type="button"
          class="max-lg:!hidden border px-3 transition-colors btn-h-sm lg:inline-flex"
          :class="
            previewOnMap
              ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#4A6B5D]'
              : 'border-[#C9D6DF] bg-white text-[#5D7485] hover:border-[#1E3240]'
          "
          @click="emit('toggle-preview')"
        >
          {{ previewOnMap ? "隱藏地圖綠線" : "顯示地圖對比" }}
        </button>
        <button
          type="button"
          class="border border-[#C9D6DF] bg-white px-3 text-[#5D7485] transition-colors btn-h-sm lg:!hidden"
          @click="emit('show-map')"
        >
          看地圖預覽
        </button>
        <button
          type="button"
          class="bg-[#4A6B5D] hover:bg-[#3A574B] text-[#F4F7F9] font-medium px-4 transition-colors btn-h-sm"
          @click="emit('apply')"
        >
          套用更順順序
        </button>
        <button
          type="button"
          class="px-2 text-[#7B91A1] underline-offset-4 transition-colors hover:text-[#1E3240] hover:underline btn-h-sm"
          title="確認就照目前順序走，不再顯示這天的順路建議"
          @click="emit('dismiss')"
        >
          就照這樣排
        </button>
      </div>
    </div>

    <!-- 視覺化距離長條對比 -->
    <div class="bg-[#F4F7F9] border border-[#D7E1E8] p-3.5 space-y-2.5 text-xs">
      <div class="space-y-1">
        <div class="flex justify-between font-mono-num text-[11px]">
          <span class="text-[#7B91A1]">原本走法</span>
          <span class="text-[#B84A27] font-semibold">
            {{ originalKm }} km · {{ formatDurationZh(travelMinutes) }}
          </span>
        </div>
        <div class="h-2 w-full bg-[#D7E1E8]">
          <div class="h-2 bg-[#B84A27]/75 w-full" />
        </div>
      </div>

      <div class="space-y-1">
        <div class="flex justify-between font-mono-num text-[11px]">
          <span class="text-[#4A6B5D] font-semibold">
            更順走法（省 {{ savedPercent }}% 路程）
          </span>
          <span class="text-[#4A6B5D] font-semibold">
            {{ optimizedKm }} km · {{ formatDurationZh(Math.max(0, travelMinutes - savedMinutes)) }}
          </span>
        </div>
        <div class="h-2 w-full bg-[#D7E1E8]">
          <div
            class="h-2 bg-[#4A6B5D] transition-all duration-300"
            :style="{ width: `${optimizedWidth}%` }"
          />
        </div>
      </div>
    </div>

    <!-- 左右並排對照：原本 vs 更順 -->
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
      <div class="border border-[#D7E1E8] bg-[#F4F7F9]/60 p-3.5 space-y-1.5">
        <p class="font-mono-num text-[10px] uppercase tracking-wider text-[#B84A27] font-semibold pb-1.5 border-b border-[#D7E1E8]">
          原本順序（評分 {{ originalScore }}）
        </p>
        <div
          v-for="item in originalSegments"
          :key="`orig-${item.place.id}-${item.index}`"
          class="space-y-1"
        >
          <div class="flex items-center gap-2 text-[#5D7485]">
            <span class="font-mono-num text-[11px] text-[#8FA4B3] w-4">
              {{ item.index }}.
            </span>
            <span class="min-w-0 break-words">{{ item.place.name.replace(/（.*?）/g, "") }}</span>
          </div>
          <div
            v-if="item.seg"
            class="ml-2 pl-3 border-l text-[10px] font-mono-num py-0.5 flex items-center gap-1.5"
            :class="
              item.isBacktrack
                ? 'border-[#B84A27] text-[#B84A27] font-semibold'
                : 'border-[#C9D6DF] text-[#8FA4B3]'
            "
          >
            <span>↓ {{ item.seg.distanceKm.toFixed(1) }} 公里</span>
            <span
              v-if="item.returnLabel"
              class="bg-[#E3ECE6] px-1.5 py-0.5 text-[#4A6B5D]"
            >
              {{ item.returnLabel }}
            </span>
            <span
              v-else-if="item.isBacktrack"
              class="bg-[#B84A27]/10 px-1.5 py-0.5 text-[#B84A27]"
            >
              回頭折返
            </span>
          </div>
        </div>
      </div>

      <div class="border border-[#4A6B5D]/40 bg-[#E3ECE6]/60 p-3.5 space-y-1.5">
        <p class="font-mono-num text-[10px] uppercase tracking-wider text-[#4A6B5D] font-semibold pb-1.5 border-b border-[#4A6B5D]/20">
          更順順序（評分 {{ optimizedScore }}）
        </p>
        <div
          v-for="item in optimizedSegments"
          :key="`opt-${item.place.id}-${item.index}`"
          class="space-y-1"
        >
          <div class="flex items-center justify-between gap-2 text-[#1E3240]">
            <div class="flex items-center gap-2 min-w-0">
              <span class="font-mono-num text-[11px] font-semibold text-[#4A6B5D] w-4">
                {{ item.index }}.
              </span>
              <span class="min-w-0 break-words" :class="item.moved ? 'font-semibold' : ''">
                {{ item.place.name.replace(/（.*?）/g, "") }}
              </span>
            </div>
            <span
              v-if="item.moved"
              class="shrink-0 text-[10px] text-[#4A6B5D] font-medium"
            >
              已調順
            </span>
          </div>
          <div
            v-if="item.seg"
            class="ml-2 flex items-center gap-1.5 border-l border-[#4A6B5D]/35 py-0.5 pl-3 font-mono-num text-[10px] text-[#4A6B5D]"
          >
            <span>↓ {{ item.seg.distanceKm.toFixed(1) }} 公里</span>
            <span
              v-if="item.returnLabel"
              class="bg-[#E3ECE6] px-1.5 py-0.5"
            >
              {{ item.returnLabel }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
