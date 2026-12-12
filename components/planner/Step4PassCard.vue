<script setup lang="ts">
import AffiliateCompareButtons from "~/components/ui/AffiliateCompareButtons.vue";
import type { TicketTrialRow } from "~/utils/ticketTrial";
import { passBuyWhere } from "~/utils/passBuyWhere";
import OwnedPassSourceForm from "~/components/planner/OwnedPassSourceForm.vue";

// Step 4 票券卡：建議天數與版本標籤在上方，涵蓋明細預設收合，
// 保留三家比價與「我已購買此券」勾選（與隨身票券夾連動）。
const props = defineProps<{
  row: TicketTrialRow;
  owned: boolean;
  readonly?: boolean;
  expanded: boolean;
  compareLinks: Array<{ provider: string; url: string }>;
  ownedSource?: string;
  ownedLink?: string;
  /** 緊湊清單樣式（必備行前工具區） */
  compact?: boolean;
}>();

defineEmits<{
  "toggle-owned": [];
  "toggle-detail": [];
  "compare-click": [provider: string];
  "update-source": [value: string];
  "update-link": [value: string];
}>();

const statusBadge = computed(() => {
  if (props.owned) return "已購買";
  switch (props.row.status) {
    case "primary":
      return "主力推薦";
    case "alternative":
      return "替代方案（擇一購買）";
    case "overlap":
      return "與已購票券重疊";
    case "not-worth":
      return "單買就好";
    default:
      return props.row.verdictTone === "worth"
        ? "建議買"
        : props.row.verdictTone === "close"
          ? "接近回本"
          : null;
  }
});
</script>

<template>
  <div
    class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4"
    :class="[compact ? 'py-3' : 'py-4', row.status === 'overlap' ? 'opacity-70' : '']"
  >
    <div class="min-w-0 space-y-1.5">
      <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span
          v-if="row.suggestedDaysLabel"
          class="bg-[#4A6B5D] px-2 py-0.5 font-semibold text-white"
        >{{ row.suggestedDaysLabel }}</span>
        <span
          v-if="row.versionLabel"
          class="border border-[#D7E1E8] bg-[#E6EEF3] px-2 py-0.5 font-medium text-[#4A6B5D]"
        >{{ row.versionLabel }}</span>
        <span v-if="statusBadge" class="font-semibold text-[#B84A27]">{{ statusBadge }}</span>
      </div>
      <h4 class="break-words text-sm font-bold text-[#1E3240] sm:text-base">{{ row.pass.name }}</h4>
      <p class="font-mono-num text-xs font-semibold text-[#1E3240]">{{ row.pass.priceText }}</p>
      <p class="text-xs leading-relaxed text-[#5D7485]">{{ row.verdict }}</p>

      <template v-if="row.coveredCount > 0">
        <button
          type="button"
          class="block text-left text-xs font-medium text-[#4A6B5D] underline-offset-2 hover:underline"
          :aria-expanded="expanded"
          @click="$emit('toggle-detail')"
        >
          涵蓋 {{ row.coveredCount }} {{ row.coveredStops.length > 0 ? "站" : "段移動" }}・{{ expanded ? "收合明細 ▴" : "點擊查看明細 ▾" }}
        </button>
        <div
          v-if="expanded"
          class="rounded-xl bg-[#F4F7F9] px-3 py-2 text-[11px] leading-relaxed text-[#5D7485]"
        >
          <p v-if="row.coveredStops.length > 0">
            {{ row.coveredStops.map((stop) => `D${stop.dayNumber} ${stop.name}`).join("・") }}
          </p>
          <p v-else>
            {{ row.coveredSegments.map((segment) => `D${segment.dayNumber} ${segment.fromName} → ${segment.toName}`).join("；") }}
          </p>
        </div>
      </template>

      <div v-if="!readonly" class="pt-1">
      <button
        type="button"
        class="inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors"
        :class="owned ? 'border-[#4A6B5D] bg-[#E3ECE6] text-[#385347]' : 'border-[#C9D6DF] bg-white text-[#1E3240] hover:border-[#4A6B5D]'"
        @click="$emit('toggle-owned')"
      >
        {{ owned ? "✓ 已購買" : "我已購買" }}
      </button>
      </div>
      <OwnedPassSourceForm
        v-if="owned && !readonly"
        :source="ownedSource"
        :link="ownedLink"
        @update-source="$emit('update-source', $event)"
        @update-link="$emit('update-link', $event)"
      />
    </div>
    <div v-if="row.status !== 'overlap' && !owned" class="flex shrink-0 flex-col items-start gap-2 sm:items-end">
      <AffiliateCompareButtons
        v-if="row.status !== 'overlap' && !owned && compareLinks.length > 0"
        class="w-full sm:w-64"
        label="三家比價看看"
        :links="compareLinks"
        @click="$emit('compare-click', $event)"
      />
      <p
        v-else-if="row.status !== 'overlap' && !owned"
        class="w-full rounded-lg bg-[#EEF3F6] px-3 py-1.5 text-[11.5px] leading-relaxed text-[#5D7485] sm:w-64"
      >
        <span class="text-[#7B91A1]">哪裡買</span><br />{{ passBuyWhere(row.pass.name) }}
      </p>
    </div>
  </div>
</template>
