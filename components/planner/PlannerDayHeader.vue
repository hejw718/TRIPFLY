<script setup lang="ts">
import LoadingSpinner from "~/components/ui/LoadingSpinner.vue";
import { onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps<{
  dayNumber: number;
  dateLabel?: string;
  stopCount: number;
  hasStops: boolean;
  ticketTrialCount: number;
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
<div class="paper-panel w-full min-w-0 max-w-full px-3.5 sm:px-4 py-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 scroll-mt-32">
  <div class="flex w-full min-w-0 max-w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-1">
    <span class="text-card whitespace-nowrap font-bold text-[#1E3240]">D{{ dayNumber }}</span>
    <span v-if="dateLabel" class="text-desc whitespace-nowrap text-[#566C7C]">{{ dateLabel }}</span>
    <!-- 手機的「時間軸 (N)」分頁已有站數，這裡只在桌機顯示，讓出位置給換一組／票券試算 -->
    <span class="text-desc hidden whitespace-nowrap text-[#566C7C] sm:inline">{{ stopCount }} 站</span>
    <input
      v-if="hasDay"
      :value="dayTitle || ''"
      :disabled="readonly"
      maxlength="50"
      data-testid="day-title-input"
      aria-label="這天的小標（依景點自動命名，可以改）"
      placeholder="加景點後自動命名"
      title="依當天景點自動命名；想自己取就直接改，清空會回到自動"
      class="text-body h-[38px] min-w-[10rem] flex-1 truncate rounded-full border border-transparent bg-transparent pl-2 pr-8 font-medium text-[#1E3240] outline-none placeholder:font-normal placeholder:text-[#566C7C] hover:border-[#D7E1E8] focus:border-[#4A6B5D] focus:bg-white disabled:opacity-100"
      @input="$emit('update:dayTitle', ($event.target as HTMLInputElement).value)"
      @change="$emit('commit-day-title')"
    >
    <span v-if="hasDay && !readonly" class="-ml-8 pointer-events-none text-[#8FA4B3]" aria-hidden="true">✎</span>
    <span v-else class="min-w-0 flex-1"></span>
    <button
      v-if="canRegenerate"
      type="button"
      class="text-desc inline-flex h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#D7E1E8] bg-[#F4F7F9] px-3 text-[#566C7C] transition-colors hover:border-[#4A6B5D] hover:text-[#4A6B5D] disabled:opacity-60"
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
      v-if="hasStops"
      type="button"
      class="text-desc h-[38px] shrink-0 whitespace-nowrap rounded-full px-3 border border-[#4A6B5D]/40 bg-[#E3ECE6] text-[#385347] font-medium hover:bg-[#D5E4DA] transition-colors"
      @click="$emit('open-ticket-sheet')"
    >
      票券試算<template v-if="ticketTrialCount > 0">（{{ ticketTrialCount }}）</template>
    </button>
  </div>

  <div class="flex w-full min-w-0 max-w-full flex-wrap items-center gap-2 sm:w-auto">
    <!-- 出發＋集合合成一顆：幾點出發（時間軸起點）、在哪集合（手冊最上面），點了在同一個面板改 -->
    <button
      v-if="hasDay"
      type="button"
      data-testid="meetup-button"
      :disabled="readonly"
      :title="props.readonly ? undefined : '設定這天幾點出發、在哪裡集合'"
      class="text-desc h-[38px] min-w-0 max-w-full flex-1 truncate whitespace-nowrap rounded-full border border-[#D7E1E8] bg-[#F4F7F9] px-3 text-left text-[#1E3240] transition-colors enabled:hover:border-[#4A6B5D] disabled:cursor-default sm:flex-none"
      @click="$emit('open-meetup')"
    >
      <span class="font-mono-num font-semibold">{{ startTime }}</span> 出發<template v-if="meetupText"><span class="text-[#566C7C]">・</span>{{ meetupText }}</template><span v-else-if="!readonly" class="text-[#566C7C]">・＋集合點</span>
    </button>
    <span v-if="hasDay" ref="menuRoot" class="relative inline-flex shrink-0">
      <button
        type="button"
        class="text-desc inline-flex h-[38px] min-w-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-full border border-[#D7E1E8] bg-[#F4F7F9] px-3 text-[#566C7C] transition-colors hover:border-[#4A6B5D] hover:text-[#4A6B5D]"
        aria-haspopup="menu"
        :aria-expanded="menuOpen"
        :aria-label="`這天的更多設定（交通方式${nonDefaultModeLabel() ? `：${nonDefaultModeLabel()}` : ''}、複製今天）`"
        data-testid="day-more-menu"
        @click.stop="menuOpen = !menuOpen"
      >
        <span v-if="nonDefaultModeLabel()">{{ nonDefaultModeLabel() }}</span>
        <span aria-hidden="true">⋯</span>
      </button>
      <span
        v-if="menuOpen"
        role="menu"
        class="absolute right-0 top-full z-40 mt-1 block w-[15rem] rounded-xl border border-[#D7E1E8] bg-white p-2 shadow-xl"
      >
        <span class="text-mini block px-1 pb-1 text-[#566C7C]">這天的主要移動方式</span>
        <span class="flex h-[38px] items-center gap-0.5 rounded-full border border-[#D7E1E8] bg-[#F4F7F9] p-0.5" role="group" aria-label="這天的主要移動方式">
          <button v-for="m in MODES" :key="m.id" type="button" :disabled="readonly"
            class="text-desc h-full min-w-0 flex-1 whitespace-nowrap rounded-full px-2 transition-colors"
            :class="transportMode === m.id ? 'bg-[#1E3240] text-white' : 'text-[#566C7C] enabled:hover:text-[#1E3240]'"
            :aria-pressed="transportMode === m.id"
            @click="pickMode(m.id)">{{ m.label }}</button>
        </span>
        <button
          v-if="!readonly && canApplyModeToAll"
          type="button"
          role="menuitem"
          class="text-desc mt-2 block w-full rounded-lg px-2 py-2 text-left text-[#1E3240] hover:bg-[#F4F7F9]"
          data-testid="day-mode-apply-all"
          @click="applyModeToAll"
        >
          每天都用「{{ MODES.find((m) => m.id === transportMode)?.label || '大眾運輸' }}」
        </button>
        <button
          v-if="!readonly && stopCount > 0"
          type="button"
          role="menuitem"
          class="text-desc mt-2 block w-full rounded-lg px-2 py-2 text-left text-[#1E3240] hover:bg-[#F4F7F9]"
          @click="duplicate"
        >
          複製今天
        </button>
      </span>
    </span>
    <button
      v-if="!readonly"
      type="button"
      class="text-desc hidden h-[38px] shrink-0 whitespace-nowrap rounded-full px-3 border border-dashed border-[#C9D6DF] text-[#566C7C] hover:border-[#1E3240] hover:text-[#1E3240] transition-colors sm:inline-block"
      @click="$emit('add-day')"
    >
      + 新增一天
    </button>
  </div>
</div>
</template>
