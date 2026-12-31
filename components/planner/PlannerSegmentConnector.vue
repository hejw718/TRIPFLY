<script setup lang="ts">
import { computed } from "vue";
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import SegmentModeIcon from "~/components/planner/SegmentModeIcon.vue";
import SegmentModePicker from "~/components/planner/SegmentModePicker.vue";
import TimelineConnector from "~/components/planner/TimelineConnector.vue";
import { formatDurationShortZh } from "~/utils/routeMath";
import type { SegmentOverride } from "~/types/travel";
import type { ResolvedSegmentDisplay } from "~/utils/segmentDisplay";

const props = defineProps<{
  idx: number;
  segment: ResolvedSegmentDisplay | null;
  roughEstimate?: boolean;
  hasPass: boolean;
  readonly: boolean;
  accountingSuffix?: string;
  ticketLabel?: string | null;
  naverUrl?: string | null;
}>();
// 這段本身就沒定位（兩站座標重疊）：方式名已寫「尚未定位」，
// 不再顯示假的「0 分 · 0.0km」與括號裡的補貼說明（站卡上已寫怎麼補定位）
const unlocatedSegment = computed(() => /^尚未定位/.test(props.segment?.modeShort || ""));
defineEmits<{
  open: [idx: number];
  /** mode 為 undefined 時代表「恢復自動」 */
  "select-mode": [idx: number, mode: SegmentOverride["mode"] | undefined];
}>();
</script>

<template>
<!-- 站間連接線：不是一張卡，只是上下兩站之間的連接。
     上下站卡片已寫離開／抵達時間，這裡不重複；左側時間軸線上一顆
     方式圖示圓圈，右邊一行：方式（可點改）· 分鐘（只寫一次）· 空檔／路程／車資，
     「調整」是行尾安靜小字，面板點了才在下方展開。預設高度約一行（44px 觸控）。 -->
<div
  v-if="segment"
  class="flex min-w-0 max-w-full items-stretch overflow-x-clip"
>
  <TimelineConnector :strong="hasPass">
    <SegmentModeIcon :mode="segment?.displayMode || 'transit'" />
  </TimelineConnector>
  <div class="min-w-0 flex-1 overflow-x-clip">
    <!-- 主線：一行看完——方式 · 分鐘 · 空檔（有才寫）· 路程 · 車資（有才寫） -->
    <div
      class="flex min-w-0 max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-lg py-1"
      :class="!readonly ? 'cursor-pointer' : ''"
      :role="!readonly ? 'button' : undefined"
      :tabindex="!readonly ? 0 : undefined"
      :aria-label="!readonly ? '調整此段交通' : undefined"
      @click="!readonly && $emit('open', idx)"
      @keydown.enter="!readonly && $emit('open', idx)"
    >
      <SegmentModePicker
        v-if="!readonly"
        :label="segment?.modeShort || ''"
        :override-mode="segment?.overrideMode"
        :effective-mode="segment?.displayMode || 'transit'"
        @select="$emit('select-mode', idx, $event)"
      />
      <span
        v-else
        class="text-label inline-flex min-h-[44px] max-w-full items-center font-semibold leading-snug text-[#385347] sm:min-h-[36px]"
        :class="(segment?.modeShort || '').length <= 6 ? 'shrink-0 whitespace-nowrap' : 'min-w-0 break-words'"
      >
        <span>{{ segment?.modeShort }}</span>
      </span>
      <span v-if="!unlocatedSegment" class="text-desc order-3 w-full min-w-0 break-words font-mono-num text-[#736862] sm:order-none sm:w-auto sm:min-w-[140px] sm:flex-[1_1_140px]">
        {{ segment?.isVerified ? "" : "約" }}{{ formatDurationShortZh(segment?.minutes || 0) }} · {{ segment?.distanceKm.toFixed(1) }}km<template v-if="roughEstimate">（車程粗估）</template><template v-if="segment?.stationText"> · {{ segment.stationText }}</template><template v-if="accountingSuffix">{{ accountingSuffix }}</template><template v-if="segment?.fareText"> · {{ segment?.fareText }}</template>
      </span>
      <span
        v-if="ticketLabel"
        class="text-mini order-2 shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 font-medium sm:order-none"
        :class="ticketLabel === '單程票' ? 'bg-[#F2EDE4] text-[#736862]' : 'bg-[#DCEFE0] text-[#385347]'"
      >{{ ticketLabel }}</span>
      <span v-if="segment?.routeNote && !unlocatedSegment" class="text-desc order-4 w-full min-w-0 break-words text-[#736862]" data-testid="segment-route-note">{{ segment.routeNote }}</span>
      <span v-if="!readonly" aria-hidden="true" class="order-2 ml-auto shrink-0 px-1 text-[#A89C90] sm:order-none">✎</span>
      <a
        v-else-if="naverUrl"
        :href="naverUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="ml-auto inline-flex shrink-0 items-center px-1 font-medium text-[#4A6B5D] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]/50 btn-h-md"
      >
        Naver Map 導航 <ExternalIcon />
      </a>
    </div>

    <!-- 這段交通的替代選項（例：近郊一日遊的跟團比價），放在可點的交通列外面，點連結不會打開調整面板 -->
    <slot />
    <!-- 白話說明：從哪站搭什麼到哪站，步行是替代方案還是下車後要走講清楚 -->
  </div>
</div>
</template>
