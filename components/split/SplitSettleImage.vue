<script setup lang="ts">
// 結算圖：把「誰給誰多少、每個人付了／分了多少、每天花多少」畫成一張收據風的圖，手機直接分享到 LINE。
import { computed, ref } from "vue";
import { deliverPng, renderElementToPng } from "~/utils/exportTripImage";
import { settleUp, splitBalances, splitTotalTwd, type SplitBook } from "~/utils/splitBill";
import { groupExpensesByDate } from "~/utils/splitViews";

const props = defineProps<{ book: SplitBook }>();

const twd = (n: number) => `NT$ ${Math.round(n).toLocaleString()}`;
const transfers = computed(() => settleUp(props.book));
const balances = computed(() => splitBalances(props.book).filter((b) => b.paidTwd || b.shareTwd));
const days = computed(() => [...groupExpensesByDate(props.book)].reverse().filter((g) => g.date));
const dateRange = computed(() => {
  const list = days.value;
  if (!list.length) return "";
  const short = (label: string) => label.replace(/（.）$/, "");
  return list.length === 1 ? list[0].label : `${short(list[0].label)}–${short(list[list.length - 1].label)}`;
});
const isMulti = computed(() => props.book.localCode !== "TWD");

const cardRef = ref<HTMLElement | null>(null);
const busy = ref(false);
const message = ref("");
const previewUrl = ref("");

async function generate() {
  if (!cardRef.value) return;
  busy.value = true;
  message.value = "";
  previewUrl.value = "";
  try {
    const fileName = `${props.book.title || "旅行分帳"}-結算.png`.replace(/[\\/:*?"<>|]/g, "");
    const { blob, dataUrl } = await renderElementToPng(cardRef.value, fileName, { width: 390, scale: 2, backgroundColor: "#FFFFFF" });
    const result = await deliverPng(blob, dataUrl, fileName, `${props.book.title} 分帳結算`);
    if (result === "shared") message.value = "已開啟分享選單，可以直接傳到 LINE。";
    else if (result === "downloaded") message.value = "結算圖已下載。";
    else {
      previewUrl.value = dataUrl;
      message.value = "長按下面的圖片，就能存到相簿或轉傳 LINE。";
    }
  } catch {
    message.value = "結算圖產生失敗，再按一次試試。";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
<div class="space-y-2">
  <button type="button" class="btn btn-pill btn-sm btn-h-sm font-medium" :disabled="busy" data-testid="split-settle-image" @click="generate">
    {{ busy ? "產生中…" : "產生結算圖傳給朋友" }}
  </button>
  <p v-if="message" class="text-desc text-[#566C7C]" role="status">{{ message }}</p>
  <img v-if="previewUrl" :src="previewUrl" alt="分帳結算圖" class="w-full max-w-[390px] rounded-xl border border-[#E6EEF3]" />

  <!-- 截圖用的卡片：放在畫面外，不影響版面 -->
  <div class="pointer-events-none fixed left-[-10000px] top-0" aria-hidden="true">
    <div ref="cardRef" class="w-[390px] bg-white px-7 py-8 text-[#1E3240]" data-testid="split-settle-card">
      <p class="text-mini tracking-[0.2em] text-[#566C7C]">旅行分帳結算</p>
      <p class="text-page mt-1 font-bold leading-snug">{{ book.title }}</p>
      <p class="text-desc mt-1 text-[#566C7C]">{{ dateRange }}<template v-if="dateRange">・</template>{{ book.expenses.length }} 筆</p>
      <p class="mt-3 flex items-baseline justify-between">
        <span class="text-body text-[#566C7C]">總共花了</span>
        <span class="font-mono-num text-section font-bold">{{ twd(splitTotalTwd(book)) }}</span>
      </p>

      <div class="my-4 border-t border-dashed border-[#C9D5DD]"></div>
      <p class="text-label font-bold">怎麼還錢</p>
      <ul v-if="transfers.length" class="mt-2 space-y-1.5">
        <li v-for="(t, i) in transfers" :key="i" class="text-body flex items-baseline justify-between gap-3">
          <span><span class="font-bold">{{ t.fromName }}</span> 給 <span class="font-bold">{{ t.toName }}</span></span>
          <span class="font-mono-num font-bold">{{ twd(t.amountTwd) }}</span>
        </li>
      </ul>
      <p v-else class="text-body mt-2 text-[#566C7C]">大家都打平了，不用轉帳。</p>

      <div class="my-4 border-t border-dashed border-[#C9D5DD]"></div>
      <p class="text-label flex justify-between font-bold"><span>每個人</span><span class="text-desc font-normal text-[#566C7C]">先付／該分</span></p>
      <ul class="mt-2 space-y-1">
        <li v-for="b in balances" :key="b.memberId" class="text-body flex items-baseline justify-between gap-3">
          <span class="min-w-0 truncate">{{ b.name }}</span>
          <span class="font-mono-num shrink-0 text-desc text-[#3C5464]">{{ twd(b.paidTwd) }}／{{ twd(b.shareTwd) }}</span>
        </li>
      </ul>

      <template v-if="days.length > 1">
        <div class="my-4 border-t border-dashed border-[#C9D5DD]"></div>
        <p class="text-label font-bold">每天</p>
        <ul class="mt-2 space-y-1">
          <li v-for="g in days" :key="g.date" class="text-desc flex justify-between gap-3 text-[#3C5464]">
            <span>{{ g.label }}・{{ g.expenses.length }} 筆</span>
            <span class="font-mono-num">{{ twd(g.totalTwd) }}</span>
          </li>
        </ul>
      </template>

      <div class="my-4 border-t border-dashed border-[#C9D5DD]"></div>
      <p v-if="isMulti" class="text-mini text-[#566C7C]">以 1 {{ book.localLabel }} = {{ book.rateToTwd }} 台幣換算</p>
      <p class="text-mini mt-1 text-[#566C7C]">直直走 SmoothWay・旅行分帳</p>
    </div>
  </div>
</div>
</template>
