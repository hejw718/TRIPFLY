<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";

type SegmentMode = "walk" | "transit" | "car";

const props = defineProps<{
  /** 目前顯示在交通段主線的方式名，例如「計程車 / 自駕」 */
  label: string;
  /** 使用者已選的單段覆寫；undefined = 跟隨全天 */
  overrideMode?: SegmentMode;
  /** 目前實際生效的方式（用來標示選單裡哪一項是現在的） */
  effectiveMode: SegmentMode;
}>();

const emit = defineEmits<{
  (e: "select", mode: SegmentMode | undefined): void;
}>();

const OPTIONS: Array<{ value: SegmentMode; label: string }> = [
  { value: "walk", label: "步行" },
  { value: "transit", label: "地鐵 / 大眾運輸" },
  { value: "car", label: "計程車 / 自駕" },
];

const open = ref(false);
const root = ref<HTMLElement | null>(null);

function choose(mode: SegmentMode | undefined) {
  open.value = false;
  emit("select", mode);
}

function onDocumentClick(event: MouseEvent) {
  if (open.value && root.value && !root.value.contains(event.target as Node)) {
    open.value = false;
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") open.value = false;
}

onMounted(() => {
  document.addEventListener("click", onDocumentClick);
  document.addEventListener("keydown", onKeydown);
});
onBeforeUnmount(() => {
  document.removeEventListener("click", onDocumentClick);
  document.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <span ref="root" class="relative inline-flex shrink-0">
    <button
      type="button"
      class="-ml-1 inline-flex shrink-0 items-center gap-0.5 px-1 font-semibold whitespace-nowrap text-[#385347] transition-colors hover:bg-[#E3ECE6]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]/50 btn-h-md"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-label="`更改交通方式，目前是${props.label}`"
      title="點一下改交通方式"
      @click.stop="open = !open"
    >
      <span class="whitespace-nowrap">{{ props.label }}</span>
      <svg
        aria-hidden="true"
        class="h-3 w-3 shrink-0 text-[#4A6B5D]/70 transition-transform duration-200"
        :class="open ? 'rotate-180' : ''"
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
      </svg>
    </button>

    <span
      v-if="open"
      role="listbox"
      aria-label="選擇此段交通方式"
      class="absolute top-full left-0 z-40 mt-1 block min-w-[190px] rounded-xl border border-[#D7E1E8] bg-white p-1 shadow-xl"
    >
      <button
        v-for="opt in OPTIONS"
        :key="opt.value"
        type="button"
        role="option"
        :aria-selected="props.effectiveMode === opt.value"
        class="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-[13px] text-[#1E3240] transition-colors hover:bg-[#F4F7F9]"
        :class="props.overrideMode === opt.value ? 'bg-[#E3ECE6]/70 font-semibold' : ''"
        @click.stop="choose(opt.value)"
      >
        <span>{{ opt.label }}</span>
        <span v-if="props.overrideMode === opt.value" aria-hidden="true" class="text-[#4A6B5D]">✓</span>
        <span
          v-else-if="!props.overrideMode && props.effectiveMode === opt.value"
          class="text-[10px] text-[#7B91A1]"
        >
          目前
        </span>
      </button>
      <button
        type="button"
        role="option"
        :aria-selected="!props.overrideMode"
        class="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border-t border-[#E6EEF3] px-3 py-2 text-left text-[13px] text-[#5D7485] transition-colors hover:bg-[#F4F7F9]"
        @click.stop="choose(undefined)"
      >
        <span>跟隨全天</span>
        <span v-if="!props.overrideMode" aria-hidden="true" class="text-[#4A6B5D]">✓</span>
      </button>
    </span>
  </span>
</template>
