<script setup lang="ts">
import AppIcon from "~/components/ui/AppIcon.vue";
// 第 3 步左欄時間軸：可拖曳的站點卡片、站與站之間的交通段、去回程航班、
// 回程機場等待與「補上回程機場」。從 pages/planner/[id].vue 拆出，行為不變；
// 每一站要顯示的內容由頁面 timelineRows 算好傳入，這裡只負責排版與轉送事件。
import FlightTimelineEvent from "~/components/planner/FlightTimelineEvent.vue";
import PlannerAirportPrompt from "~/components/planner/PlannerAirportPrompt.vue";
import PlannerSegmentConnector from "~/components/planner/PlannerSegmentConnector.vue";
import PlannerStopCard from "~/components/planner/PlannerStopCard.vue";
import type { Place, PlaceTicketInfo } from "~/types/travel";
import type { FlightTimelineEvent as FlightEvent } from "~/utils/flightTimeline";
import type { AirportWaitSummary } from "~/utils/routeMath";
import type { ResolvedSegmentDisplay } from "~/utils/segmentDisplay";

export interface TimelineRow {
  key: string;
  place: Place;
  isPlaceholder: boolean;
  isMeal: boolean;
  isHotel: boolean;
  delayedStop?: { delayAddedMin: number; isLocked?: boolean } | null;
  startLabel?: string;
  endLabel?: string;
  mealLabel: string | null;
  mealOverrideNone: boolean;
  ticket?: PlaceTicketInfo;
  ticketTag: string | null;
  ticketPassId?: string;
  displayName: string;
  note: string;
  closedDayWarning: string | null;
  ticketUrl: string;
  stayLabel: string;
  /** 這站還沒定位 */
  unlocated?: boolean;
  /** 前面有沒定位的站，這站時間只是大概 */
  timeUncertain?: boolean;
  /** 往下一站的交通段（最後一站為 null） */
  segment: ResolvedSegmentDisplay | null;
  /** 這段只能粗估的原因（住宿還沒填、站還沒定位）；寫在分鐘後面的括號裡，前面已有「約」不再寫「粗估」 */
  segmentRoughReason?: string | null;
  segmentHasPass: boolean;
  segmentAccountingSuffix?: string;
  segmentTicketLabel: string | null;
  naverUrl: string;
}

defineProps<{
  rows: TimelineRow[];
  readonly: boolean;
  countryHint?: string | null;
  draggingIndex: number | null;
  highlightedIndex: number | null;
  dragOverIndex: number | null;
  dragOverPosition: "before" | "after";
  outboundFlight?: FlightEvent;
  returnFlight?: FlightEvent;
  lastAirportWait: AirportWaitSummary | null;
  /** 最後一天缺回程機場時要補的機場名稱；不缺就是 null */
  missingAirportName: string | null;
  /** 抵達日第一站不是機場、又有內建機場可補：機場名稱；否則 null */
  missingArrivalAirportName?: string | null;
}>();

const emit = defineEmits<{
  openAdd: [index: number];
  openStop: [idx: number];
  openPlaceholder: [];
  openTicket: [passId?: string];
  dragstart: [idx: number, event: DragEvent];
  dragover: [idx: number, event: DragEvent];
  drop: [idx: number];
  dragend: [];
  openSegment: [idx: number];
  appendAirport: [];
  prependAirport: [];
  relocate: [idx: number];
}>();
</script>

<template>
  <div class="space-y-1.5">
    <FlightTimelineEvent v-if="outboundFlight" :event="outboundFlight" />

    <!-- 抵達日第一站不是機場：機場過去的路程沒算，給一鍵把機場排成第一站（用內建機場座標算車程，不自己編分鐘） -->
    <PlannerAirportPrompt
      v-if="!readonly && missingArrivalAirportName && rows.length > 0"
      :text="`從${missingArrivalAirportName}到第一站的路程還沒算進時間`"
      button-label="＋ 從機場出發"
      data-testid="prepend-arrival-airport"
      @add="emit('prependAirport')"
    />

    <div
      v-for="(row, idx) in rows"
      :key="row.key"
      class="space-y-1 relative"
    >
      <!-- 拖曳上方落點指示線 -->
      <div
        v-if="dragOverIndex === idx && dragOverPosition === 'before'"
        class="flex items-center gap-1.5 -mb-1 pointer-events-none"
        aria-hidden="true"
      >
        <span class="h-2 w-2 rounded-full bg-[#4A6B5D] shrink-0" />
        <span class="h-0.5 flex-1 bg-[#4A6B5D]" />
      </div>

      <!-- 插入景點平常是交通段那一行右邊的「＋」；前一站沒有交通段（算不出來）才退回整顆按鈕 -->
      <button
        v-if="idx > 0 && !readonly && !rows[idx - 1].segment"
        type="button"
        class="btn-subtle btn-h-sm mx-auto font-medium text-[#736862] hover:text-[#3D2C24]"
        :aria-label="`在第 ${idx} 站和第 ${idx + 1} 站之間加一站`"
        @click="emit('openAdd', idx)"
      >
        ＋ 插入景點
      </button>

      <PlannerStopCard
        :place="row.place"
        :idx="idx"
        :readonly="readonly"
        :dragging="draggingIndex === idx"
        :highlighted="highlightedIndex === idx"
        :is-placeholder="row.isPlaceholder"
        :is-meal="row.isMeal"
        :is-hotel="row.isHotel"
        :delayed-stop="row.delayedStop"
        :start-label="row.startLabel"
        :end-label="row.endLabel"
        :meal-label="row.mealLabel"
        :meal-override-none="row.mealOverrideNone"
        :ticket="row.ticket"
        :ticket-tag="row.ticketTag"
        :ticket-pass-id="row.ticketPassId"
        :display-name="row.displayName"
        :note="row.note"
        :country-hint="countryHint"
        :closed-day-warning="row.closedDayWarning"
        :ticket-url="row.ticketUrl"
        :stay-label="row.stayLabel"
        :unlocated="row.unlocated"
        :time-uncertain="row.timeUncertain"
        @open="emit('openStop', $event)"
        @relocate="emit('relocate', $event)"
        @open-placeholder="emit('openPlaceholder')"
        @open-ticket="emit('openTicket', $event)"
        @dragstart="(i, e) => emit('dragstart', i, e)"
        @dragover="(i, e) => emit('dragover', i, e)"
        @drop="emit('drop', $event)"
        @dragend="emit('dragend')"
      >
        <slot name="stop-extra" :row="row" :idx="idx" />
      </PlannerStopCard>

      <!-- 拖曳下方落點指示線 -->
      <div
        v-if="dragOverIndex === idx && dragOverPosition === 'after'"
        class="flex items-center gap-1.5 -mt-1 pointer-events-none"
        aria-hidden="true"
      >
        <span class="h-2 w-2 rounded-full bg-[#4A6B5D] shrink-0" />
        <span class="h-0.5 flex-1 bg-[#4A6B5D]" />
      </div>

      <PlannerSegmentConnector
        :idx="idx"
        :segment="row.segment"
        :rough-reason="row.segmentRoughReason"
        :has-pass="row.segmentHasPass"
        :readonly="readonly"
        :accounting-suffix="row.segmentAccountingSuffix"
        :ticket-label="row.segmentTicketLabel"
        :naver-url="row.naverUrl"
        @open="emit('openSegment', $event)"
        @insert="emit('openAdd', idx + 1)"
      >
        <slot name="segment-extra" :row="row" :idx="idx" />
      </PlannerSegmentConnector>
    </div>

    <button
      v-if="!readonly"
      type="button"
      class="text-desc flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#9DB8A8] bg-[#DCEFE0]/50 px-4 py-3.5 font-semibold text-[#4A6B5D] transition-colors hover:border-[#4A6B5D] hover:bg-[#DCEFE0]"
      @click="emit('openAdd', rows.length)"
    >
      ＋ 加景點
    </button>

    <!-- 回程機場等待只在這裡講一次：幾點到、幾點飛、中間等多久；等太久就建議晚出發 -->
    <div
      v-if="lastAirportWait"
      class="text-desc ml-[18px] sm:ml-[20px] pl-3 border-l-2 border-[#4A6B5D] py-1.5"
    >
      <p class="text-[#4A6B5D]"><AppIcon name="plane" :size="12" /> {{ lastAirportWait.text }}</p>
      <p v-if="lastAirportWait.suggestionText" :class="lastAirportWait.risky ? 'font-semibold text-[#B84A27]' : 'text-[#736862]'">
        {{ lastAirportWait.suggestionText }}
      </p>
    </div>

    <FlightTimelineEvent v-if="returnFlight" :event="returnFlight" />

    <!-- 最後一天若缺少回程機場，提供一鍵補上返程機場按鈕 -->
    <PlannerAirportPrompt
      v-if="!readonly && missingAirportName"
      :text="`最後一天還沒排去${missingAirportName}`"
      button-label="＋ 補上回程機場"
      @add="emit('appendAirport')"
    />
  </div>
</template>
