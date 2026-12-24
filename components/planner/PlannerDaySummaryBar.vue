<script setup lang="ts">
// 順路／移動單行摘要條：拉車提醒併入同一條，預設收合，詳情點開才看。
// 從 pages/planner/[id].vue 拆出，行為不變。
import { formatDurationZh } from "~/utils/routeMath";
import type { PlannerDayCost } from "~/utils/dayBudget";

defineProps<{
  stopCount: number;
  overfull: boolean;
  /** 排太滿時這天結束的時間 */
  dayEndLabel: string;
  score: number;
  travelWarning: string;
  summary: { travelMinutes: number; totalKm: number | string; gapMinutes: number; stayHours: number | string };
  /** 可以開「調整今日」選單 */
  canAdjust: boolean;
  /** 下方有更順順序建議卡 */
  hasRouteSuggestion: boolean;
  /** 已排站點的花費估算（每人） */
  dayCost?: PlannerDayCost;
  /** 整趟已排站點估算（每人） */
  tripCostTwd?: number;
}>();
const twd = (n: number) => `NT$ ${n.toLocaleString()}`;

const emit = defineEmits<{
  adjust: [];
}>();

const showDetail = defineModel<boolean>("showDetail", { required: true });
</script>

<template>
<div class="text-desc paper-panel px-3.5 py-2">
  <div class="flex items-center gap-2">
    <p class="min-w-0 flex-1 truncate text-[#566C7C]">
      <template v-if="stopCount >= 2">
        <template v-if="overfull">
          <span class="font-semibold text-[#B84A27]">⚠️ 排太滿（至 {{ dayEndLabel }}）</span>
          <span aria-hidden="true">・</span>移動 {{ formatDurationZh(summary.travelMinutes) }} ({{ summary.totalKm }}km)
        </template>
        <template v-else>
          <span class="font-semibold" :class="score >= 85 ? 'text-[#4A6B5D]' : score >= 65 ? 'text-[#B45309]' : 'text-[#B84A27]'">順路 {{ score }} 分</span>
          <span aria-hidden="true">・</span>移動 {{ formatDurationZh(summary.travelMinutes) }} ({{ summary.totalKm }}km)<template v-if="travelWarning"><span aria-hidden="true">・</span><span class="font-medium text-[#B45309]">⚠️ {{ travelWarning }}</span></template>
        </template>
      </template>
      <template v-else>再加 1 站就能計算順路程度</template>
    </p>
    <button
      v-if="canAdjust"
      type="button"
      class="text-desc shrink-0 rounded-full border border-[#4A6B5D]/40 px-2.5 py-1 font-medium text-[#4A6B5D] hover:bg-[#E3ECE6]"
      @click="emit('adjust')"
    >
      調整今日
    </button>
    <button
      type="button"
      class="text-desc shrink-0 font-medium text-[#4A6B5D] underline-offset-2 hover:underline"
      :aria-expanded="showDetail"
      @click="showDetail = !showDetail"
    >
      詳情 {{ showDetail ? "▴" : "▾" }}
    </button>
  </div>
  <div v-if="showDetail" class="text-desc mt-2 space-y-1 border-t border-[#E6EEF3] pt-2 text-[#566C7C]">
    <p>移動總計 {{ formatDurationZh(summary.travelMinutes) }}（{{ summary.totalKm }} km）<template v-if="summary.gapMinutes > 0">，中間空出 {{ formatDurationZh(summary.gapMinutes) }}</template></p>
    <p>當日停留 {{ summary.stayHours }} 小時（不含住宿過夜／等飛機）</p>
    <div v-if="dayCost && (dayCost.totalTwd > 0 || dayCost.unpricedCount > 0)" data-testid="day-cost">
      <p>
        <template v-if="dayCost.totalTwd > 0">今天門票和餐廳約 <span class="font-mono-num whitespace-nowrap font-semibold text-[#1E3240]">{{ twd(dayCost.totalTwd) }} / 人</span></template>
        <template v-else>這天的站還沒有價格資料</template>
      </p>
      <p v-if="dayCost.items.length" class="text-mini">
        {{ [...dayCost.items].sort((x, y) => y.amountTwd - x.amountTwd).slice(0, 3).map((i) => `${i.name} ${twd(i.amountTwd)}`).join("、") }}<template v-if="dayCost.items.length > 3"> 等 {{ dayCost.items.length }} 站</template>
      </p>
      <p v-if="tripCostTwd && tripCostTwd > dayCost.totalTwd">整趟目前約 <span class="font-mono-num whitespace-nowrap">{{ twd(tripCostTwd) }} / 人</span></p>
      <p class="text-mini">
        每人粗估，只算排進行程的站，不含交通、住宿、機票<template v-if="dayCost.unpricedCount > 0">；另有 {{ dayCost.unpricedCount }} 站沒有價格資料，沒算進去</template>
      </p>
    </div>
    <p v-if="hasRouteSuggestion">
      下方有更順的順序建議，可點「套用更順順序」一鍵調整。
    </p>
    <p v-else-if="summary.travelMinutes >= 180">
      本日拉車時間較長，可考慮把遠距離景點移到不同天。
    </p>
  </div>
</div>
</template>
