<script setup lang="ts">
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import AppIcon from "~/components/ui/AppIcon.vue";
// 順路／移動單行摘要條：拉車提醒併入同一條，預設收合，詳情點開才看。
// 從 pages/planner/[id].vue 拆出，行為不變。
import { computed } from "vue";
import { formatDurationZh } from "~/utils/routeMath";
import type { PlannerDayCost } from "~/utils/dayBudget";

const props = defineProps<{
  stopCount: number;
  overfull: boolean;
  /** 排太滿時這天結束的時間 */
  dayEndLabel: string;
  score: number;
  travelWarning: string;
  summary: { travelMinutes: number; totalKm: number | string; gapMinutes: number; stayHours: number | string };
  /** 可以開「調整今日」選單 */
  canAdjust: boolean;
  /** 這天還沒定位的站數：大於 0 時不打順路分數，改提示先補定位 */
  unlocatedCount?: number;
  /** 已排站點的花費估算（每人） */
  dayCost?: PlannerDayCost;
  /** 整趟已排站點估算（每人） */
  tripCostTwd?: number;
}>();
const twd = (n: number) => `NT$ ${n.toLocaleString()}`;
// 「另 2 站、1 段交通」：站和交通段都沒價格時合成一行
const unpricedText = computed(() => {
  const parts: string[] = [];
  if (props.dayCost?.unpricedCount) parts.push(`${props.dayCost.unpricedCount} 站`);
  if (props.dayCost?.transport?.unpricedCount) parts.push(`${props.dayCost.transport.unpricedCount} 段交通`);
  return parts.join("、");
});

const emit = defineEmits<{
  adjust: [];
  /** 跳到第一個還沒定位的站、打開補定位 */
  locate: [];
}>();

const showDetail = defineModel<boolean>("showDetail", { required: true });
</script>

<template>
<div class="text-desc rounded-2xl bg-[#F2EFE9] px-4 py-2.5">
  <div class="flex items-center gap-2">
    <p class="min-w-0 flex-1 truncate text-[#3D2C24]">
      <template v-if="stopCount >= 2">
        <template v-if="overfull">
          <span class="font-bold text-[#B84A27]"><AppIcon name="warning" :size="14" /> 排太滿（至 {{ dayEndLabel }}）</span>
          <span aria-hidden="true">・</span>移動 {{ formatDurationZh(summary.travelMinutes) }} ({{ summary.totalKm }}km)
        </template>
        <template v-else-if="unlocatedCount">
          <!-- 先說狀況、再給動作：以前「先補定位」做成標籤樣子，看不出能點 -->
          {{ unlocatedCount }} 站還沒定位<span class="hidden sm:inline">，順路分數先不算</span><span aria-hidden="true">・</span><button
            type="button"
            class="font-semibold text-[#4A6B5D] underline underline-offset-2 hover:text-[#3D2C24]"
            @click="emit('locate')"
          >去補定位</button>
        </template>
        <template v-else>
          <span
            class="inline-flex items-center rounded-full px-2 py-0.5 text-mini font-bold"
            :class="score >= 85 ? 'bg-[#DCEFE0] text-[#4A6B5D]' : score >= 65 ? 'bg-[#F5E6C4] text-[#3D2C24]' : 'bg-[#FDE8E6] text-[#B84A27]'"
          >順路 {{ score }} 分</span>
          <span aria-hidden="true">・</span>移動 {{ formatDurationZh(summary.travelMinutes) }} ({{ summary.totalKm }}km)<template v-if="travelWarning"><span aria-hidden="true">・</span><span class="font-medium text-[#B45309]"><AppIcon name="warning" :size="14" /> {{ travelWarning }}</span></template>
        </template>
      </template>
      <template v-else>再加 1 站就能計算順路程度</template>
    </p>
    <button
      v-if="canAdjust"
      type="button"
      class="btn-subtle btn-h-sm"
      @click="emit('adjust')"
    >
      調整今日
    </button>
    <!-- 展開今天的移動、停留與花費：跟全站一樣只用下拉箭頭，不寫「詳情」 -->
    <button
      type="button"
      class="btn-icon-sm shrink-0 text-[#736862] transition-colors hover:bg-white hover:text-[#3D2C24]"
      :aria-expanded="showDetail"
      :aria-label="showDetail ? '收起今天的移動、停留與花費' : '看今天的移動、停留與花費'"
      @click="showDetail = !showDetail"
    >
      <ChevronIcon :open="showDetail" />
    </button>
  </div>
  <!-- 合併顯示的當日注意事項（打烊、趕飛機、末班車等） -->
  <slot name="alerts" />
  <!-- 詳情：像收據一樣一行一項，左邊項目、右邊數值靠右對齊，全部同一個字級 -->
  <div v-if="showDetail" class="text-desc mt-2 space-y-2 border-t border-[#EDE6DA] pt-2 text-[#736862]">
    <dl class="space-y-1">
      <div class="flex justify-between gap-4"><dt>移動</dt><dd class="font-mono-num text-[#3D2C24]">{{ formatDurationZh(summary.travelMinutes) }}・{{ summary.totalKm }} km</dd></div>
      <div v-if="summary.gapMinutes > 0" class="flex justify-between gap-4"><dt>空檔</dt><dd class="font-mono-num text-[#3D2C24]">{{ formatDurationZh(summary.gapMinutes) }}</dd></div>
      <div class="flex justify-between gap-4"><dt>停留<span class="text-[#736862]">（不含過夜、等飛機）</span></dt><dd class="font-mono-num text-[#3D2C24]">{{ summary.stayHours }} 小時</dd></div>
    </dl>
    <!-- 花費收據：每站一行，虛線下合計與整趟 -->
    <div v-if="dayCost && (dayCost.totalTwd > 0 || unpricedText)" class="rounded-xl border border-[#EDE6DA] bg-white px-3 py-2" data-testid="day-cost">
      <p class="text-[#3D2C24]">花費估算（每人）</p>
      <ul class="mt-1 space-y-0.5">
        <li v-for="(item, i) in dayCost.items" :key="i" class="flex justify-between gap-4">
          <span class="min-w-0 truncate">{{ item.name }}</span>
          <span class="font-mono-num shrink-0">{{ twd(item.amountTwd) }}</span>
        </li>
        <li v-if="dayCost.transport && dayCost.transport.legCount > 0" class="flex justify-between gap-4" data-testid="day-cost-transport">
          <span class="min-w-0 truncate">交通 {{ dayCost.transport.legCount }} 段</span>
          <span class="font-mono-num shrink-0">{{ twd(dayCost.transport.amountTwd) }}</span>
        </li>
        <li v-if="unpricedText" class="flex justify-between gap-4">
          <span>另 {{ unpricedText }}沒有價格資料</span><span class="shrink-0">—</span>
        </li>
      </ul>
      <div class="mt-1.5 space-y-0.5 border-t border-dashed border-[#CFC3B1] pt-1.5 text-[#3D2C24]">
        <!-- 一筆價格都沒有時不寫「約 NT$ 0」：看起來像今天免費 -->
        <p class="flex justify-between gap-4 font-semibold"><span>今天合計</span><span v-if="dayCost.totalTwd > 0" class="font-mono-num">約 {{ twd(dayCost.totalTwd) }}</span><span v-else class="font-normal text-[#736862]">還算不出來</span></p>
        <p v-if="tripCostTwd && tripCostTwd > dayCost.totalTwd" class="flex justify-between gap-4"><span>整趟目前</span><span class="font-mono-num">約 {{ twd(tripCostTwd) }}</span></p>
      </div>
      <p class="mt-1.5">{{ dayCost.transport ? "門票、餐廳加上車資粗估，不含住宿、機票" : "只算門票和餐廳，不含交通、住宿、機票" }}</p>
    </div>
    <!-- 有更順順序時推薦卡就在正下方、按鈕在卡上，這裡不再寫「可點套用」 -->
    <p v-if="summary.travelMinutes >= 180">
      本日拉車時間較長，可考慮把遠距離景點移到不同天。
    </p>
  </div>
</div>
</template>
