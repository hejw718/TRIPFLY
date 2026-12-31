<script setup lang="ts">
import ChevronIcon from "~/components/ui/ChevronIcon.vue";
import { onBeforeUnmount, onMounted, ref } from "vue";

type SegmentMode = "walk" | "transit" | "taxi" | "car";

const props = defineProps<{
  /** 目前顯示在交通段主線的方式名，例如「計程車」或「自駕」 */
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
  { value: "taxi", label: "計程車" },
  { value: "car", label: "自駕" },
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
  <span
    ref="root"
    class="relative inline-flex max-w-full"
    :class="props.label.length <= 6 ? 'shrink-0' : 'min-w-0 shrink'"
  >
    <button
      type="button"
      class="text-desc -ml-1 inline-flex min-h-[44px] max-w-full items-center gap-0.5 rounded-md px-1 py-1 text-left font-semibold leading-snug text-[#385347] transition-colors hover:bg-[#DCEFE0]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A6B5D]/50 sm:min-h-[36px]"
      :class="props.label.length <= 6 ? 'shrink-0 whitespace-nowrap' : 'min-w-0'"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-label="`更改交通方式，目前是${props.label}`"
      title="點一下改交通方式"
      @click.stop="open = !open"
    >
      <span :class="props.label.length <= 6 ? 'whitespace-nowrap' : 'min-w-0 break-words'">{{ props.label }}</span>
      <ChevronIcon :open="open" class="shrink-0" />
    </button>

    <span
      v-if="open"
      role="listbox"
      aria-label="選擇此段交通方式"
      class="absolute top-full left-0 z-40 mt-1 block min-w-[190px] whitespace-nowrap rounded-xl border border-[#DDD3C4] bg-white p-1 shadow-xl"
    >
      <button
        v-for="opt in OPTIONS"
        :key="opt.value"
        type="button"
        role="option"
        :aria-selected="props.effectiveMode === opt.value"
        class="text-desc flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-[#3D2C24] transition-colors hover:bg-[#FAF8F3]"
        :class="props.overrideMode === opt.value ? 'bg-[#DCEFE0]/70 font-semibold' : ''"
        @click.stop="choose(opt.value)"
      >
        <span>{{ opt.label }}</span>
        <span v-if="props.overrideMode === opt.value" aria-hidden="true" class="text-[#4A6B5D]">✓</span>
        <span
          v-else-if="!props.overrideMode && props.effectiveMode === opt.value"
          class="text-desc text-[#736862]"
        >
          目前
        </span>
      </button>
      <button
        type="button"
        role="option"
        :aria-selected="!props.overrideMode"
        class="text-desc flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border-t border-[#EDE6DA] px-3 py-2 text-left text-[#736862] transition-colors hover:bg-[#FAF8F3]"
        @click.stop="choose(undefined)"
      >
        <span>跟隨全天</span>
        <span v-if="!props.overrideMode" aria-hidden="true" class="text-[#4A6B5D]">✓</span>
      </button>
    </span>
  </span>
</template>
