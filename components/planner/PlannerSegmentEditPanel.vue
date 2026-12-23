<script setup lang="ts">
// 「編輯交通段」抽屜內容：交通方式、移動分鐘、空檔、導航、插入、套票標記。
// 從 pages/planner/[id].vue 拆出；資料修改都透過事件交回頁面處理。
import ExternalIcon from "~/components/ui/ExternalIcon.vue";
import type { ItineraryPassItem, SegmentOverride } from "~/types/travel";
import { formatDurationZh } from "~/utils/routeMath";
import type { ResolvedSegmentDisplay } from "~/utils/segmentDisplay";

defineProps<{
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
</script>

<template>
  <div class="space-y-5">
    <p class="text-desc text-[#566C7C]">{{ segment?.plainText || `約 ${formatDurationZh(segment?.minutes || 0)}・${segment?.distanceKm.toFixed(1)} 公里` }}</p>
    <div>
      <p class="text-card mb-2 font-bold text-[#1E3240]">交通方式</p>
      <div class="flex flex-wrap gap-2">
        <button v-for="opt in [{value:'walk',label:'步行'},{value:'transit',label:'大眾運輸'},{value:'taxi',label:'計程車'},{value:'car',label:'自駕'}] as const" :key="opt.value" type="button"
          class="text-desc rounded-full border px-3.5 py-2 transition-colors"
          :class="segment?.displayMode === opt.value ? 'border-[#4A6B5D] bg-[#E3ECE6] font-semibold text-[#385347]' : 'border-[#D7E1E8] bg-white text-[#566C7C]'"
          @click="emit('setMode', opt.value)">{{ opt.label }}</button>
        <button type="button" class="text-desc rounded-full border border-[#D7E1E8] bg-white px-3.5 py-2 text-[#566C7C]" @click="emit('setMode', undefined)">跟隨全天</button>
      </div>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <label class="block"><span class="text-label mb-1 block text-[#566C7C]">移動分鐘（留空自動）</span>
        <input :value="override.minutes ?? ''" type="number" min="0" max="300" placeholder="自動" class="input input-sm w-full text-center font-mono-num" @change="emit('updateOverride', { minutes: ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value) })" /></label>
      <label class="block"><span class="text-label mb-1 block text-[#566C7C]">中間留空檔（分鐘）</span>
        <input :value="override.bufferMinutes ?? ''" type="number" min="0" max="360" placeholder="0" class="input input-sm w-full text-center font-mono-num" @change="emit('updateOverride', { bufferMinutes: ($event.target as HTMLInputElement).value === '' ? undefined : Number(($event.target as HTMLInputElement).value) })" /></label>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <span class="text-desc text-[#566C7C]">空檔快加</span>
      <button v-for="preset in [15, 30, 60]" :key="`sheet-buf-${preset}`" type="button" class="text-desc rounded-full border border-[#D7E1E8] bg-white px-3 py-2 text-[#566C7C]" @click="emit('updateOverride', { bufferMinutes: (override.bufferMinutes || 0) + preset })">+{{ preset }} 分</button>
    </div>
    <div class="grid grid-cols-2 gap-2">
      <a v-if="naverUrl" :href="naverUrl" target="_blank" rel="noopener noreferrer" class="text-desc inline-flex items-center justify-center border border-[#4A6B5D]/40 bg-white px-3 py-2.5 font-medium text-[#4A6B5D]">Naver Map 導航 <ExternalIcon /></a>
      <button type="button" class="text-desc inline-flex items-center justify-center border border-[#D7E1E8] bg-white px-3 py-2.5 font-medium text-[#566C7C]" @click="emit('insertAfter')">＋ 在此插入</button>
      <span v-if="pass" class="text-desc col-span-2 flex min-h-[44px] items-center gap-2 rounded-lg border border-[#4A6B5D]/40 bg-[#E3ECE6] px-3 font-medium text-[#4A6B5D]">
        <span class="min-w-0 flex-1 break-words">套票：{{ pass?.name.split("（")[0] }}</span>
        <a v-if="passUrl" :href="passUrl!" target="_blank" rel="noopener noreferrer sponsored" class="shrink-0 underline underline-offset-2">購票 <ExternalIcon /></a>
        <button type="button" class="btn-h-sm btn-icon-sm text-[#566C7C]" aria-label="移除此段套票標記" @click="emit('setPass', null)">×</button>
      </span>
      <button v-else-if="hasCityPasses" type="button" class="text-desc col-span-2 inline-flex items-center justify-center border border-dashed border-[#C9D6DF] bg-white px-3 py-2.5 text-[#566C7C]" @click="emit('togglePicker')">{{ pickerOpen ? "取消選擇" : "+ 此段使用套票" }}</button>
      <button v-if="segment?.distanceKm === 0 && segment?.minutes === 0" type="button" class="text-desc col-span-2 inline-flex items-center justify-center border border-[#D7E1E8] bg-white px-3 py-2.5 font-medium text-[#4A6B5D]" @click="emit('relocateNext')">補 Google Maps 連結</button>
    </div>
    <div v-if="pickerOpen" class="flex flex-wrap gap-1.5 rounded-xl bg-[#F4F7F9] px-3 py-3">
      <span v-if="eligiblePasses.length === 0" class="text-desc text-[#566C7C]">這段沒有適用的票券，單程買票就好。</span>
      <button v-for="pass in eligiblePasses" :key="`sheet-pick-${pass.id}`" type="button" class="text-desc inline-flex items-center rounded-full border border-[#D7E1E8] bg-white px-3 text-[#1E3240] btn-h-md" @click="emit('setPass', pass.id)">{{ pass.name.split("（")[0] }}<span class="text-desc font-mono-num text-[#B84A27] ml-1">{{ pass.priceText }}</span></button>
    </div>
    <div class="flex flex-wrap gap-2 border-t border-[#E6EEF3] pt-4">
      <button v-if="segment?.hasOverride" type="button" class="text-desc rounded-full border border-[#E8CFC4] px-3.5 py-2 text-[#B84A27]" @click="emit('updateOverride', { mode: undefined, minutes: undefined, bufferMinutes: undefined, bufferLabel: undefined })">恢復自動</button>
    </div>
  </div>
</template>
