<script setup lang="ts">
import PencilIcon from "~/components/ui/PencilIcon.vue";
import { computed } from "vue";
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import SegmentModeIcon from "~/components/planner/SegmentModeIcon.vue";
import TimelineConnector from "~/components/planner/TimelineConnector.vue";
import { formatDurationShortZh } from "~/utils/routeMath";
import type { ResolvedSegmentDisplay } from "~/utils/segmentDisplay";

const props = defineProps<{
  idx: number;
  segment: ResolvedSegmentDisplay | null;
  /** 只能粗估的原因，例如「住宿還沒填」 */
  roughReason?: string | null;
  hasPass: boolean;
  readonly: boolean;
  accountingSuffix?: string;
  ticketLabel?: string | null;
  naverUrl?: string | null;
}>();
// 這段本身就沒定位（兩站座標重疊）：方式名已換成「路程待確認」，
// 不再顯示假的「0 分 · 0.0km」與括號裡的補貼說明（站卡上已寫怎麼補定位）
const unlocatedSegment = computed(() => Boolean(props.segment?.unlocated));
defineEmits<{
  open: [idx: number];
  /** 在這段中間插一站 */
  insert: [];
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
    <SegmentModeIcon :mode="segment?.displayMode || 'transit'" :unknown="unlocatedSegment" />
  </TimelineConnector>
  <div class="min-w-0 flex-1 overflow-x-clip">
    <div class="flex min-w-0 items-start gap-1">
    <!-- 主線：一行看完——方式 · 分鐘 · 空檔（有才寫）· 路程 · 車資（有才寫） -->
    <div
      class="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-lg py-1"
      :class="!readonly ? 'cursor-pointer' : ''"
      :role="!readonly ? 'button' : undefined"
      :tabindex="!readonly ? 0 : undefined"
      :aria-label="!readonly ? '調整此段交通' : undefined"
      @click="!readonly && $emit('open', idx)"
      @keydown.enter="!readonly && $emit('open', idx)"
    >
      <!-- 換交通方式只有一個入口：點這一列（或 ✎）開調整面板，面板裡就有交通方式。
           以前這裡另有一個下拉，跟 ✎ 兩個入口不知道差在哪 -->
      <span
        class="text-desc inline-flex min-h-[44px] max-w-full items-center font-semibold leading-snug sm:min-h-[36px]"
        :class="[
          unlocatedSegment ? 'text-[#736862]' : 'text-[#4A6B5D]',
          (segment?.modeShort || '').length <= 6 ? 'shrink-0 whitespace-nowrap' : 'min-w-0 break-words',
        ]"
      >
        <span>{{ segment?.modeShort }}</span>
      </span>
      <span v-if="!unlocatedSegment" class="text-desc min-w-0 flex-1 break-words font-mono-num text-[#736862]">
        {{ segment?.isVerified ? "" : "約" }}{{ formatDurationShortZh(segment?.minutes || 0) }} · {{ segment?.distanceKm.toFixed(1) }}km<template v-if="roughReason">（{{ roughReason }}）</template><template v-if="segment?.stationText"> · {{ segment.stationText }}</template><template v-if="accountingSuffix">{{ accountingSuffix }}</template><template v-if="segment?.fareText"> · {{ segment?.fareText }}</template>
      </span>
      <span v-else class="text-desc min-w-0 flex-1 text-[#736862]">沒算進時間</span>
      <span
        v-if="ticketLabel"
        class="text-mini shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 font-medium"
        :class="ticketLabel === '單程票' ? 'bg-[#F2EDE4] text-[#736862]' : 'bg-[#DCEFE0] text-[#4A6B5D]'"
      >{{ ticketLabel }}</span>
      <span v-if="segment?.routeNote && !unlocatedSegment" class="text-desc order-4 w-full min-w-0 break-words text-[#736862]" data-testid="segment-route-note">{{ segment.routeNote }}</span>
      <span v-if="!readonly" aria-hidden="true" class="ml-auto inline-flex shrink-0 px-1 text-[#736862]"><PencilIcon /></span>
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
    <!-- 插入景點：以前每兩站中間一整顆「＋ 插入景點」，時間軸每站多一行；改成這一行右邊的 ＋ -->
    <button
      v-if="!readonly"
      type="button"
      class="btn-icon-sm mt-1 shrink-0 rounded-full border border-[#DDD3C4] bg-white text-card text-[#736862] transition-colors hover:border-[#3D2C24] hover:text-[#3D2C24] sm:mt-0"
      :aria-label="`在第 ${idx + 1} 站和第 ${idx + 2} 站之間插入景點`"
      title="在這裡插入景點"
      data-testid="segment-insert"
      @click="$emit('insert')"
    ><span aria-hidden="true">＋</span></button>
    </div>

    <!-- 這段交通的替代選項（例：近郊一日遊的跟團比價），放在可點的交通列外面，點連結不會打開調整面板 -->
    <slot />
    <!-- 白話說明：從哪站搭什麼到哪站，步行是替代方案還是下車後要走講清楚 -->
  </div>
</div>
</template>
