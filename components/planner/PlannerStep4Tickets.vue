<script setup lang="ts">
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
// 第 4 步票券區：「主力跨城交通（擇一）」與「票券與 eSIM」（補漏票券、單點門票、
// eSIM、租車等必備工具、未回本票券）。從 pages/planner/[id].vue 拆出，畫面與行為不變；
// 哪張券放哪一區由頁面算好傳入，已購買／來源／憑證網址的修改透過事件交回頁面。
import AffiliateCompareButtons from "~/components/ui/AffiliateCompareButtons.vue";
import Step4PassCard from "~/components/planner/Step4PassCard.vue";
import { directTicketLinksFor } from "~/config/affiliates";
import type { EsimOfferGroup } from "~/utils/esimOffers";
import type { PersonalTicket } from "~/utils/personalTickets";
import { shortPassName } from "~/utils/ticketBinding";
import type { SingleTicketItem, TicketTrialRow } from "~/utils/ticketTrial";

const props = defineProps<{
  cityId: string;
  readonly: boolean;
  primaryRows: TicketTrialRow[];
  alternativeRows: TicketTrialRow[];
  supplementRows: TicketTrialRow[];
  essentialRows: TicketTrialRow[];
  notWorthRows: TicketTrialRow[];
  singleTickets: SingleTicketItem[];
  esimGroups: EsimOfferGroup[];
  ownedPassIds: string[];
  personalTickets: Record<string, PersonalTicket>;
  expandedIds: Set<string>;
}>();

const emit = defineEmits<{
  toggleOwned: [passId: string];
  updateSource: [passId: string, value: string];
  updateLink: [passId: string, value: string];
  toggleDetail: [passId: string];
}>();

const showAlternativePasses = defineModel<boolean>("showAlternativePasses", { required: true });
const showNotWorthPasses = defineModel<boolean>("showNotWorthPasses", { required: true });

const { trackEvent } = useAnalytics();

function compareLinks(name: string) {
  return directTicketLinksFor(name, `planner_ticket_${props.cityId}`);
}

function track(offerId: string, provider: string) {
  trackEvent("click_affiliate", { offer_id: offerId, provider, source_page: `planner_step4:${props.cityId}` });
}
</script>

<template>
  <!-- 兩個區塊直接排在第 4 步的 space-y 版面裡，不另外包一層 -->
<!-- 主力跨城交通（擇一）：最省的展開，替代方案折疊一行 -->
<section
  v-if="primaryRows.length > 0 || alternativeRows.length > 0"
  class="paper-panel p-5 sm:p-6 space-y-3"
>
  <div class="border-b border-[#DDD3C4] pb-3">
    <h3 class="text-section font-bold text-[#3D2C24]">主力跨城交通（擇一）</h3>
    <p class="text-desc text-[#736862] mt-1">{{ alternativeRows.length > 0 ? "跨城移動靠這一張就夠，另一種搭法不用重複買" : "跨城移動靠這一張就夠" }}</p>
  </div>
  <div class="divide-y divide-[#DDD3C4]">
    <Step4PassCard
      v-for="row in primaryRows"
      :key="`step4-primary-${row.pass.id}`"
      :row="row"
      :owned="ownedPassIds.includes(row.pass.id)"
      :readonly="readonly"
      :expanded="expandedIds.has(row.pass.id)"
      :compare-links="compareLinks(row.pass.name)"
      :owned-source="personalTickets[row.pass.id]?.source || ''"
      :owned-link="personalTickets[row.pass.id]?.link || ''"
      @toggle-owned="emit('toggleOwned', row.pass.id)"
      @update-source="emit('updateSource', row.pass.id, $event)"
      @update-link="emit('updateLink', row.pass.id, $event)"
      @toggle-detail="emit('toggleDetail', row.pass.id)"
      @compare-click="track(row.pass.id, $event)"
    />
  </div>
  <template v-if="alternativeRows.length > 0">
    <button
      type="button"
      class="text-desc w-full text-left font-medium text-[#4A6B5D] underline-offset-2 hover:underline"
      :aria-expanded="showAlternativePasses"
      @click="showAlternativePasses = !showAlternativePasses"
    >
      改搭另一種？查看{{ alternativeRows.map((row) => shortPassName(row.pass)).join("、") }}比較 <ChevronIcon :open="showAlternativePasses" />
    </button>
    <div v-if="showAlternativePasses" class="divide-y divide-[#DDD3C4]">
      <Step4PassCard
        v-for="row in alternativeRows"
        :key="`step4-alt-${row.pass.id}`"
        :row="row"
        :owned="ownedPassIds.includes(row.pass.id)"
        :readonly="readonly"
        :expanded="expandedIds.has(row.pass.id)"
        :compare-links="compareLinks(row.pass.name)"
        :owned-source="personalTickets[row.pass.id]?.source || ''"
        :owned-link="personalTickets[row.pass.id]?.link || ''"
        @toggle-owned="emit('toggleOwned', row.pass.id)"
        @update-source="emit('updateSource', row.pass.id, $event)"
        @update-link="emit('updateLink', row.pass.id, $event)"
        @toggle-detail="emit('toggleDetail', row.pass.id)"
        @compare-click="track(row.pass.id, $event)"
      />
    </div>
  </template>
</section>

<!-- 票券與 eSIM：主力交通沒涵蓋的單日／補漏票券，加上 eSIM、租車等出發前要備好的；未回本收合在底部 -->
<section
  v-if="supplementRows.length > 0 || singleTickets.length > 0 || notWorthRows.length > 0 || esimGroups.length > 0 || essentialRows.length > 0"
  class="paper-panel p-5 sm:p-6 space-y-3"
>
  <!-- 分頁已經寫「票券與 eSIM」：上面沒有主力交通卡時不再重複標題，只留說明 -->
  <div class="border-b border-[#DDD3C4] pb-3">
    <h3 v-if="primaryRows.length > 0 || alternativeRows.length > 0" class="text-section font-bold text-[#3D2C24] mb-1">其他票券與 eSIM</h3>
    <p class="text-desc text-[#736862]">主力交通沒涵蓋的門票、車票，還有 eSIM、租車這類出發前要先訂的</p>
  </div>
  <div class="divide-y divide-[#DDD3C4]">
    <Step4PassCard
      v-for="row in supplementRows"
      :key="`step4-supplement-${row.pass.id}`"
      :row="row"
      :owned="ownedPassIds.includes(row.pass.id)"
      :readonly="readonly"
      :expanded="expandedIds.has(row.pass.id)"
      :compare-links="compareLinks(row.pass.name)"
      :owned-source="personalTickets[row.pass.id]?.source || ''"
      :owned-link="personalTickets[row.pass.id]?.link || ''"
      @toggle-owned="emit('toggleOwned', row.pass.id)"
      @update-source="emit('updateSource', row.pass.id, $event)"
      @update-link="emit('updateLink', row.pass.id, $event)"
      @toggle-detail="emit('toggleDetail', row.pass.id)"
      @compare-click="track(row.pass.id, $event)"
    />
    <div
      v-for="item in singleTickets"
      :key="`step4-single-${item.key}`"
      class="py-4 flex flex-col gap-3"
    >
      <div class="space-y-1.5 min-w-0">
        <div class="text-desc flex flex-wrap items-center gap-2">
          <span class="font-mono-num rounded-full bg-[#DCEFE0] px-2.5 py-0.5 font-bold text-[#3D2C24]">{{ item.dayNumbers.map((d) => `D${d}`).join("、") }}</span>
          <span class="text-[#B84A27] font-semibold">單點門票</span>
          <span v-if="item.purchased" class="rounded-full bg-[#233034] px-2 py-0.5 font-semibold text-[#FAF8F3]">已購票</span>
        </div>
        <h4 class="text-card font-bold text-[#3D2C24] break-words">{{ item.name }}門票</h4>
        <p class="text-desc text-[#736862]">只限這個景點入場，其他站點不包含。</p>
      </div>
      <div class="flex w-full flex-col items-start gap-2 sm:max-w-sm">
        <span v-if="item.estimateTwd" class="text-card font-mono-num font-semibold text-[#3D2C24]">約 NT${{ item.estimateTwd.toLocaleString() }}</span>
        <AffiliateCompareButtons
          v-if="!item.purchased"
          class="w-full"
          label="三家比價看看"
          :links="compareLinks(`${item.name}門票`)"
          @click="track(`single-${item.key}`, $event)"
        />
      </div>
    </div>
    <div
      v-for="group in esimGroups"
      :key="`step4-esim-${group.country}`"
      class="py-3 flex flex-col gap-3"
    >
      <div class="space-y-1 min-w-0">
        <div class="text-desc flex flex-wrap items-center gap-2">
          <span class="font-mono-num rounded-full bg-[#DCEFE0] px-2.5 py-0.5 font-bold text-[#3D2C24]">eSIM</span>
          <span class="text-[#B84A27] font-semibold">出發前先買</span>
        </div>
        <h4 class="text-card font-bold text-[#3D2C24]">{{ group.country }} eSIM</h4>
        <p class="text-desc text-[#736862]">手機掃 QR Code 就能開通，不用換實體卡；買之前先確認手機支援 eSIM。</p>
      </div>
      <AffiliateCompareButtons
        class="w-full sm:max-w-sm"
        label="三家比價看看"
        :links="group.links"
        @click="track(`esim-${group.country}`, $event)"
      />
    </div>
    <Step4PassCard
      v-for="row in essentialRows"
      :key="`step4-essential-${row.pass.id}`"
      compact
      :row="row"
      :owned="ownedPassIds.includes(row.pass.id)"
      :readonly="readonly"
      :expanded="expandedIds.has(row.pass.id)"
      :compare-links="compareLinks(row.pass.name)"
      :owned-source="personalTickets[row.pass.id]?.source || ''"
      :owned-link="personalTickets[row.pass.id]?.link || ''"
      @toggle-owned="emit('toggleOwned', row.pass.id)"
      @update-source="emit('updateSource', row.pass.id, $event)"
      @update-link="emit('updateLink', row.pass.id, $event)"
      @toggle-detail="emit('toggleDetail', row.pass.id)"
      @compare-click="track(row.pass.id, $event)"
    />
  </div>
  <template v-if="notWorthRows.length > 0">
    <button
      type="button"
      class="text-desc w-full text-left font-medium text-[#736862] underline-offset-2 hover:underline"
      :aria-expanded="showNotWorthPasses"
      @click="showNotWorthPasses = !showNotWorthPasses"
    >
      其他未回本票券（{{ notWorthRows.length }} 張，單買就好）<ChevronIcon :open="showNotWorthPasses" />
    </button>
    <div v-if="showNotWorthPasses" class="divide-y divide-[#DDD3C4]">
      <Step4PassCard
        v-for="row in notWorthRows"
        :key="`step4-notworth-${row.pass.id}`"
        :row="row"
        :owned="ownedPassIds.includes(row.pass.id)"
        :readonly="readonly"
        :expanded="expandedIds.has(row.pass.id)"
        :compare-links="compareLinks(row.pass.name)"
        :owned-source="personalTickets[row.pass.id]?.source || ''"
        :owned-link="personalTickets[row.pass.id]?.link || ''"
        @toggle-owned="emit('toggleOwned', row.pass.id)"
        @update-source="emit('updateSource', row.pass.id, $event)"
        @update-link="emit('updateLink', row.pass.id, $event)"
        @toggle-detail="emit('toggleDetail', row.pass.id)"
        @compare-click="track(row.pass.id, $event)"
      />
    </div>
  </template>
</section>
</template>
