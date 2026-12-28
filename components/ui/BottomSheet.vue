<script setup lang="ts">
// 全站共用 Bottom Sheet：遮罩、鎖背景捲動、鍵盤避讓與關閉方式都包在這裡。
// 開新彈窗一律用這個元件，不要再手刻 fixed inset-0，
// 才不會漏接捲動鎖定（調整今日選單曾因此背景可滑）。
// 注意：不用 backdrop-blur、非鍵盤狀態不動 transform／height，避免 iOS Safari 捲動疊影。
import { computed, onBeforeUnmount, watch } from "vue";
import { lockBodyScroll, unlockBodyScroll } from "~/composables/useBodyScrollLock";
import { useVisualViewport } from "~/composables/useVisualViewport";
const vv = useVisualViewport();

const props = withDefaults(
  defineProps<{
    open: boolean;
    label: string;
    panelClass?: string;
    panelId?: string;
    /** 預設按 Esc 關閉；問答流程可設 false 改由外層回上一題 */
    closeOnEsc?: boolean;
  }>(),
  { closeOnEsc: true },
);
const emit = defineEmits<{ (e: "close"): void }>();

const overlayStyle = computed(() =>
  vv.keyboardOpen.value && vv.height.value > 0
    ? {
        height: `${vv.height.value}px`,
        top: `${vv.offsetTop.value}px`,
        bottom: "auto",
      }
    : undefined,
);

const panelBottomStyle = computed(() =>
  vv.keyboardOpen.value
    ? { paddingBottom: "0px" }
    : { paddingBottom: "calc(24px + env(safe-area-inset-bottom))" },
);

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === "Escape" && props.open && props.closeOnEsc) emit("close");
};

watch(
  () => props.open,
  (open) => {
    if (open) {
      lockBodyScroll();
      if (import.meta.client) window.addEventListener("keydown", onKeydown);
    } else {
      unlockBodyScroll();
      if (import.meta.client) window.removeEventListener("keydown", onKeydown);
    }
  },
);
onBeforeUnmount(() => {
  if (props.open) unlockBodyScroll();
  if (import.meta.client) window.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <!-- Teleport 到 body：頁面轉場的 transform 會讓 fixed 以轉場容器為基準，sheet 會錯位 -->
  <Teleport to="body">
  <div
    v-if="open"
    class="fixed inset-0 z-[70] flex touch-none items-end justify-center bg-[#233034]/50 sm:items-center sm:p-4"
    :style="overlayStyle"
    @click.self="emit('close')"
  >
    <div
      :id="panelId"
      role="dialog"
      aria-modal="true"
      :aria-label="label"
      class="flex max-h-[92%] w-full flex-col overscroll-contain rounded-t-3xl border-t-[1.5px] border-x-[1.5px] border-[#3D2C24] bg-white shadow-[0_6px_24px_rgba(61,44,36,0.22)] sm:max-h-[88dvh] sm:rounded-3xl sm:border-[1.5px] sm:shadow-[0_4px_0_#3D2C24]"
      :class="panelClass"
      :style="panelBottomStyle"
    >
      <div class="flex shrink-0 justify-center pt-2.5 pb-1" aria-hidden="true">
        <span class="h-1.5 w-10 rounded-full bg-[#DDD3C4]"></span>
      </div>
      <slot />
    </div>
  </div>
  </Teleport>
</template>
