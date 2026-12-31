<script setup lang="ts">
import CloseIcon from "~/components/ui/CloseIcon.vue";
// 「編輯交通段」抽屜內容：交通方式、移動分鐘、空檔、導航、插入、套票標記。
// 從 pages/planner/[id].vue 拆出；資料修改都透過事件交回頁面處理。
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import type { ItineraryPassItem, SegmentOverride } from "~/types/travel";
import { computed } from "vue";
import { formatDurationZh } from "~/utils/routeMath";
import type { ResolvedSegmentDisplay } from "~/utils/segmentDisplay";

const props = defineProps<{
  segment: ResolvedSegmentDisplay | null;
  override: SegmentOverride;
  naverUrl: string;
  pass?: ItineraryPassItem;
  passUrl: string | null;
  hasCityPasses: boolean;
  pickerOpen: boolean;
  eligiblePasses: ItineraryPassItem[];
}>();

const emit = defineEmits<{
  setMode: [mode: SegmentOverride["mode"] | undefined];
  updateOverride: [patch: Partial<SegmentOverride>];
  insertAfter: [];
  setPass: [passId: string | null];
  togglePicker: [];
  relocateNext: [];
}>();

// 標題已寫「A → B」：只有「從 A 自駕到 B」這種沒多講什麼的句子就不重複，改寫時間與距離；
// 大眾運輸寫到哪一線、哪站下車時才把那句留著
const GENERIC_PLAIN_RE = /^從「[^」]*」(?:步行|搭計程車|自駕|開車|搭大眾運輸)到「[^」]*」$/;
const totalsText = computed(() => {
  const seg = props.segment;
  if (!seg || seg.unlocated) return "";
  return `${seg.isVerified ? "" : "約 "}${formatDurationZh(seg.minutes || 0)}・${seg.distanceKm.toFixed(1)} 公里`;
});
const detailText = computed(() => {
  const plain = props.segment?.plainText || "";
  if (props.segment?.unlocated) return "有站還沒定位，這段路程算不出來。";
  return GENERIC_PLAIN_RE.test(plain) ? "" : plain;
});
</script>

<template>
  <div class="space-y-5">
    <div v-if="totalsText || detailText" class="space-y-0.5">
      <p v-if="totalsText" class="text-body font-mono-num font-semibold text-[#3D2C24]">{{ totalsText }}</p>
      <p v-if="detailText" class="text-desc text-[#736862]">{{ detailText }}</p>
    </div>
    <div>
      <p class="text-card mb-2 font-bold text-[#3D2C24]">交通方式</p>
      <div class="flex flex-wrap gap-2">
        <button v-for="opt in [{value:'walk',label:'步行'},{value:'transit',label:'大眾運輸'},{value:'taxi',label:'計程車'},{value:'car',label:'自駕'}] as const" :key="opt.value" type="button"
          class="chip-filter"
          :class="segment?.displayMode === opt.value ? 'chip-filter-active' : ''"
          :aria-pressed="segment?.displayMode === opt.value"
          @click="emit('setMode', opt.value)">{{ opt.label }}</button>
        <button type="button" class="chip-filter" :disabled="!override.mode" @click="emit('setMode', undefined)">跟隨全天</button>
      </div>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <label class="block"><span class="text-desc mb-1 block text-[#736862]">移動分鐘（留空自動）</span>
        <input :value="override.minutes ?? ''" type="number" min="0" max="300" placeholder="自動" class="input input-sm w-full text-center font-mono-num" @change="emit('updateOverride', { minutes: ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value) })" /></label>
      <label class="block"><span class="text-desc mb-1 block text-[#736862]">中間留空檔（分鐘）</span>
        <input :value="override.bufferMinutes ?? ''" type="number" min="0" max="360" placeholder="0" class="input input-sm w-full text-center font-mono-num" @change="emit('updateOverride', { bufferMinutes: ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value) })" /></label>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <span class="text-desc text-[#736862]">空檔快加</span>
      <button v-for="preset in [15, 30, 60]" :key="`sheet-buf-${preset}`" type="button" class="chip-filter" @click="emit('updateOverride', { bufferMinutes: (override.bufferMinutes || 0) + preset })">＋{{ preset }} 分</button>
    </div>
    <!-- 動作按鈕一律膠囊（btn-subtle btn-h-md），不再有直角框、虛線框混在一起 -->
    <div class="flex flex-col gap-2">
      <a v-if="naverUrl" :href="naverUrl" target="_blank" rel="noopener noreferrer" class="btn-subtle btn-h-md w-full text-[#4A6B5D]">Naver Map 導航 <ExternalIcon /></a>
      <button type="button" class="btn-subtle btn-h-md w-full" @click="emit('insertAfter')">＋ 在這段中間加一站</button>
      <span v-if="pass" class="text-desc flex min-h-[44px] items-center gap-2 rounded-lg border border-[#4A6B5D]/40 bg-[#DCEFE0] px-3 font-medium text-[#4A6B5D]">
        <span class="min-w-0 flex-1 break-words">套票：{{ pass?.name.split("（")[0] }}</span>
        <a v-if="passUrl" :href="passUrl!" target="_blank" rel="noopener noreferrer sponsored" class="shrink-0 underline underline-offset-2">購票 <ExternalIcon /></a>
        <button type="button" class="btn-icon-sm btn-remove" aria-label="移除此段套票標記" @click="emit('setPass', null)"><CloseIcon /></button>
      </span>
      <button v-else-if="hasCityPasses" type="button" class="btn-subtle btn-h-md w-full" :aria-expanded="pickerOpen" @click="emit('togglePicker')">{{ pickerOpen ? "取消選擇" : "＋ 這段用套票" }}</button>
      <button v-if="segment?.unlocated" type="button" class="btn-ink btn-h-md w-full" @click="emit('relocateNext')">去補定位</button>
    </div>
    <div v-if="pickerOpen" class="flex flex-wrap gap-1.5 rounded-xl bg-[#FAF8F3] px-3 py-3">
      <span v-if="eligiblePasses.length === 0" class="text-desc text-[#736862]">這段沒有適用的票券，單程買票就好。</span>
      <button v-for="pass in eligiblePasses" :key="`sheet-pick-${pass.id}`" type="button" class="text-desc inline-flex items-center rounded-full border border-[#DDD3C4] bg-white px-3 text-[#3D2C24] btn-h-md" @click="emit('setPass', pass.id)">{{ pass.name.split("（")[0] }}<span class="text-desc font-mono-num text-[#B84A27] ml-1">{{ pass.priceText }}</span></button>
    </div>
    <!-- 沒改過就不畫這條分隔線（以前會留一條空線在最底下） -->
    <div v-if="segment?.hasOverride" class="flex flex-wrap gap-2 border-t border-[#EDE6DA] pt-4">
      <button type="button" class="btn-h-sm rounded-full border border-[#E8CFC4] px-3.5 text-[#B84A27]" @click="emit('updateOverride', { mode: undefined, minutes: undefined, bufferMinutes: undefined, bufferLabel: undefined })">恢復自動</button>
    </div>
  </div>
</template>
