<script setup lang="ts">
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import CloseIcon from "~/components/ui/CloseIcon.vue";
import BottomSheet from "~/components/ui/BottomSheet.vue";
const OwnedPassSourceForm = defineAsyncComponent(() => import("~/components/planner/OwnedPassSourceForm.vue"));
import AffiliateCompareButtons from "~/components/ui/AffiliateCompareButtons.vue";
import type { buildTicketTrial } from "~/utils/ticketTrial";
import type { DirectTicketLink } from "~/config/affiliates";
import { passOwnedLabel, passOwnedWord } from "~/utils/ticketBinding";

type TicketTrial = ReturnType<typeof buildTicketTrial>;
type TicketTrialRow = TicketTrial["rows"][number];

defineProps<{
  open: boolean;
  trial: TicketTrial;
  focusPassId: string | null;
  expandedPassDetailIds: Set<string>;
  readonly: boolean;
  passMarkedDayNumbers: (passId: string) => number[];
  /** 「排入 D2-D3 使用」按鈕文字：要看目前天數與行程長度，由規劃器提供 */
  passRangeButtonLabel: (row: TicketTrialRow) => string;
  isPassOwned: (passId: string) => boolean;
  getOwnedPassSource: (passId: string) => string;
  getOwnedPassLink: (passId: string) => string;
  ticketCompareLinks: (name: string) => DirectTicketLink[];
}>();
defineEmits<{
  close: [];
  "toggle-detail": [passId: string];
  "toggle-range": [row: TicketTrialRow];
  "toggle-owned": [passId: string];
  "update-source": [passId: string, value: string];
  "update-link": [passId: string, value: string];
  "track-affiliate": [offerId: string, provider: string];
}>();
</script>

<template>
<BottomSheet  :open="open" label="票券試算" panel-class="flex max-h-[86dvh] flex-col overflow-hidden sm:max-w-lg" @close="$emit('close')">
    <div class="flex items-center gap-2 px-5 pt-5 pb-3">
      <div class="flex-1 min-w-0">
        <h2 class="text-section font-editorial font-bold text-[#3D2C24]">票券試算</h2>
        <p class="text-desc text-[#736862] mt-0.5">依你排好的行程交通試算，看看哪張券划算。</p>
      </div>
      <button type="button" aria-label="關閉" class="btn-icon-md btn-close shrink-0" @click="$emit('close')"><CloseIcon :size="18" /></button>
    </div>
    <div data-scroll-lock-allow class="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 pb-6">
      <p v-if="trial.rows.length === 0" class="text-desc text-[#736862]">
        這個目的地還沒有周遊券資料，付費景點單買門票就好。
      </p>
      <div
        v-for="row in trial.rows"
        :id="`ticket-trial-${row.pass.id}`"
        :key="`trial-${row.pass.id}`"
        class="rounded-2xl border p-4 space-y-2.5 transition-colors"
        :class="focusPassId === row.pass.id ? 'border-[#4A6B5D] bg-[#DCEFE0]/50 ring-2 ring-[#4A6B5D]/40' : 'border-[#DDD3C4] bg-white'"
      >
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div class="min-w-0">
            <p class="text-card font-bold text-[#3D2C24] break-words">{{ row.pass.name }}</p>
            <p class="text-desc font-mono-num text-[#736862] mt-0.5">{{ row.suggestedDaysLabel ? row.pass.priceText : `${row.pass.useDays} · ${row.pass.priceText}` }}</p>
          </div>
          <span
            class="text-mini shrink-0 rounded-full px-2 py-0.5 font-semibold"
            :class="row.verdictTone === 'worth' && row.status !== 'overlap' ? 'bg-[#4A6B5D] text-white' : row.verdictTone === 'close' ? 'bg-[#FDF6F3] border border-[#C97355]/50 text-[#9A3E20]' : 'bg-[#F2EDE4] text-[#736862]'"
          >{{ isPassOwned(row.pass.id) ? passOwnedWord(row.kind) : row.status === 'overlap' ? '與已購重疊' : row.status === 'alternative' ? '替代方案' : row.verdictTone === 'worth' ? '建議買' : row.verdictTone === 'close' ? '接近回本' : row.verdictTone === 'single' ? '單買就好' : '這趟用不到' }}</span>
        </div>
        <div v-if="row.suggestedDaysLabel || row.versionLabel" class="text-desc flex flex-wrap items-center gap-1.5">
          <span v-if="row.suggestedDaysLabel" class="bg-[#4A6B5D] px-2 py-0.5 font-semibold text-white">{{ row.suggestedDaysLabel }}</span>
          <span v-if="row.versionLabel" class="border border-[#DDD3C4] bg-[#EDE6DA] px-2 py-0.5 font-medium text-[#4A6B5D]">{{ row.versionLabel }}</span>
        </div>
        <p class="text-desc text-[#54473F]">{{ row.verdict }}</p>
        <button
          v-if="row.coveredCount > 0"
          type="button"
          class="text-desc inline-flex items-center gap-1 font-medium text-[#4A6B5D] underline-offset-2 hover:underline"
          :aria-expanded="expandedPassDetailIds.has(row.pass.id)"
          @click="$emit('toggle-detail', row.pass.id)"
        >涵蓋 {{ row.coveredCount }} {{ row.coveredStops.length > 0 ? '站' : '段移動' }}<ChevronIcon :open="expandedPassDetailIds.has(row.pass.id)" /></button>
        <div v-if="expandedPassDetailIds.has(row.pass.id) && row.coveredStops.length > 0" class="text-desc rounded-xl bg-[#FAF8F3] px-3 py-2 text-[#736862]">
          <p>{{ row.coveredStops.map((stop) => `D${stop.dayNumber} ${stop.name}`).join('・') }}</p>
        </div>
        <div v-if="expandedPassDetailIds.has(row.pass.id) && row.coveredSegments.length > 0" class="text-desc rounded-xl bg-[#FAF8F3] px-3 py-2 text-[#736862]">
          <p>{{ row.coveredSegments.map((segment) => `D${segment.dayNumber} ${segment.fromName} → ${segment.toName}`).join('；') }}</p>
        </div>
        <div v-if="!readonly" class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="text-desc rounded-full border px-3 font-medium transition-colors btn-h-sm"
            :class="passMarkedDayNumbers(row.pass.id).length > 0 ? 'border-[#4A6B5D] bg-[#DCEFE0] text-[#385347]' : 'border-[#CFC3B1] bg-white text-[#3D2C24] hover:border-[#4A6B5D]'"
            @click="$emit('toggle-range', row)"
          >{{ passRangeButtonLabel(row) }}</button>
          <button
            type="button"
            class="text-desc rounded-full border px-3 font-medium transition-colors btn-h-sm"
            :class="isPassOwned(row.pass.id) ? 'border-[#4A6B5D] bg-[#DCEFE0] text-[#385347]' : 'border-[#CFC3B1] bg-white text-[#3D2C24] hover:border-[#4A6B5D]'"
            @click="$emit('toggle-owned', row.pass.id)"
            :aria-pressed="isPassOwned(row.pass.id)"
          >{{ passOwnedLabel(row.kind, isPassOwned(row.pass.id)) }}</button>
        </div>
        <OwnedPassSourceForm
          v-if="isPassOwned(row.pass.id) && !readonly"
          :source="getOwnedPassSource(row.pass.id)"
          :link="getOwnedPassLink(row.pass.id)"
          @update-source="$emit('update-source', row.pass.id, $event)"
          @update-link="$emit('update-link', row.pass.id, $event)"
        />
        <AffiliateCompareButtons
          v-if="!isPassOwned(row.pass.id) && ticketCompareLinks(row.pass.name).length > 0"
          label="三家比價看看"
          :links="ticketCompareLinks(row.pass.name)"
          @click="$emit('track-affiliate', row.pass.id, $event)"
        />
        <p v-else-if="!isPassOwned(row.pass.id)" class="text-desc rounded-lg bg-[#F2EDE4] px-3 py-1.5 text-[#736862]">
          <span class="text-[#736862]">哪裡買</span><br />{{ passBuyWhere(row.pass.name) }}
        </p>
      </div>

      <div v-if="trial.singleTickets.length > 0" class="space-y-2">
        <h3 class="text-card font-bold text-[#3D2C24]">單買門票</h3>
        <p class="text-desc text-[#736862]">沒被周遊券涵蓋的付費景點，逐站買就好。</p>
        <div
          v-for="item in trial.singleTickets"
          :key="`trial-single-${item.key}`"
          class="rounded-2xl border border-[#DDD3C4] bg-white p-4 space-y-2"
        >
          <div class="flex flex-wrap items-start justify-between gap-2">
            <p class="text-card min-w-0 font-bold text-[#3D2C24] break-words">{{ item.name }}門票</p>
            <span v-if="item.purchased" class="text-mini shrink-0 rounded-full bg-[#4A6B5D] px-2 py-0.5 font-semibold text-white">已購票</span>
            <span v-else-if="item.estimateTwd" class="text-desc shrink-0 font-mono-num text-[#736862]">約 NT${{ item.estimateTwd.toLocaleString() }}</span>
          </div>
          <p class="text-desc text-[#736862]">{{ item.dayNumbers.map((d) => `D${d}`).join('、') }} 會用到</p>
          <AffiliateCompareButtons
            v-if="!item.purchased"
            label="三家比價看看"
            :links="ticketCompareLinks(`${item.name}門票`)"
            @click="$emit('track-affiliate', `single-${item.key}`, $event)"
          />
        </div>
      </div>
      <p class="text-desc text-[#736862]">單買金額為粗估，實際票價與涵蓋範圍以官方與售票頁為準。</p>
    </div>
</BottomSheet>
</template>
