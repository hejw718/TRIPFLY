<script setup lang="ts">
import PencilIcon from "~/components/ui/PencilIcon.vue";
import AppIcon from "~/components/ui/AppIcon.vue";
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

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
  /** 有別天的交通方式跟這天不一樣：選單給「每天都用這個」 */
  canApplyModeToAll?: boolean;
}>();
const emit = defineEmits<{
  "open-ticket-sheet": [];
  "duplicate-day": [];
  "open-meetup": [];
  "update:transportMode": [value: string];
  "update:dayTitle": [value: string];
  /** 輸入框離開時：清空就換回自動標題 */
  "commit-day-title": [];
  "apply-mode-to-all": [value: string];
}>();

const MODES = [
  { id: "transit", label: "大眾運輸" },
  { id: "car", label: "自駕" },
  { id: "taxi", label: "計程車" },
];

// 交通方式、複製今天不常改：收進選單；按鈕上直接寫這天的交通方式＋下拉箭頭，
// 一看就知道點了是改交通（以前只有「⋯」，要點了才知道裡面有什麼）
const menuOpen = ref(false);
const menuRoot = ref<HTMLElement | null>(null);
// 選單寬 15rem：按鈕右邊放不下（手機上按鈕在中間）就改成對齊按鈕右緣往左展開
const menuAlignRight = ref(false);
function toggleMenu() {
  if (!menuOpen.value && menuRoot.value) {
    const rect = menuRoot.value.getBoundingClientRect();
    menuAlignRight.value = rect.left + 240 > window.innerWidth - 8;
  }
  menuOpen.value = !menuOpen.value;
}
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
const modeLabel = computed(() => MODES.find((m) => m.id === props.transportMode)?.label || "大眾運輸");
// 小標輸入框寬度跟著字數走，✎ 才會緊跟在字後面，不會飄到最右邊（中文一字約 1em）
const titleWidth = computed(() => `${Math.max((props.dayTitle || "").length || 8, 2) + 2}em`);
</script>

<template>
<div class="w-full min-w-0 max-w-full px-1 py-2 space-y-1.5 scroll-mt-32">
  <!-- 第 1 行：D1 日期＋可改小標 -->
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
      :style="{ width: titleWidth }"
      class="text-desc sm:text-body h-8 min-w-0 max-w-full shrink truncate rounded-none border-b border-transparent bg-transparent pl-1.5 pr-6 font-medium text-[#3D2C24] outline-none placeholder:font-normal placeholder:text-[#736862] hover:border-[#DDD3C4] focus:border-[#4A6B5D] focus:bg-white disabled:opacity-100"
      @input="$emit('update:dayTitle', ($event.target as HTMLInputElement).value)"
      @change="$emit('commit-day-title')"
    >
    <span v-if="hasDay && !readonly" class="-ml-7 pointer-events-none inline-flex text-[#736862]" aria-hidden="true"><PencilIcon :size="12" /></span>
  </div>

  <!-- 第 2 行：這天怎麼走——出發時間、交通方式、票券試算（有填長集合點時改在下方獨立無框行）。
       交通方式放在出發時間旁邊，不再擠在標題最右邊（桌機離標題太遠看不到）。
       整趟重排、加一天是整趟的事，放底部天數列，這裡只放這一天的設定。
       不用 overflow 捲動：會把交通方式的下拉選單裁掉，太窄就換行 -->
  <div class="flex w-full min-w-0 flex-wrap items-center gap-2">
    <button
      v-if="hasDay"
      type="button"
      data-testid="meetup-button"
      :disabled="readonly"
      :title="props.readonly ? undefined : '設定這天幾點出發、在哪裡集合'"
      class="btn-h-sm text-desc bg-[#F2EFE9] px-3.5 font-medium text-[#4A6B5D] transition-colors enabled:hover:bg-[#E7E1D6] disabled:cursor-default"
      @click="$emit('open-meetup')"
    >
      <span class="font-mono-num font-bold">{{ startTime }}</span> 出發<template v-if="!meetupText && !readonly"><span class="text-[#736862]">・＋集合點</span></template>
    </button>
    <span v-if="hasDay" ref="menuRoot" class="relative inline-flex shrink-0">
      <button
        type="button"
        class="btn-h-sm text-desc gap-1 bg-[#F2EFE9] pl-3.5 pr-2.5 font-medium text-[#3D2C24] transition-colors hover:bg-[#E7E1D6]"
        aria-haspopup="menu"
        :aria-expanded="menuOpen"
        :aria-label="`這天的交通方式：${modeLabel}（點開可改、複製今天）`"
        data-testid="day-more-menu"
        @click.stop="toggleMenu"
      >
        <span>{{ modeLabel }}</span>
        <ChevronIcon :open="menuOpen" />
      </button>
      <span
        v-if="menuOpen"
        role="menu"
        class="absolute top-full z-40 mt-1 block w-[15rem] rounded-xl border border-[#DDD3C4] bg-white p-2 shadow-xl"
        :class="menuAlignRight ? 'right-0' : 'left-0'"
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
    <button
      v-if="hasStops && showTicketTrial !== false"
      type="button"
      class="btn-h-sm text-desc px-3 font-semibold text-[#3D2C24] transition-colors hover:bg-[#F2EFE9]"
      @click="$emit('open-ticket-sheet')"
    >
      <span>票券試算</span><span v-if="ticketTrialCount > 0" class="font-mono-num rounded-full bg-[#F5E6C4] px-1.5 py-0.5 text-mini font-bold leading-none text-[#3D2C24]">{{ ticketTrialCount }}</span>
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
    <AppIcon name="pin" :size="12" /> 集合：{{ meetupText }}
  </button>
</div>
</template>
