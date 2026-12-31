<script setup lang="ts">
import LoadingSpinner from "~/components/ui/LoadingSpinner.vue";
import { onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps<{
  dayNumber: number;
  dateLabel?: string;
  stopCount: number;
  hasStops: boolean;
  ticketTrialCount: number;
  /** 全程自駕／計程車時隱藏票券試算入口 */
  showTicketTrial?: boolean;
  hasDay: boolean;
  startTime: string;
  readonly: boolean;
  meetupText?: string;
  transportMode?: string;
  /** 當日小標（公開頁大標題）；空字串＝用預設產生 */
  dayTitle?: string;
  /** 依喜好自動排出來的行程：標題列給「換一組」 */
  canRegenerate?: boolean;
  regenerating?: boolean;
  /** 有別天的交通方式跟這天不一樣：選單給「每天都用這個」 */
  canApplyModeToAll?: boolean;
}>();
const emit = defineEmits<{
  "open-ticket-sheet": [];
  "duplicate-day": [];
  "add-day": [];
  "open-meetup": [];
  "update:transportMode": [value: string];
  "update:dayTitle": [value: string];
  /** 輸入框離開時：清空就換回自動標題 */
  "commit-day-title": [];
  regenerate: [];
  "apply-mode-to-all": [value: string];
}>();

const MODES = [
  { id: "transit", label: "大眾運輸" },
  { id: "car", label: "自駕" },
  { id: "taxi", label: "計程車" },
];

// 交通方式、複製今天不常改：收進「⋯」選單；不是大眾運輸時按鈕上直接寫出來
const menuOpen = ref(false);
const menuRoot = ref<HTMLElement | null>(null);
function onDocumentClick(event: MouseEvent) {
  if (menuOpen.value && menuRoot.value && !menuRoot.value.contains(event.target as Node)) menuOpen.value = false;
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") menuOpen.value = false;
}
onMounted(() => {
  document.addEventListener("click", onDocumentClick);
  document.addEventListener("keydown", onKeydown);
});
onBeforeUnmount(() => {
  document.removeEventListener("click", onDocumentClick);
  document.removeEventListener("keydown", onKeydown);
});
function pickMode(id: string) {
  emit("update:transportMode", id);
}
function applyModeToAll() {
  menuOpen.value = false;
  emit("apply-mode-to-all", props.transportMode || "transit");
}
function duplicate() {
  menuOpen.value = false;
  emit("duplicate-day");
}
const nonDefaultModeLabel = () =>
  props.transportMode && props.transportMode !== "transit" ? MODES.find((m) => m.id === props.transportMode)?.label : "";
</script>

<template>
<div class="w-full min-w-0 max-w-full px-1 py-2 space-y-1.5 scroll-mt-32">
  <!-- 第 1 行：D1 日期＋可改小標＋右側「⋯」選單 -->
  <div class="flex w-full min-w-0 items-center gap-2">
    <span class="text-mini sm:text-label whitespace-nowrap rounded-full bg-[#233034] px-2.5 py-0.5 font-mono-num font-black text-[#FAF8F3]">D{{ dayNumber }}</span>
    <span v-if="dateLabel" class="text-mini sm:text-desc whitespace-nowrap font-semibold text-[#3D2C24]">{{ dateLabel }}</span>
    <span class="text-desc hidden whitespace-nowrap text-[#736862] sm:inline">{{ stopCount }} 站</span>
    <input
      v-if="hasDay"
      :value="dayTitle || ''"
      :disabled="readonly"
      maxlength="50"
      data-testid="day-title-input"
      aria-label="這天的小標（依景點自動命名，可以改）"
      placeholder="加景點後自動命名"
      title="依當天景點自動命名；想自己取就直接改，清空會回到自動"
      class="text-desc sm:text-body h-8 min-w-0 flex-1 truncate rounded-none border-b border-transparent bg-transparent pl-1.5 pr-6 font-medium text-[#3D2C24] outline-none placeholder:font-normal placeholder:text-[#736862] hover:border-[#DDD3C4] focus:border-[#4A6B5D] focus:bg-white disabled:opacity-100"
      @input="$emit('update:dayTitle', ($event.target as HTMLInputElement).value)"
      @change="$emit('commit-day-title')"
    >
    <span v-if="hasDay && !readonly" class="-ml-7 pointer-events-none text-mini text-[#A89C90]" aria-hidden="true">✎</span>
    <span v-else class="min-w-0 flex-1"></span>

    <span v-if="hasDay" ref="menuRoot" class="relative inline-flex shrink-0">
      <button
        type="button"
        class="text-desc inline-flex h-8 min-w-8 items-center justify-center gap-1 whitespace-nowrap px-1 text-[#736862] transition-colors hover:text-[#4A6B5D]"
        aria-haspopup="menu"
        :aria-expanded="menuOpen"
        :aria-label="`這天的更多設定（交通方式${nonDefaultModeLabel() ? `：${nonDefaultModeLabel()}` : ''}、複製今天）`"
        data-testid="day-more-menu"
        @click.stop="menuOpen = !menuOpen"
      >
        <span v-if="nonDefaultModeLabel()" class="text-mini">{{ nonDefaultModeLabel() }}</span>
        <span aria-hidden="true">⋯</span>
      </button>
      <span
        v-if="menuOpen"
        role="menu"
        class="absolute right-0 top-full z-40 mt-1 block w-[15rem] rounded-xl border border-[#DDD3C4] bg-white p-2 shadow-xl"
      >
        <span class="text-mini block px-1 pb-1 text-[#736862]">這天的主要移動方式</span>
        <span class="flex h-[38px] items-center gap-0.5 rounded-full border border-[#DDD3C4] bg-[#FAF8F3] p-0.5" role="group" aria-label="這天的主要移動方式">
          <button v-for="m in MODES" :key="m.id" type="button" :disabled="readonly"
            class="text-desc h-full min-w-0 flex-1 whitespace-nowrap rounded-full px-2 transition-colors"
            :class="transportMode === m.id ? 'bg-[#233034] text-white' : 'text-[#736862] enabled:hover:text-[#3D2C24]'"
            :aria-pressed="transportMode === m.id"
            @click="pickMode(m.id)">{{ m.label }}</button>
        </span>
        <button
          v-if="!readonly && canApplyModeToAll"
          type="button"
          role="menuitem"
          class="text-desc mt-2 block w-full rounded-lg px-2 py-2 text-left text-[#3D2C24] hover:bg-[#FAF8F3]"
          data-testid="day-mode-apply-all"
          @click="applyModeToAll"
        >
          每天都用「{{ MODES.find((m) => m.id === transportMode)?.label || '大眾運輸' }}」
        </button>
        <button
          v-if="!readonly && stopCount > 0"
          type="button"
          role="menuitem"
          class="text-desc mt-2 block w-full rounded-lg px-2 py-2 text-left text-[#3D2C24] hover:bg-[#FAF8F3]"
          @click="duplicate"
        >
          複製今天
        </button>
      </span>
    </span>
  </div>

  <!-- 第 2 行：單排緊湊工具條（出發＋換一組＋票券試算；有填長集合點時改在下方獨立無框行，不擠爆工具條） -->
  <div class="flex w-full min-w-0 items-center gap-2 overflow-x-auto no-scrollbar">
    <button
      v-if="hasDay"
      type="button"
      data-testid="meetup-button"
      :disabled="readonly"
      :title="props.readonly ? undefined : '設定這天幾點出發、在哪裡集合'"
      class="text-mini sm:text-desc inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full bg-[#F2EFE9] px-3 font-medium text-[#4A6B5D] transition-colors enabled:hover:bg-[#E7E1D6] disabled:cursor-default"
      @click="$emit('open-meetup')"
    >
      <span class="font-mono-num font-bold">{{ startTime }}</span> 出發<template v-if="!meetupText && !readonly"><span class="text-[#736862]">・＋集合點</span></template>
    </button>
    <button
      v-if="canRegenerate"
      type="button"
      class="text-mini sm:text-desc inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[#5C4A3E] transition-colors hover:bg-[#F2EFE9] hover:text-[#3D2C24] disabled:opacity-60"
      :disabled="regenerating"
      :aria-busy="regenerating"
      title="依喜好自動排的，不喜歡就換一組"
      data-testid="regenerate-trip"
      @click="$emit('regenerate')"
    >
      <LoadingSpinner v-if="regenerating" size="sm" label="" />
      {{ regenerating ? "排行程中…" : "↻ 換一組" }}
    </button>
    <button
      v-if="hasStops && showTicketTrial !== false"
      type="button"
      class="text-mini sm:text-desc inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 font-semibold text-[#3D2C24] transition-colors hover:bg-[#F2EFE9]"
      @click="$emit('open-ticket-sheet')"
    >
      <span>票券試算</span><span v-if="ticketTrialCount > 0" class="font-mono-num rounded-full bg-[#F5E6C4] px-1.5 py-0.5 text-mini font-bold leading-none text-[#3D2C24]">{{ ticketTrialCount }}</span>
    </button>
    <button
      v-if="!readonly"
      type="button"
      class="text-mini sm:text-desc hidden h-8 shrink-0 whitespace-nowrap rounded-full px-2.5 text-[#736862] transition-colors hover:bg-[#F2EFE9] hover:text-[#3D2C24] sm:inline-flex sm:items-center"
      @click="$emit('add-day')"
    >
      + 新增一天
    </button>
  </div>

  <!-- 有填集合點時獨立一行無框文字，寫多長都能完整換行、不會把工具條擠爆 -->
  <button
    v-if="hasDay && meetupText"
    type="button"
    :disabled="readonly"
    class="text-mini block w-full text-left leading-relaxed text-[#4A6B5D] hover:underline disabled:cursor-default disabled:no-underline break-words"
    @click="$emit('open-meetup')"
  >
    📍 集合：{{ meetupText }}
  </button>
</div>
</template>
