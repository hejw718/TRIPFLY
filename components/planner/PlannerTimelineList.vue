<script setup lang="ts">
// 第 3 步左欄時間軸：可拖曳的站點卡片、站與站之間的交通段、去回程航班、
// 回程機場等待與「補上回程機場」。從 pages/planner/[id].vue 拆出，行為不變；
// 每一站要顯示的內容由頁面 timelineRows 算好傳入，這裡只負責排版與轉送事件。
import FlightTimelineEvent from "~/components/planner/FlightTimelineEvent.vue";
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
  /** 往下一站的交通段（最後一站為 null） */
  segment: ResolvedSegmentDisplay | null;
  segmentHasPass: boolean;
  segmentAccountingSuffix?: string;
  segmentTicketLabel: string | null;
  naverUrl: string;
}

defineProps<{
  rows: TimelineRow[];
  readonly: boolean;
  planningMode: boolean;
  /** 旅途模式且有延誤：顯示「恢復原訂」提示條 */
  showDelayBanner: boolean;
  countryHint?: string;
  draggingIndex: number | null;
  highlightedIndex: number | null;
  dragOverIndex: number | null;
  dragOverPosition: "before" | "after";
  outboundFlight?: FlightEvent;
  returnFlight?: FlightEvent;
  lastAirportWait: AirportWaitSummary | null;
  /** 最後一天缺回程機場時要補的機場名稱；不缺就是 null */
  missingAirportName: string | null;
}>();

const emit = defineEmits<{
  resetDelays: [];
  openAdd: [index: number];
  openStop: [idx: number];
  openPlaceholder: [];
  openTicket: [passId?: string];
  dragstart: [idx: number, event: DragEvent];
  dragover: [idx: number, event: DragEvent];
  drop: [idx: number];
  dragend: [];
  openSegment: [idx: number];
  selectSegmentMode: [idx: number, mode: string];
  appendAirport: [];
}>();
</script>

<template>
  <div class="space-y-1.5">
    <!-- 延誤順延總覽提示條（旅途模式下有延誤時出現，一鍵恢復原訂並保留鎖定設定） -->
    <div
      v-if="showDelayBanner"
      class="rounded-xl bg-[#FDF2EC] border border-[#C97355]/50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
    >
      <span class="text-[#8C3D22]">
        後面的站點已依延誤時間往後排（固定行程維持原訂時間，地圖與出發倒數已同步更新）
      </span>
      <button
        v-if="!readonly"
        type="button"
        class="rounded-full border border-[#C97355] bg-white hover:bg-[#C97355] text-[#B85D3B] hover:text-white px-3 transition-colors btn-h-sm"
        @click="emit('resetDelays')"
      >
        恢復原訂（保留鎖定）
      </button>
    </div>

    <FlightTimelineEvent v-if="outboundFlight" :event="outboundFlight" />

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

      <button
        v-if="idx > 0 && !readonly && planningMode"
        type="button"
        class="mx-auto flex items-center gap-1 rounded-full border border-[#D7E1E8] bg-white px-2.5 py-0.5 text-[11px] font-medium leading-5 text-[#7B91A1] transition-colors hover:border-[#4A6B5D] hover:text-[#385347]"
        :aria-label="`在第 ${idx} 站和第 ${idx + 1} 站之間加一站`"
        @click="emit('openAdd', idx)"
      >
        ＋ 插入景點
      </button>

      <PlannerStopCard
        :place="row.place"
        :idx="idx"
        :readonly="readonly"
        :planning-mode="planningMode"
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
        @open="emit('openStop', $event)"
        @open-placeholder="emit('openPlaceholder')"
        @open-ticket="emit('openTicket', $event)"
        @dragstart="(i, e) => emit('dragstart', i, e)"
        @dragover="(i, e) => emit('dragover', i, e)"
        @drop="emit('drop', $event)"
        @dragend="emit('dragend')"
      />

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
        :has-pass="row.segmentHasPass"
        :readonly="readonly"
        :accounting-suffix="row.segmentAccountingSuffix"
        :ticket-label="row.segmentTicketLabel"
        :naver-url="row.naverUrl"
        @open="emit('openSegment', $event)"
        @select-mode="(i, mode) => emit('selectSegmentMode', i, mode)"
      />
    </div>

    <button
      v-if="!readonly && planningMode"
      type="button"
      class="flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#9DB8A8] bg-[#E3ECE6]/50 px-4 py-3.5 text-sm font-semibold text-[#385347] transition-colors hover:border-[#4A6B5D] hover:bg-[#E3ECE6]"
      @click="emit('openAdd', rows.length)"
    >
      ＋ 加景點
    </button>

    <!-- 回程機場等待只在這裡講一次：幾點到、幾點飛、中間等多久；等太久就建議晚出發 -->
    <div
      v-if="lastAirportWait"
      class="ml-[18px] sm:ml-[20px] pl-3 border-l-2 border-[#4A6B5D] py-1.5 text-[12px] leading-relaxed"
    >
      <p class="text-[#385347]">✈ {{ lastAirportWait.text }}</p>
      <p v-if="lastAirportWait.suggestionText" :class="lastAirportWait.risky ? 'font-semibold text-[#B84A27]' : 'text-[#7B91A1]'">
        {{ lastAirportWait.suggestionText }}
      </p>
    </div>

    <FlightTimelineEvent v-if="returnFlight" :event="returnFlight" />

    <!-- 最後一天若缺少回程機場，提供一鍵補上返程機場按鈕 -->
    <div
      v-if="!readonly && missingAirportName"
      class="border border-dashed border-[#C9D6DF] bg-[#F4F7F9] px-4 py-3 flex items-center justify-between gap-3 text-xs"
    >
      <span class="text-[#5D7485]">
        最後一天尚未安排前往 <strong>{{ missingAirportName }}</strong>
      </span>
      <button
        type="button"
        class="shrink-0 border border-[#4A6B5D] bg-white hover:bg-[#4A6B5D] text-[#4A6B5D] hover:text-[#F4F7F9] font-medium px-3 transition-colors btn-h-sm"
        @click="emit('appendAirport')"
      >
        + 補上回程機場
      </button>
    </div>
  </div>
</template>
