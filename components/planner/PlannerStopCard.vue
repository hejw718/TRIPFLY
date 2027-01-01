<script setup lang="ts">
import PencilIcon from "~/components/ui/PencilIcon.vue";
import AppIcon from "~/components/ui/AppIcon.vue";
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import PlaceMapLink from "~/components/ui/PlaceMapLink.vue";
import { formatDurationZh } from "~/utils/routeMath";
import { stopCategoryIcon } from "~/utils/stopNoteSections";
import { stopSummaryForDisplay } from "~/utils/routeTextImport";
import { noteLines as toNoteLines, tipLines } from "~/utils/tipLines";
import type { Place, PlaceTicketInfo } from "~/types/travel";

const props = defineProps<{
  place: Place;
  idx: number;
  readonly: boolean;
  dragging: boolean;
  highlighted: boolean;
  isPlaceholder: boolean;
  isMeal: boolean;
  isHotel: boolean;
  delayedStop?: { delayAddedMin: number; isLocked?: boolean } | null;
  startLabel?: string;
  endLabel?: string;
  mealLabel?: string | null;
  mealOverrideNone: boolean;
  ticket?: PlaceTicketInfo;
  ticketTag?: string | null;
  ticketPassId?: string;
  displayName: string;
  note?: string;
  countryHint?: string | null;
  closedDayWarning?: string | null;
  ticketUrl?: string | null;
  stayLabel: string;
  /** 這站還沒定位（座標是假的） */
  unlocated?: boolean;
  /** 前面有沒定位的站：那段路程沒算進時間，這站的時間只是大概 */
  timeUncertain?: boolean;
}>();

// 拖曳只給桌機：手機改走「排順序」面板，同一件事只留一種做法。
const isWide = useIsWide();
defineEmits<{
  open: [idx: number];
  "open-placeholder": [];
  "open-ticket": [passId?: string];
  dragstart: [idx: number, event: DragEvent];
  dragover: [idx: number, event: DragEvent];
  drop: [idx: number];
  dragend: [];
  relocate: [idx: number];
}>();
// 備註顯示：交通段已寫移動方式，備註裡重複的「移動：…」拿掉；一句一行
const noteLines = computed(() => toNoteLines(props.note))
</script>

<template>
<div
  :id="`planner-stop-${idx}`"
  :draggable="!readonly && isWide"
  class="paper-panel relative px-3 py-2 sm:px-4 transition-all duration-150 scroll-mt-28"
  :class="[
    !readonly
      ? 'cursor-grab active:cursor-grabbing hover:border-[#3D2C24]'
      : '',
    dragging ? 'opacity-40 scale-[0.99] border-dashed border-[#4A6B5D]' : '',
    highlighted
      ? 'border-[#4A6B5D] bg-[#DCEFE0]'
      : '',
    isPlaceholder
      ? 'border-dashed border-[#A89C90] bg-[#FAF8F3]/70'
      : isMeal
      ? 'bg-[#FAF8F3]'
      : isHotel
        ? 'bg-[#DCEFE0]'
        : '',
  ]"
  @dragstart="$emit('dragstart', idx, $event)"
  @dragover.prevent="$emit('dragover', idx, $event)"
  @drop.prevent="$emit('drop', idx)"
  @dragend="$emit('dragend')"
>
  <div class="flex items-center gap-2 sm:gap-3">
    <div class="flex items-start gap-2 sm:gap-3 flex-1 min-w-0">
      <!-- 六點拖曳把手 SVG（僅桌機行前規劃模式顯示，手機由 ↑↓ 快捷排序更順手） -->
      <div
        v-if="!readonly"
        class="hidden sm:block pt-1 text-[#A89C90] shrink-0"
        aria-hidden="true"
      >
        <svg
          width="12"
          height="16"
          viewBox="0 0 12 16"
          fill="currentColor"
        >
          <circle cx="3" cy="3" r="1.2" />
          <circle cx="9" cy="3" r="1.2" />
          <circle cx="3" cy="8" r="1.2" />
          <circle cx="9" cy="8" r="1.2" />
          <circle cx="3" cy="13" r="1.2" />
          <circle cx="9" cy="13" r="1.2" />
        </svg>
      </div>

      <span
        class="text-mini font-mono-num shrink-0 pt-0.5 font-semibold text-[#4A6B5D] w-6"
      >
        {{ String(idx + 1).padStart(2, "0") }}
      </span>

      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap pr-14">
          <span
            v-if="delayedStop"
            class="text-desc font-mono-num font-semibold rounded-lg px-2 py-0.5 border"
            :class="[
              delayedStop.delayAddedMin > 0
                ? 'bg-[#FDF2EC] border-[#C97355]/60 text-[#B85D3B]'
                : 'bg-[#F6F1E7] border-[#E5DDD0] text-[#3D2C24]',
              timeUncertain ? 'border-dashed' : '',
            ]"
          >
            {{ timeUncertain ? "約 " : "" }}{{ startLabel }} –
            {{ endLabel }}
          </span>
          <!-- 停留時間緊跟在時間區間旁邊：不用自己減，也看得出這段時間是待在這裡 -->
          <span v-if="delayedStop && stayLabel" class="text-desc font-mono-num text-[#736862]">{{ stayLabel }}</span>
          <span
            v-if="delayedStop?.isLocked"
            class="badge badge-success badge-pill badge-sm inline-flex items-center gap-1"
          >
            <AppIcon name="lock" :size="12" />固定
          </span>
          <!-- 餐別標籤可點改：手動選的固定不被時間覆蓋 -->
          <span v-if="mealLabel || (!readonly && mealOverrideNone)" class="relative inline-flex">
            <button
              v-if="!readonly"
              type="button"
              class="text-mini rounded-full border px-2 py-0.5 font-medium transition-colors"
              :class="mealLabel ? 'border-[#C97355]/50 bg-[#FDF6F3] text-[#9A3E20] hover:bg-[#FBE9E1]' : 'border-dashed border-[#CFC3B1] text-[#A89C90] hover:text-[#736862]'"
              :aria-label="`餐別標籤：${mealLabel || '無'}，點按修改`"
              @click.stop="$emit('open', idx)"
            >
              <span class="inline-flex items-center gap-1"><AppIcon v-if="mealLabel" :name="stopCategoryIcon({ mealLabel })" :size="12" />{{ mealLabel || "＋餐別" }}</span>
            </button>
            <span
              v-else
              class="text-mini rounded-full border border-[#C97355]/50 bg-[#FDF6F3] text-[#9A3E20] px-2 py-0.5 font-medium inline-flex items-center gap-1"
            ><AppIcon :name="stopCategoryIcon({ mealLabel })" :size="12" />{{ mealLabel }}</span>
          </span>
          <span
            v-else-if="isHotel"
            class="text-mini font-mono-num rounded-full bg-[#DCEFE0] text-[#4A6B5D] px-2.5 py-0.5 font-bold"
          >
            住宿
          </span>
          <span
            v-if="ticket?.purchased"
            class="text-mini font-mono-num rounded-full bg-[#DCEFE0] text-[#4A6B5D] px-2.5 py-0.5 font-bold"
          >
            ✓ {{ ticket?.entryTime ? `已預約 ${ticket?.entryTime}` : "已購票" }}
          </span>
          <button
            v-if="ticket?.movedFromDay"
            type="button"
            class="text-mini rounded-full border border-[#C97355]/50 bg-[#FDF6F3] px-2 py-0.5 font-medium text-[#9A3E20] hover:bg-[#FBE9E1]"
            data-testid="ticket-moved-chip"
            @click.stop="$emit('open', idx)"
          >
            原訂 D{{ ticket.movedFromDay }}・記得改日期
          </button>
          <button
            v-if="ticketTag"
            type="button"
            class="text-mini rounded-full border px-2 py-0.5 font-medium transition-colors"
            :class="ticketTag?.startsWith('已含於') ? 'border-[#4A6B5D]/40 bg-[#DCEFE0] text-[#4A6B5D] hover:bg-[#D5E4DA]' : 'border-[#C97355]/50 bg-[#FDF6F3] text-[#9A3E20] hover:bg-[#FBE9E1]'"
            @click.stop="$emit('open-ticket', ticketPassId)"
          >
            {{ ticketTag }}
          </button>
          <h3
            class="text-card w-full min-w-0 max-w-full break-words font-bold text-[#3D2C24] cursor-pointer"
            @click="isPlaceholder ? $emit('open-placeholder') : $emit('open', idx)"
          >
            {{ displayName }}
          </h3>
          <!-- 暫定住宿也要露出備註：抵達日的「先到住宿寄放行李」說明這 30 分鐘在做什麼 -->
          <div v-if="isPlaceholder && noteLines.length" class="text-desc w-full text-[#736862]"><p v-for="(line, i) in noteLines" :key="i">{{ line }}</p></div>
          <!-- 佔位飯店：直接給「填入飯店」按鈕，不再寫「點此填入」叫人去點站名 -->
          <template v-if="isPlaceholder">
            <button v-if="!readonly" type="button" class="btn-line btn-h-sm px-3.5" data-testid="placeholder-hotel-fill" @click="$emit('open-placeholder')">填入飯店</button>
          </template>
          <!-- 沒定位：跟摘要條同一個說法、同一個按鈕，不再顯示另一套「尚未定位，補貼…」 -->
          <p v-else-if="unlocated" class="text-desc w-full text-[#736862]" data-testid="stop-unlocated">
            還沒定位<template v-if="!readonly">・<button type="button" class="font-semibold text-[#4A6B5D] underline underline-offset-4" @click.stop="$emit('relocate', idx)">去補定位</button></template>
          </p>
          <!-- 備註優先於簡介：回程機場卡要講報到、樂園卡講午餐園內，不要沿用去程入境文案 -->
          <div v-else-if="noteLines.length" class="text-desc w-full text-[#736862]"><p v-for="(line, i) in noteLines" :key="i">{{ line }}</p></div>
          <p v-else-if="place.summary && !place.summary.includes('座標暫設') && !place.summary.includes('口袋地點')" class="text-desc w-full text-[#736862]">{{ stopSummaryForDisplay(place.summary) }}</p>
          <div v-if="place.tips" class="text-desc w-full text-[#7A4A12]"><p v-for="(line, i) in tipLines(place.tips)" :key="i" class="flex items-start gap-1.5"><AppIcon name="warning" :size="14" class="mt-[0.2em]" /><span>{{ line }}</span></p></div>
          <a
            v-if="place.bookingUrl"
            :href="place.bookingUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="text-desc inline-flex items-center gap-1 rounded-full border border-[#B84A27] px-2.5 py-0.5 font-medium text-[#B84A27]"
            @click.stop
          >官方訂位 <ExternalIcon /></a>
          <!-- 「住宿附近找吃的」晚餐卡不是真的店，不給地圖連結；
               還沒定位的站座標是暫借前一站的，連結會開到錯的地方（找店的連結放在「去補定位」面板裡） -->
          <PlaceMapLink
            v-if="!isPlaceholder && !unlocated && !place.id.startsWith('meal-')"
            :name="place.name"
            :country="place.country"
            :lat="place.lat"
            :lng="place.lng"
            :local-name="place.localName"
            :local-address="place.localAddress"
            :country-hint="countryHint"
          />
          <span
            v-if="closedDayWarning"
            class="text-desc bg-[#FDF6F3] border border-[#B84A27]/40 px-1.5 py-0.5 font-semibold text-[#B84A27]"
          >
            {{ closedDayWarning }}
          </span>
          <a
            v-if="ticket?.purchased && ticketUrl"
            :href="ticketUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 bg-[#4A6B5D] hover:bg-[#3A574B] text-[#FAF8F3] font-medium px-2 transition-colors btn-h-sm"
          >
            開啟票券 <ExternalIcon />
          </a>
        </div>

        <p
          v-if="delayedStop && delayedStop.delayAddedMin > 0"
          class="text-desc mt-0.5 font-mono-num font-semibold text-[#B85D3B]"
        >
          比原訂晚 {{ formatDurationZh(delayedStop.delayAddedMin) }}
        </p>

        <!-- 站點附加資訊（例：近郊一日遊的跟團比價），由時間軸外層決定放哪一站 -->
        <slot />
      </div>
    </div>
    <!-- 編輯一律用 PencilIcon（跟交通段同一個圖示），不再寫「✏️ 調整」 -->
    <button v-if="!readonly" type="button" aria-label="調整" class="btn-icon-sm absolute right-1 top-1 z-10 text-card text-[#736862] transition-colors hover:bg-[#F2EFE9] hover:text-[#3D2C24]" @click="$emit('open', idx)"><PencilIcon :size="16" /></button>
  </div>
</div>
</template>
